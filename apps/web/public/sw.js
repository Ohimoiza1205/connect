// Shows call alerts (D-059) when Connect is not open. It does nothing else: it never sees a page
// or a request, stores nothing and loads nothing.
"use strict";

const ID = /^[0-9a-f-]{36}$/;
const APP = /^\/(home|messages|meetings|calendar|classes|boards|notifications|settings)(\/|$)/;
const LOOK = { icon: "/icons/192.png", badge: "/icons/badge.png" };

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("push", (event) => {
  let m = null;
  try {
    m = event.data.json();
  } catch {
    // Not ours to read. Nothing is shown.
  }
  if (m) event.waitUntil(show(m));
});

async function show(m) {
  const reg = self.registration;
  if (m.t === "test") {
    return reg.showNotification("This is how a call looks", {
      ...LOOK,
      tag: "test",
      body: "Press it to open Connect.",
      data: { to: "/settings/notifications" },
    });
  }
  if (!ID.test(m.call)) return;
  const tag = `call:${m.call}`;
  const before = await reg.getNotifications({ tag });
  if (m.t === "ring") {
    // It arrived after the call was over.
    if (before.some((n) => n.data?.over)) return;
    return reg.showNotification(`${m.name} is calling`, {
      ...LOOK,
      tag,
      renotify: true,
      requireInteraction: true,
      vibrate: [600, 300, 600, 300, 600],
      body: "Press to open Connect.",
      data: { to: "/home" },
    });
  }
  if (m.t === "missed") {
    return reg.showNotification(`You missed a call from ${m.name}`, {
      ...LOOK,
      tag,
      silent: true,
      data: { to: ID.test(m.talk) ? `/messages/${m.talk}` : "/messages", over: true },
    });
  }
  if (m.t === "over") {
    // Answered or declined somewhere else.
    return reg.showNotification("The call is over", {
      ...LOOK,
      tag,
      silent: true,
      data: { to: "/messages", over: true },
    });
  }
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(open(event.notification.data?.to ?? "/home"));
});

async function open(to) {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  // Connect is open somewhere: the call rings there, whatever page it is on.
  const app = windows.find((w) => APP.test(new URL(w.url).pathname));
  if (app && to === "/home") return app.focus();
  return self.clients.openWindow(to);
}
