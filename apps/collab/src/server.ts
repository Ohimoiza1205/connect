import { Server } from "@hocuspocus/server";
import * as Y from "yjs";
import type { BoardStore } from "./store.ts";
import { boardIdOf, documentName, verifyInternal, verifyTicket } from "./token.ts";

export interface CollabConfig {
  secret: string;
  /** The web app's origin; WebSocket connections from any other page are refused. */
  appOrigin: string;
  store: BoardStore;
  port?: number;
  address?: string;
  /** Biggest single message accepted, in bytes (an image or PDF page arrives in one message). */
  maxMessageBytes?: number;
  now?: () => number;
}

export interface Context {
  boardId: string;
  subject: string;
}

export const DEFAULT_MAX_MESSAGE_BYTES = 16 * 1024 * 1024;

export function createCollabServer(config: CollabConfig) {
  const now = () => Math.floor((config.now?.() ?? Date.now()) / 1000);

  return new Server<Context>({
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
      if (requestHeaders.get("origin") !== config.appOrigin) throw new Error("origin");
    },

    async onAuthenticate({ token, documentName: name, connectionConfig }) {
      const ticket = verifyTicket(token, config.secret, now());
      if (!ticket || documentName(ticket.b) !== name) throw new Error("forbidden");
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

    async onStoreDocument({ documentName: name, document }) {
      const id = boardIdOf(name);
      if (id) await config.store.save(id, Y.encodeStateAsUpdate(document));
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
      response.writeHead(404, { "Content-Type": "text/plain" });
      response.end("Not found");
      throw null;
    },
  });
}
