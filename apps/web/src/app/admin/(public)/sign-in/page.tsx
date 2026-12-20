import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StaffSignInForm } from "@/components/admin/sign-in-form";
import { getStaff } from "@/server/admin/staff-auth";

export const metadata: Metadata = { title: "Admin sign-in", robots: { index: false } };

export default async function AdminSignInPage() {
  if (await getStaff()) redirect("/admin");
  return <StaffSignInForm />;
}
