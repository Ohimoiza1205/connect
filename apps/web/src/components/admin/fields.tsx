import { Field, TextInput } from "@/components/auth/parts";

/** A fresh authenticator code, asked again for sensitive changes (ADM-AC-04). */
export function TotpField({ id = "totp" }: { id?: string }) {
  return (
    <Field
      label="Authenticator code"
      htmlFor={id}
      hint="From your authenticator app. Needed for this change."
    >
      <TextInput
        id={id}
        name="totp"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
        required
        className="max-w-40 tracking-widest"
      />
    </Field>
  );
}

export function ReasonField({ id, optional }: { id: string; optional?: boolean }) {
  return (
    <Field
      label={optional ? "Reason (optional)" : "Reason"}
      htmlFor={id}
      hint={optional ? "For yourself, later. Saved in the audit log." : "Saved in the audit log."}
    >
      <textarea
        id={id}
        name="reason"
        required={!optional}
        minLength={optional ? undefined : 5}
        maxLength={500}
        rows={2}
        className="w-full rounded-[10px] border border-border-strong bg-raised px-3.5 py-2.5 text-base outline-none focus:border-accent focus:ring-3 focus:ring-accent/20"
      />
    </Field>
  );
}
