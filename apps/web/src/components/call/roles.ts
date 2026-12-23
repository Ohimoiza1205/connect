export type Permissions = {
  chat: boolean;
  unmute: boolean;
  camera: boolean;
  share: "everyone" | "host";
};

export const isModRole = (role: string | undefined) => role === "host" || role === "cohost";

export type Waiting = { id: string; displayName: string; role: string };
