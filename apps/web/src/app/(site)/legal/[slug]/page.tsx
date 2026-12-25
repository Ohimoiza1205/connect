import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LegalDocument } from "@/components/site/legal-document";
import { getLegalDoc, legalDocs } from "@/content/legal";

export function generateStaticParams() {
  return legalDocs.map((doc) => ({ slug: doc.slug }));
}

export async function generateMetadata({ params }: PageProps<"/legal/[slug]">): Promise<Metadata> {
  const doc = getLegalDoc((await params).slug);
  return doc
    ? { title: `${doc.title} (draft)`, description: doc.summary }
    : { title: "Page not found" };
}

export default async function LegalPage({ params }: PageProps<"/legal/[slug]">) {
  const doc = getLegalDoc((await params).slug);
  if (!doc) notFound();
  return <LegalDocument doc={doc} />;
}
