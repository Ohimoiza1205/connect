import type { LegalBlock, LegalDoc } from "@/content/legal";
import { Notice, PageIntro, Prose, Section } from "@/components/site/page";

function Block({ block }: { block: LegalBlock }) {
  if (typeof block === "string") return <p>{block}</p>;
  return (
    <ul>
      {block.list.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

export function LegalDocument({ doc }: { doc: LegalDoc }) {
  return (
    <>
      <PageIntro eyebrow="Legal" title={doc.title} lead={doc.summary}>
        <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <div className="flex gap-2">
            <dt className="text-muted">Version</dt>
            <dd>{doc.version}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-muted">Effective date</dt>
            <dd>{doc.effective ?? "Not in effect yet"}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-muted">Last updated</dt>
            <dd>
              <time dateTime={doc.updated}>{doc.updated}</time>
            </dd>
          </div>
        </dl>
      </PageIntro>
      <Section className="pb-24">
        <div className="grid gap-10 lg:grid-cols-[14rem_minmax(0,1fr)]">
          <nav aria-label="On this page" className="hidden lg:block">
            <ul className="sticky top-24 space-y-1.5 text-sm">
              {doc.sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="text-text-2 hover:text-text hover:underline">
                    {s.heading}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="min-w-0 space-y-8">
            {!doc.reviewed ? (
              <div className="max-w-[68ch]">
                <Notice title="Draft, pending legal review">
                  This policy has not been reviewed by a lawyer and is not in effect. It describes
                  how Connect intends to work and will change before anyone can sign up.
                </Notice>
              </div>
            ) : null}
            {doc.sections.map((s) => (
              <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className="scroll-mt-24">
                <h2 id={`${s.id}-h`} className="mb-3 text-xl font-semibold tracking-tight">
                  {s.heading}
                </h2>
                <Prose>
                  {s.blocks.map((b, i) => (
                    <Block key={i} block={b} />
                  ))}
                </Prose>
              </section>
            ))}
          </div>
        </div>
      </Section>
    </>
  );
}
