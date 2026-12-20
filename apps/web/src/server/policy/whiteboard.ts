import { allow, deny, type Decision } from "./types";

/** Whiteboard roles and capabilities from docs/USER_ROLES.md section 2 (Whiteboards). */
export type BoardRole = "owner" | "editor" | "viewer";

export type BoardAction =
  "view" | "draw" | "share" | "change_permissions" | "restore_version" | "export" | "delete";

export interface BoardContext {
  role: BoardRole;
  viewersCanExport: boolean;
}

export function canOnBoard(ctx: BoardContext, action: BoardAction): Decision {
  const { role } = ctx;
  switch (action) {
    case "view":
      return allow;
    case "draw":
    case "restore_version":
      return role === "viewer" ? deny("view_only") : allow;
    case "export":
      return role !== "viewer" || ctx.viewersCanExport ? allow : deny("export_disabled");
    case "share":
    case "change_permissions":
    case "delete":
      return role === "owner" ? allow : deny("owner_only");
    default:
      return deny("unknown_action");
  }
}
