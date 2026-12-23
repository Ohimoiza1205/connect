import { Select } from "@/components/auth/parts";
import { Button, buttonVariants } from "@/components/ui/button";
import { DialogButton } from "@/components/ui/dialog";
import { OnceForm } from "@/components/ui/once-form";
import type { AnswerView } from "@/server/meetings/absence";

type Act = (fd: FormData) => Promise<void>;

/** What was said, each with a way back. */
export function SaidNo({ view, action }: { view: AnswerView; action: Act }) {
  return view.said.map((s) => (
    <OnceForm key={s.value} action={action} className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <input type="hidden" name="date" value={s.value} />
      <input type="hidden" name="act" value="come" />
      <p>You said you can&apos;t come{s.text ? ` ${s.text}` : ""}.</p>
      <button type="submit" className="min-h-11 font-medium text-accent hover:underline">
        I can come after all
      </button>
    </OnceForm>
  ));
}

/** The one question of a repeating meeting: which date. */
export function WhichDate({ view, action }: { view: AnswerView; action: Act }) {
  return (
    <OnceForm action={action} className="space-y-5">
      <input type="hidden" name="act" value="no" />
      {view.once ? (
        <input type="hidden" name="date" value={view.dates[0]!.value} />
      ) : (
        <label className="block">
          <span className="mb-1.5 block font-medium">Which date?</span>
          <Select name="date" defaultValue={view.asked ?? view.dates[0]!.value}>
            {view.dates.map((d) => (
              <option key={d.value} value={d.value}>
                {d.text}
              </option>
            ))}
          </Select>
        </label>
      )}
      <Button type="submit" size="lg">
        {view.once ? "I can't come" : `Tell ${view.host}`}
      </Button>
    </OnceForm>
  );
}

/** Beside "Join" on the page of a meeting someone was asked to. */
export function CantCome({ view, action }: { view: AnswerView; action: Act }) {
  if (view.dates.length === 0) return null;
  return view.once ? (
    <OnceForm action={action}>
      <input type="hidden" name="act" value="no" />
      <input type="hidden" name="date" value={view.dates[0]!.value} />
      <Button type="submit" variant="secondary" size="lg">
        I can&apos;t come
      </Button>
    </OnceForm>
  ) : (
    <DialogButton
      button="I can't come"
      title="I can't come"
      className={buttonVariants({ variant: "secondary", size: "lg" })}
    >
      <WhichDate view={view} action={action} />
    </DialogButton>
  );
}
