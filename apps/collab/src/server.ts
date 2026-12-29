import { Server, type Document } from "@hocuspocus/server";
import * as Y from "yjs";
import { replayKeeper } from "./replay.ts";
import type { BoardStore } from "./store.ts";
import { boardIdOf, documentName, verifyInternal, verifyTicket } from "./token.ts";

export interface CollabConfig {
  secret: string;
  /** The web app's origin; WebSocket connections from any other page are refused. */
  appOrigin: string;
  /** A second address of the same web app, when it has one (D-102). */
  otherOrigin?: string;
  store: BoardStore;
  port?: number;
  address?: string;
  /** Biggest single message accepted, in bytes (an image or PDF page arrives in one message). */
  maxMessageBytes?: number;
  now?: () => number;
  retrySaveMs?: number;
  /**
   * What each connected person may do right now, asked of the web app ("edit", "view" or "none"
   * in the same order). Null means the web app could not say, and nobody is disconnected.
   */
  checkAccess?: (checks: { b: string; s: string }[]) => Promise<string[] | null>;
}

/** Boards one person can have open at once; more than any real use, across tabs and devices. */
export const MAX_CONNECTIONS_PER_PERSON = 40;
/** The biggest whiteboard kept, matching what the web app accepts for versions. */
export const MAX_BOARD_BYTES = 50 * 1024 * 1024;

const CHECKS_PER_REQUEST = 200;
/** A whiteboard that could not be saved is tried again this often, until it is saved. */
const RETRY_SAVE_MS = 5000;
/** A few at a time: putting a board together for saving takes memory. */
const RETRY_AT_ONCE = 5;
/** While stopping there is no later: how long to keep trying (compose allows two minutes in all). */
const STOPPING_TRIES_MS = 60_000;

export interface Context {
  boardId: string;
  subject: string;
}

export const DEFAULT_MAX_MESSAGE_BYTES = 16 * 1024 * 1024;

/**
 * What is saved: pictures that were taken off the board are gone from it, not only out of sight.
 * People who have it open keep them, so undo still works while they are there.
 * The same rule as `withoutErased` in packages/whiteboard-sync, which copies of a board use.
 */
export function withoutErasedPictures(document: Y.Doc): Uint8Array {
  const state = Y.encodeStateAsUpdate(document);
  const assets = document.getMap("assets");
  if (assets.size === 0) return state;
  const shown = new Set(
    document.getArray("elements").map((e) => {
      const el = e instanceof Y.Map ? (e.get("el") as { fileId?: string } | undefined) : undefined;
      return el?.fileId;
    }),
  );
  const erased = [...assets.keys()].filter((id) => !shown.has(id));
  if (erased.length === 0) return state;
  const copy = new Y.Doc();
  Y.applyUpdate(copy, state);
  copy.transact(() => erased.forEach((id) => copy.getMap("assets").delete(id)));
  const kept = Y.encodeStateAsUpdate(copy);
  copy.destroy();
  return kept;
}

