import type { Metadata } from "next";
import { setSignupNotifications } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { PageTitle } from "@/components/admin/ui";
import { requireStaff } from "@/server/admin/staff-auth";
import { canStaff } from "@/server/policy/staff";

export const metadata: Metadata = { title: "My settings" };

export default async function StaffSettingsPage() {
  const staff = await requireStaff();
  const mayNotify = canStaff(staff.role, "view_user_detail").allowed;
  return (
    <>
      <PageTitle title="My settings" />
      <section className="max-w-2xl rounded-lg border border-border-subtle px-5 py-5">
        <h2 className="mb-2 text-[1.0625rem] font-semibold">Emails about new sign-ups</h2>
        {mayNotify ? (
          <ActionForm action={setSignupNotifications} submitLabel="Save" className="space-y-4">
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm text-text-2">Name and email address only.</legend>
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
          </ActionForm>
        ) : (
          <p className="text-sm text-text-2">Not available for your role.</p>
        )}
      </section>
    </>
  );
}
