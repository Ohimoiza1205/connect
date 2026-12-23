"use client";
import { Menu, MenuLink } from "@/components/app/nav";
import { AppIcon } from "@/components/app/icons";
import { ConfirmDelete } from "@/components/ui/confirm-delete";

/** What can be done about one person in a class. Removing somebody is never one stray press. */
export function MemberMenu(props: {
  id: string;
  name: string;
  /** Missing for people who may not remove this person. */
  remove?: () => Promise<void>;
}) {
  return (
    <Menu
      label={`Options for ${props.name}`}
      side="bottom"
      align="end"
      className="grid size-11 place-items-center rounded-md text-muted hover:bg-surface hover:text-text"
      button={
        <>
          <AppIcon name="more3" />
          <span className="sr-only">Options for {props.name}</span>
        </>
      }
    >
      <MenuLink href={`/report?who=${props.id}`} label="Block or report" icon="person" />
      {props.remove ? (
        <ConfirmDelete
          action={props.remove}
          label={`Remove ${props.name}`}
          question={`Remove ${props.name} from this class?`}
          detail="They can no longer open the class, its work and its meetings. They can ask to come back."
          verb="Remove"
          doing="Removing"
          failure="Nobody was removed."
          className="flex h-11 w-full items-center gap-3 rounded-md px-3 text-left font-medium text-danger hover:bg-surface"
        >
          <AppIcon name="trash" />
          Remove
        </ConfirmDelete>
      ) : null}
    </Menu>
  );
}
