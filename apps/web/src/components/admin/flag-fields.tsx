import { Field, TextInput } from "@/components/auth/parts";

export type FlagValues = {
  key: string;
  description: string;
  enabled: boolean;
  percentage: number;
  userIds: string[];
};

/** Fields shared by the create and edit flag forms. */
export function FlagFields({ flag, prefix }: { flag?: FlagValues; prefix: string }) {
  return (
    <>
      {flag ? (
        <input type="hidden" name="key" value={flag.key} />
      ) : (
        <Field
          label="Key"
          htmlFor={`${prefix}-key`}
          hint="Lowercase, such as meet.beta. Cannot change later."
        >
          <TextInput id={`${prefix}-key`} name="key" required pattern="[a-z][a-z0-9._-]*" />
        </Field>
      )}
      <Field label="What it controls" htmlFor={`${prefix}-description`}>
        <TextInput
          id={`${prefix}-description`}
          name="description"
          defaultValue={flag?.description}
          required
          maxLength={200}
        />
      </Field>
      <div className="flex items-center gap-2">
        <input
          id={`${prefix}-enabled`}
          name="enabled"
          type="checkbox"
          defaultChecked={flag?.enabled}
          className="size-5 accent-accent"
        />
        <label htmlFor={`${prefix}-enabled`} className="text-sm font-medium">
          Enabled
        </label>
      </div>
      <Field
        label="Share of people (percent)"
        htmlFor={`${prefix}-percentage`}
        hint="0 means only the people listed below. 100 means everyone."
      >
        <TextInput
          id={`${prefix}-percentage`}
          name="percentage"
          type="number"
          min={0}
          max={100}
          defaultValue={flag?.percentage ?? 0}
          className="max-w-32"
        />
      </Field>
      <Field
        label="Always on for these account IDs"
        htmlFor={`${prefix}-users`}
        hint="Separate with commas or spaces."
      >
        <TextInput id={`${prefix}-users`} name="userIds" defaultValue={flag?.userIds.join(", ")} />
      </Field>
    </>
  );
}
