/**
 * Enter as "done", not as part of writing: people who write Japanese or Chinese press it to accept
 * a word. Safari says so only by the old key number.
 */
export function isPlainEnter(e: {
  key: string;
  shiftKey: boolean;
  keyCode?: number;
  nativeEvent?: { isComposing: boolean };
}): boolean {
  return e.key === "Enter" && !e.shiftKey && !e.nativeEvent?.isComposing && e.keyCode !== 229;
}
