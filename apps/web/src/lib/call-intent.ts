/**
 * Someone just pressed Call or Answer, so the call page opens straight into the call. Kept in
 * this tab's memory only: opening the same address any other way, or reloading it, never turns a
 * camera or microphone on by itself.
 */
export type CallIntent = { camOn: boolean; at: number };

let pressed: CallIntent | null = null;

export function pressedCall(camOn: boolean) {
  pressed = { camOn, at: Date.now() };
}
export function peekCallIntent(): CallIntent | null {
  return pressed && Date.now() - pressed.at < 20_000 ? pressed : null;
}
export function clearCallIntent() {
  pressed = null;
}
