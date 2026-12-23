import type { Metadata } from "next";
import { setSignupNotifications } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { PageTitle } from "@/components/admin/ui";
import { requireStaff } from "@/server/admin/staff-auth";
import { canStaff, STAFF_ROLE_NAMES, type StaffRole } from "@/server/policy/staff";

export const metadata: Metadata = { title: "My settings" };

export default async function StaffSettingsPage() {
  const staff = await requireStaff();
  const mayNotify = canStaff(staff.role, "view_user_detail").allowed;
  return (
    <>
      <PageTitle title="My settings">
        Signed in as {staff.email}, {STAFF_ROLE_NAMES[staff.role as StaffRole] ?? staff.role}.
      </PageTitle>
      <section className="max-w-2xl rounded-lg border border-border-subtle px-5 py-5">
        <h2 className="mb-2 text-[1.0625rem] font-semibold">Emails about new sign-ups</h2>
        {mayNotify ? (
          <ActionForm action={setSignupNotifications} submitLabel="Save" className="space-y-4">
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm text-text-2">
                Each email has the new person&apos;s name and email only, with a link to them here.
                The Privacy Policy tells people about this.
              </legend>
              {[
                ["off", "Off"],
                ["instant", "Email me for every new account"],
                ["daily", "One summary email each day"],
              ].map(([value, label]) => (
                <div key={value} className="flex items-center gap-2">
                  <input
                    type="radio"
                    id={`notify-${value}`}
                    name="notify"
                    value={value}
                    defaultChecked={staff.notifySignups === value}
                    className="size-5 accent-accent"
                  />
                  <label htmlFor={`notify-${value}`}>{label}</label>
                </div>
              ))}
            </fieldset>
            <p className="text-sm text-muted">
              The daily summary covers the day before, from midnight to midnight UTC.
            </p>
          </ActionForm>
        ) : (
          <p className="text-sm text-text-2">
            Your role does not see people&apos;s details, so it has no sign-up emails.
          </p>
        )}
      </section>
    </>
  );
}
