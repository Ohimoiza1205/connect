import { serverEnv } from "@/lib/env";

/**
 * Shows a public contact address from the environment, or says plainly that none exists yet.
 * Server component: reads server environment variables.
 */
export function ContactAddress({ kind }: { kind: "general" | "security" }) {
  const env = serverEnv();
  const address =
    kind === "security" ? (env.SECURITY_EMAIL ?? env.CONTACT_EMAIL) : env.CONTACT_EMAIL;
  if (!address) {
    return (
      <span>
        A contact address has not been set up yet. One will be published here before anyone can sign
        up.
      </span>
    );
  }
  return (
    <a href={`mailto:${address}`} className="text-accent underline">
      {address}
    </a>
  );
}
