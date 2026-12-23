import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StaffSignInForm } from "@/components/admin/sign-in-form";
import { adminNext } from "@/lib/safe-next";
import { getStaff } from "@/server/admin/staff-auth";

export const metadata: Metadata = { title: "Admin sign-in", robots: { index: false } };

export default async function AdminSignInPage({ searchParams }: PageProps<"/admin/sign-in">) {
  const { next: asked } = await searchParams;
  const next = adminNext(typeof asked === "string" ? asked : null);
  if (await getStaff()) redirect(next);
  return <StaffSignInForm next={next} />;
}
