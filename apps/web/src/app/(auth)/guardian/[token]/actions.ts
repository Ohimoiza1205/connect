"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { audit } from "@/server/audit";
import { db } from "@/server/db";
import { openRequest } from "@/server/guardian";
import { layout, sendEmail } from "@/server/mail";

export async function decideGuardianRequest(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const decision = formData.get("decision") === "approve" ? "approved" : "declined";
  const request = await openRequest(token);
  if (!request) redirect(`/guardian/${encodeURIComponent(token)}`);
  const prisma = db();
  const h = await headers();

  if (decision === "approved") {
    await prisma.$transaction([
      prisma.guardianRequest.update({
        where: { id: request.id },
        data: { decidedAt: new Date(), decision },
      }),
      prisma.guardianRequest.updateMany({
        where: { userId: request.userId, decidedAt: null, id: { not: request.id } },
        data: { decidedAt: new Date(), decision: "superseded" },
      }),
      prisma.user.update({ where: { id: request.userId }, data: { status: "active" } }),
    ]);
    await audit("guardian_approved", { targetId: request.userId, headers: h });
    await sendEmail({
      to: request.user.email,
      subject: "Your parent or guardian said yes",
      text: "Good news: your parent or guardian approved your Connect account. You can sign in now.",
      html: layout([
        "Good news: your parent or guardian approved your Connect account. You can sign in now.",
      ]),
    });
  } else {
    // Declined: the child's account and everything in it is deleted.
    await audit("guardian_declined", { targetId: request.userId, headers: h });
    await prisma.user.delete({ where: { id: request.userId } });
  }
  redirect(`/guardian/done?result=${decision}`);
}
