/** For `ref`: moves focus here once, when it appears. The same function every time, so never again. */
export const takeFocus = (el: HTMLElement | null) => el?.focus();
