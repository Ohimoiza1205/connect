"use client";

/** Call alerts on this device (D-059), the browser's side. */
const WHO = "connect.alerts";
/** It looks after no pages, so its scope is an address that has none. */
const SCOPE = "/push/";

export type AlertState =
  /** This browser cannot do it. */
  | "none"
  /** An iPhone or iPad, where only an app on the Home Screen can. */
  | "home_screen"
  | "blocked"
  | "off"
  | "on";

const supported = () =>
  "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const isApple = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const registration = () => navigator.serviceWorker.getRegistration(SCOPE);
const subscription = async () =>
  (await (await registration())?.pushManager.getSubscription()) ?? null;

async function ask(method: "POST" | "PUT" | "DELETE", body: object, path = "") {
  const res = await fetch(`/api/me/push${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    keepalive: method === "DELETE",
  });
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as { on?: boolean };
}

const b64 = (b: ArrayBuffer | null) =>
  btoa(String.fromCharCode(...new Uint8Array(b ?? new ArrayBuffer(0))))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");

async function tell(s: PushSubscription) {
  await ask("POST", {
    endpoint: s.endpoint,
    p256dh: b64(s.getKey("p256dh")),
    auth: b64(s.getKey("auth")),
  });
}

export async function alertState(): Promise<AlertState> {
  if (!supported()) return isApple() ? "home_screen" : "none";
  if (Notification.permission === "denied") return "blocked";
  const s = await subscription();
  if (!s || Notification.permission !== "granted") return "off";
  return (await ask("PUT", { endpoint: s.endpoint })).on ? "on" : "off";
}

/** Asks the browser, then tells our server. Only ever called from a press. */
export async function turnOn(userId: string, serverKey: string): Promise<AlertState> {
  if ((await Notification.requestPermission()) !== "granted") return alertState();
  await navigator.serviceWorker.register("/sw.js", { scope: SCOPE, updateViaCache: "none" });
  const reg = (await registration())!;
  await active(reg);
  // One made for other keys, or for whoever used this browser before, does not count.
  await (await reg.pushManager.getSubscription())?.unsubscribe();
  const s = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: serverKey,
  });
  await tell(s);
  localStorage.setItem(WHO, userId);
  return "on";
}

function active(reg: ServiceWorkerRegistration): Promise<void> {
  const w = reg.installing ?? reg.waiting;
  if (reg.active || !w) return Promise.resolve();
  return new Promise((done) => {
    w.addEventListener("statechange", () => {
      if (w.state === "activated" || w.state === "redundant") done();
    });
  });
}

export async function sendTest() {
  const s = await subscription();
  if (s) await ask("POST", { endpoint: s.endpoint }, "/test");
}

export async function turnOff() {
  const s = await subscription();
  localStorage.removeItem(WHO);
  if (!s) return;
  await ask("DELETE", { endpoint: s.endpoint });
  await s.unsubscribe();
}

/**
 * The same person signed in again on their own device: alerts go on, without asking again. Never
 * for someone else on the same computer.
 */
export async function keepAlerts(userId: string) {
  try {
    if (localStorage.getItem(WHO) !== userId || !supported()) return;
    if (sessionStorage.getItem(WHO) === userId) return;
    const s = await subscription();
    if (!s || Notification.permission !== "granted") return;
    await tell(s);
    sessionStorage.setItem(WHO, userId);
  } catch {
    // They stay as they are. Settings shows how it stands.
  }
}

/** Signing out: this device is quiet from now on. The server forgets it with the sign-in. */
export function forgetAlerts() {
  try {
    localStorage.removeItem(WHO);
    sessionStorage.removeItem(WHO);
    if (supported()) void subscription().then((s) => s?.unsubscribe());
  } catch {
    // Storage is off, so nothing was kept.
  }
}

/** Takes the alert about one call off this device's screen. */
export function clearAlert(callId: string) {
  if (!("serviceWorker" in navigator) || !("Notification" in window)) return;
  void registration()
    .then((r) => r?.getNotifications({ tag: `call:${callId}` }))
    .then((list) => list?.forEach((n) => n.close()))
    .catch(() => undefined);
}
