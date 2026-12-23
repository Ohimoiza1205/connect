import type { Metadata } from "next";
import QRCode from "qrcode";
import { acceptInvite } from "@/app/admin/actions";
import { CopyKey } from "@/components/admin/copy-key";
import { ActionForm } from "@/components/admin/action-form";
import { Field, FinePrint, StepHeading, TextInput } from "@/components/auth/parts";
import { accountsEnv } from "@/lib/env";
import { TOTP_PURPOSE } from "@/server/admin/constants";
import { sha256 } from "@/server/crypto";
import { db } from "@/server/db";
import { isStaffRole, STAFF_ROLE_NAMES } from "@/server/policy/staff";
import { seal, unseal } from "@/server/seal";
import { newTotpSecret, otpauthUri } from "@/server/totp";

export const metadata: Metadata = { title: "Join Connect Admin", robots: { index: false } };

export default async function InvitePage({ params }: PageProps<"/admin/invite/[token]">) {
  const { token } = await params;
  const invite = await db().staffInvite.findUnique({ where: { tokenHash: sha256(token) } });
  if (
    !invite ||
    invite.acceptedAt ||
    invite.revokedAt ||
    invite.expiresAt < new Date() ||
    !isStaffRole(invite.role)
  ) {
    return (
      <StepHeading title="This invitation has expired">
        A link like this works once, for 72 hours. Make a new one on the server: docs/RUNBOOKS.md,
        section 11, has the command.
      </StepHeading>
    );
  }

  // The authenticator secret is created once per invite and kept encrypted until it is accepted.
  const key = accountsEnv().BETTER_AUTH_SECRET;
  let secret: string;
  if (invite.totpSealed) {
    secret = unseal(invite.totpSealed, key, TOTP_PURPOSE);
  } else {
    secret = newTotpSecret();
    await db().staffInvite.update({
      where: { id: invite.id },
      data: { totpSealed: seal(secret, key, TOTP_PURPOSE) },
    });
  }
  const uri = otpauthUri(secret, invite.email);
  const qr = await QRCode.toString(uri, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  const grouped = secret.match(/.{1,4}/g)?.join(" ") ?? secret;

  return (
    <div className="space-y-6">
      <StepHeading title="Join Connect Admin">
        This makes {invite.email} the way into Admin, as {STAFF_ROLE_NAMES[invite.role]}. It is
        separate from your personal Connect account, and always asks for a second code from an app.
      </StepHeading>
      <ol className="list-decimal space-y-2 pl-5 text-text-2">
        <li>Open an authenticator app (Google Authenticator, Microsoft Authenticator or 2FAS).</li>
        <li>
          Scan this code. Are you on that phone now?{" "}
          <a href={uri} className="text-accent underline">
            Open it in the app
          </a>{" "}
          instead, or copy the setup key.
        </li>
        <li>Enter the 6-digit code the app shows.</li>
      </ol>
      <div
        className="w-48 rounded-md bg-white p-2"
        role="img"
        aria-label="QR code for your authenticator app"
        // Generated on the server from our own data: an SVG with no scripts or user text.
        dangerouslySetInnerHTML={{ __html: qr }}
      />
      <div>
        <p className="text-sm font-medium">Setup key</p>
        <p className="font-mono text-sm break-all" data-testid="totp-secret">
          {grouped}
        </p>
        <CopyKey text={secret} />
      </div>
      <ActionForm action={acceptInvite} submitLabel="Finish setup">
        <input type="hidden" name="token" value={token} />
        <Field label="Your name" htmlFor="name" hint="Shown in the audit log next to your actions.">
          <TextInput id="name" name="name" autoComplete="name" required maxLength={80} />
        </Field>
        <Field label="Authenticator code" htmlFor="totp">
          <TextInput
            id="totp"
            name="totp"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            className="max-w-40 tracking-widest"
          />
        </Field>
      </ActionForm>
      <FinePrint>
        If you lose this phone, you need a command on the server to get back in: docs/RUNBOOKS.md,
        section 11. Many authenticator apps can keep a backup, so switch that on.
      </FinePrint>
    </div>
  );
}
