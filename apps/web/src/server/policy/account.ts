import { allow, deny, type Actor, type Decision } from "./types";

/** Who may use product features at all. Suspended and deleted accounts may not. */
export function canUseProduct(actor: Actor): Decision {
  if (actor.kind === "guest") return allow;
  switch (actor.state) {
    case "active":
    case "unverified":
      return allow;
    case "suspended":
      return deny("account_suspended");
    case "pending_deletion":
      return deny("account_pending_deletion");
    case "deleted":
      return deny("account_deleted");
  }
}

/** Creating classrooms or sending invitations needs a verified, active account (ACC-03). */
export function canCreateOrInvite(actor: Actor): Decision {
  if (actor.kind === "guest") return deny("guest_cannot_create");
  if (actor.state !== "active") return deny(`account_${actor.state}`);
  return allow;
}
