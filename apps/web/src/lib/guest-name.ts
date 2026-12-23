/** The name a guest gave in a call, kept in this tab only, for the account they may make next. */
const KEY = "connect.guest-name";

export function keepGuestName(name: string) {
  try {
    sessionStorage.setItem(KEY, name.trim().slice(0, 100));
  } catch {
    // Storage is off: they type it once more.
  }
}

export function takeGuestName(): string {
  try {
    const name = sessionStorage.getItem(KEY) ?? "";
    sessionStorage.removeItem(KEY);
    return name;
  } catch {
    return "";
  }
}
