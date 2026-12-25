"use client";
import { SteadyForm } from "@/components/ui/steady-form";
import { useRouter } from "next/navigation";
import { SaveSwitch } from "@/components/app/save-switch";
import { AppIcon } from "@/components/app/icons";
import { Button } from "@/components/ui/button";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { DialogButton } from "@/components/ui/dialog";
import {
  deleteLessonAction,
  renameLessonAction,
  shareLessonAction,
  takeVoiceOutAction,
} from "@/server/actions/replays";

const QUIET = "h-11 shrink-0 rounded-full px-3 font-medium text-danger hover:bg-surface";

/** What a person may do with a lesson: nothing for most, their own voice, or everything. */
export function LessonMenu({
  id,
  title,
  back,
  shared,
  audience,
  rights,
  ready,
  voices,
}: {
  id: string;
  title: string;
  back: string;
  shared: boolean;
  audience: string;
  rights: { manage: boolean; remove: boolean };
  ready: boolean;
  /** The voices this person may take out. */
  voices: { id: string; name: string; mine: boolean }[];
}) {
  const router = useRouter();
  if (!rights.manage && !rights.remove && voices.length === 0) return null;
  return (
    <DialogButton
      button={
        <>
          <AppIcon name="settings" />
          <span className="max-sm:sr-only">Lesson settings</span>
        </>
      }
      title="Lesson settings"
      className="flex h-11 shrink-0 items-center gap-2 rounded-full px-3 font-medium text-text-2 hover:bg-surface hover:text-text"
    >
      <div className="space-y-5">
        {rights.manage ? (
          <>
            <SteadyForm action={renameLessonAction.bind(null, id)} className="flex items-end gap-2">
              <label className="min-w-0 flex-1 font-medium">
                Name
                <input
                  name="title"
                  required
                  maxLength={120}
                  defaultValue={title}
                  className="mt-1 h-11 w-full rounded-md border border-border-strong bg-raised px-3 font-normal"
                />
              </label>
              <Button type="submit" variant="secondary">
                Save
              </Button>
            </SteadyForm>
            <SaveSwitch
              label={`Shared with ${audience}`}
              on={shared}
              save={(on) => shareLessonAction(id, on)}
            />
          </>
        ) : null}
        {voices.length > 0 ? (
          <section aria-labelledby={`voices-${id}`}>
            <h3 id={`voices-${id}`} className="font-semibold">
              Voices
            </h3>
            <ul className="mt-1 divide-y divide-border-subtle">
              {voices.map((v) => (
                <li key={v.id} className="flex min-h-12 items-center justify-between gap-3">
                  <span className="min-w-0 wrap-anywhere">
                    {v.name}
                    {v.mine ? " (you)" : ""}
                  </span>
                  <ConfirmDelete
                    action={takeVoiceOutAction.bind(null, id, v.id)}
                    label={v.mine ? "Remove my voice" : `Remove the voice of ${v.name}`}
                    question={v.mine ? "Remove your voice?" : `Remove the voice of ${v.name}?`}
                    detail="The sound and its text are deleted for everyone. This cannot be undone."
                    verb="Remove"
                    doing="Removing"
                    failure="It was not removed."
                    className={QUIET}
                  >
                    Remove
                  </ConfirmDelete>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {rights.remove ? (
          <ConfirmDelete
            action={async () => {
              await deleteLessonAction(id);
              router.replace(back);
            }}
            label="Delete lesson"
            question="Delete this lesson?"
            detail={
              ready ? "Nobody will be able to open it any more. This cannot be undone." : undefined
            }
            className={`-ml-3 ${QUIET}`}
          >
            Delete lesson
          </ConfirmDelete>
        ) : null}
      </div>
    </DialogButton>
  );
}