export function createCollabServer(config: CollabConfig) {
  const now = () => Math.floor((config.now?.() ?? Date.now()) / 1000);
  const retryMs = config.retrySaveMs ?? RETRY_SAVE_MS;

  const connectionsOf = (subject: string) =>
    [...server.hocuspocus.documents.values()]
      .flatMap((d) => d.getConnections())
      .filter((c) => (c.context as Context).subject === subject);

  const replays = replayKeeper(
    config.store.replays,
    (board) => server.hocuspocus.documents.get(documentName(board)),
    (board) => config.store.load(board),
  );
  /** A replay must never keep a whiteboard from working. */
  const keepReplay = async (board: string, document?: Document) => {
    try {
      await replays.sync(board, document);
      return true;
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      console.error(JSON.stringify({ level: "warn", event: "replay_check_failed", error: text }));
      return false;
    }
  };

  const server = new Server<Context>({
    name: "connect-collab",
    port: config.port ?? 1234,
    address: config.address ?? "127.0.0.1",
    quiet: true,
    stopOnSignals: false,
    // Save 2 s after people stop drawing, and at least every 10 s while they draw.
    debounce: 2000,
    maxDebounce: 10_000,
    timeout: 30_000,
    authenticationTimeout: 10_000,
    websocketOptions: { maxPayload: config.maxMessageBytes ?? DEFAULT_MAX_MESSAGE_BYTES },

    async onConnect({ requestHeaders }) {
      // Browsers always send Origin on WebSocket upgrades. Stops other sites using a visitor's
      // browser to connect (cross-site WebSocket hijacking); the ticket is checked next anyway.
      const origin = requestHeaders.get("origin");
      if (!origin || ![config.appOrigin, config.otherOrigin].includes(origin)) {
        throw new Error("origin");
      }
    },

    async onAuthenticate({ token, documentName: name, connectionConfig }) {
      const ticket = verifyTicket(token, config.secret, now());
      if (!ticket || documentName(ticket.b) !== name) throw new Error("forbidden");
      if (connectionsOf(ticket.s).length >= MAX_CONNECTIONS_PER_PERSON) throw new Error("busy");
      if (ticket.r === "view") connectionConfig.readOnly = true;
      return { boardId: ticket.b, subject: ticket.s } satisfies Context;
    },

    async onLoadDocument({ documentName: name, document }) {
      const id = boardIdOf(name);
      const state = id ? await config.store.load(id) : null;
      if (state === null) throw new Error("not_found");
      if (state.length > 0) Y.applyUpdate(document, state);
      return document;
    },

    async afterLoadDocument({ documentName: name, document }) {
      const id = boardIdOf(name);
      if (id) void keepReplay(id, document);
    },

    async onAwarenessUpdate({
      documentName: name,
      connection,
      added,
      updated,
      removed,
      awareness,
    }) {
      const id = boardIdOf(name);
      if (!id) return;
      const who = connection?.context as Context | undefined;
      if (who) replays.look(id, who.subject, [...added, ...updated], awareness.getStates());
      if (removed.length > 0) replays.left(id, removed);
    },

    async onStoreDocument({ documentName: name, document, instance }) {
      const id = boardIdOf(name);
      if (!id) return;
      const state = withoutErasedPictures(document);
      if (state.length > MAX_BOARD_BYTES) {
        // Keep the last good copy and stop taking changes, rather than grow without end.
        console.error(JSON.stringify({ level: "warn", event: "board_too_big", board: id }));
        for (const c of document.getConnections()) c.webSocket.close(4413, "board_too_big");
        return;
      }
      const until = Date.now() + STOPPING_TRIES_MS;
      for (;;) {
        try {
          return await config.store.save(id, state);
        } catch (error) {
          if (!instance.isShuttingDown || Date.now() > until) throw error;
          await new Promise((r) => setTimeout(r, retryMs));
        }
      }
    },

    // People were told that their drawing is saved, so it stays in memory until it really is.
    async beforeUnloadDocument({ documentName: name, instance }) {
      if (!instance.isShuttingDown && instance.failedStores.has(name)) throw new Error("unsaved");
      const id = boardIdOf(name);
      if (id) replays.closing(id);
    },
    async afterUnloadDocument({ documentName: name }) {
      const id = boardIdOf(name);
      if (id) replays.closed(id);
    },

    async onRequest({ request, response, instance }) {
      const url = new URL(request.url ?? "/", "http://collab");
      if (request.method === "GET" && url.pathname === "/health") {
        response.writeHead(200, { "Content-Type": "text/plain" });
        response.end("ok");
        throw null;
      }
      // Connection and document counts for Connect Admin (ADM 3.8). Numbers only, signed like
      // the other internal requests so the outside world cannot read them.
      if (request.method === "GET" && url.pathname === "/internal/stats") {
        const ts = url.searchParams.get("ts") ?? "";
        const mac = url.searchParams.get("mac") ?? "";
        const ok = verifyInternal(url.pathname, "", ts, mac, config.secret, now());
        response.writeHead(ok ? 200 : 403, { "Content-Type": "application/json" });
        response.end(
          ok
            ? JSON.stringify({
                boards: instance.getDocumentsCount(),
                connections: instance.getConnectionsCount(),
                unsaved: instance.failedStores.size,
              })
            : "{}",
        );
        throw null;
      }
      // The web app asks us to drop everyone from a board after its sharing changed or it was
      // deleted. People reconnect with a fresh ticket, which the web app only gives if allowed.
      if (request.method === "POST" && url.pathname === "/internal/close") {
        const board = url.searchParams.get("board") ?? "";
        const ts = url.searchParams.get("ts") ?? "";
        const mac = url.searchParams.get("mac") ?? "";
        const ok = verifyInternal(url.pathname, board, ts, mac, config.secret, now());
        if (ok) {
          // Close the whole socket, not only the document: the browser then reconnects and asks
          // the web app for a new ticket. (Closing just the document leaves it detached.)
          const doc = instance.documents.get(documentName(board));
          for (const c of doc?.getConnections() ?? []) c.webSocket.close(4401, "access_changed");
        }
        response.writeHead(ok ? 204 : 403);
        response.end();
        throw null;
      }
      // The same for one person, on every board: their account was paused, or they were removed
      // from a meeting or class.
      if (request.method === "POST" && url.pathname === "/internal/close-subject") {
        const subject = url.searchParams.get("subject") ?? "";
        const ts = url.searchParams.get("ts") ?? "";
        const mac = url.searchParams.get("mac") ?? "";
        const ok = verifyInternal(url.pathname, subject, ts, mac, config.secret, now());
        if (ok) for (const c of connectionsOf(subject)) c.webSocket.close(4401, "access_changed");
        response.writeHead(ok ? 204 : 403);
        response.end();
        throw null;
      }
      // A lesson starts or stops being kept (D-096). Answered once everything drawn until now is
      // written down.
      if (request.method === "POST" && url.pathname === "/internal/replay") {
        const board = url.searchParams.get("board") ?? "";
        const ts = url.searchParams.get("ts") ?? "";
        const mac = url.searchParams.get("mac") ?? "";
        const ok = verifyInternal(url.pathname, board, ts, mac, config.secret, now());
        response.writeHead(ok ? ((await keepReplay(board)) ? 204 : 503) : 403);
        response.end();
        throw null;
      }
      response.writeHead(404, { "Content-Type": "text/plain" });
      response.end("Not found");
      throw null;
    },
  });

  /**
   * Close connections whose access has gone or changed since they were opened. Losing a "close"
   * request, or a path that forgets to send one, is then repaired within a minute.
   */
  async function recheckAccess(): Promise<number> {
    if (!config.checkAccess) return 0;
    const open = [...server.hocuspocus.documents.values()].flatMap((d) => d.getConnections());
    let closed = 0;
    for (let i = 0; i < open.length; i += CHECKS_PER_REQUEST) {
      const batch = open.slice(i, i + CHECKS_PER_REQUEST);
      const access = await config.checkAccess(
        batch.map((c) => {
          const { boardId, subject } = c.context as Context;
          return { b: boardId, s: subject };
        }),
      );
      if (!access || access.length !== batch.length) continue;
      batch.forEach((c, n) => {
        if (access[n] === (c.readOnly ? "view" : "edit")) return;
        c.webSocket.close(4401, "access_changed");
        closed++;
      });
    }
    return closed;
  }

  /**
   * After a failed save the library waits for the next change, or forgets the board when the last
   * person leaves. Neither may lose what somebody drew.
   */
  function saveAgain() {
    const { documents, failedStores, debouncer } = server.hocuspocus;
    let busy = 0;
    for (const [name, payload] of failedStores) {
      if (busy >= RETRY_AT_ONCE && !server.hocuspocus.isShuttingDown) break;
      const document = documents.get(name);
      const key = `onStoreDocument-${name}`;
      if (!document) continue;
      busy++;
      if (debouncer.isDebounced(key) || debouncer.isCurrentlyExecuting(key)) continue;
      void server.hocuspocus.storeDocumentHooks(document, { ...payload, document }, true);
    }
  }
  const retry = setInterval(saveAgain, retryMs);

  const destroy = server.destroy.bind(server);
  return Object.assign(server, {
    recheckAccess,
    destroy: async () => {
      clearInterval(retry);
      await replays.stop();
      saveAgain();
      return destroy();
    },
  });
}
