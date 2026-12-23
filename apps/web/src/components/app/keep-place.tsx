"use client";
import { useEffect } from "react";

const PLACES =
  "section[aria-labelledby],section[aria-label],article[aria-label],[role=region],dialog[open],aside,main";

/**
 * When the thing a person was on disappears (a removed invitation, a deleted post, a button that
 * became something else), the browser drops them at the top of the page. This keeps a keyboard
 * and a screen reader in the part of the page where they were.
 */
export function KeepPlace() {
  useEffect(() => {
    let last: { el: Element; places: HTMLElement[] } | null = null;
    let frame = 0;
    const remember = (e: FocusEvent) => {
      const el = e.target as Element;
      const places: HTMLElement[] = [];
      for (let at = el.parentElement; at; at = at.parentElement)
        if (at.matches(PLACES)) places.push(at);
      last = { el, places };
    };
    const check = () => {
      if (!last || last.el.isConnected || document.activeElement !== document.body) return;
      const place = last.places.find((p) => p.isConnected) ?? document.getElementById("main");
      last = null;
      if (!place) return;
      if (!place.hasAttribute("tabindex")) {
        place.tabIndex = -1;
        place.dataset.place = "";
        place.addEventListener(
          "blur",
          () => {
            place.removeAttribute("tabindex");
            delete place.dataset.place;
          },
          { once: true },
        );
      }
      place.focus({ preventScroll: true });
    };
    // Whatever replaces it may take the focus itself, so that goes first.
    const watch = new MutationObserver(() => {
      if (!last || last.el.isConnected) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(check);
      });
    });
    document.addEventListener("focusin", remember);
    watch.observe(document.body, { childList: true, subtree: true });
    return () => {
      document.removeEventListener("focusin", remember);
      watch.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}
