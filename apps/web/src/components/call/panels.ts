import dynamic from "next/dynamic";

/**
 * What opens beside a call. Not part of the page before joining, which has to be quick on a slow
 * phone. Fetched as soon as the call has begun, so that a panel opens at once and does not need the
 * connection at that moment.
 */
const parts = {
  activities: () => import("./activities-panel"),
  effects: () => import("./effects-panel"),
  notes: () => import("@/components/meetings/notebook"),
  rooms: () => import("./rooms-panel"),
  tablet: () => import("./tablet-panel"),
};

export const ActivitiesPanel = dynamic(() => parts.activities().then((m) => m.ActivitiesPanel));
export const EffectsPanel = dynamic(() => parts.effects().then((m) => m.EffectsPanel));
export const CallNotebook = dynamic(() => parts.notes().then((m) => m.CallNotebook));
export const BreakoutPanel = dynamic(() => parts.rooms().then((m) => m.BreakoutPanel));
export const TabletPanel = dynamic(() => parts.tablet().then((m) => m.TabletPanel));

export function fetchPanels() {
  for (const get of Object.values(parts)) void get().catch(() => undefined);
}
