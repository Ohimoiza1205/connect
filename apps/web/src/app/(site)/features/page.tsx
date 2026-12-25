import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/site/page";
import { StartBand } from "@/components/site/start-band";
import { Arrow } from "@/components/site/tour";
import { accountItems, fairUseLimits } from "@/content/features";
import { products } from "@/content/products";

export const metadata: Metadata = {
  title: "All features",
  description: "Everything in Connect: meetings, whiteboards, classes, messages, and the limits.",
};

/** The full list, for people who want to check one thing. The pictures are on the product pages. */
export default function FeaturesPage() {
  return (
    <>
      <PageIntro title="All features" />
      <div className="mx-auto w-full max-w-7xl px-5 lg:px-8">
        {products.map((p) => (
          <section key={p.slug} id={p.slug} aria-labelledby={`${p.slug}-title`} className="spec">
            <div>
              <h2 id={`${p.slug}-title`} className="site-h2-stop">
                {p.name}
              </h2>
              <Link href={`/products/${p.slug}`} className="site-more mt-3">
                See it<span className="sr-only">: {p.name}</span>
                <Arrow />
              </Link>
            </div>
            <ul>
              {p.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
        <section aria-labelledby="account-title" className="spec">
          <h2 id="account-title" className="site-h2-stop">
            Account
          </h2>
          <ul>
            {accountItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
        <section id="fair-use" aria-labelledby="fair-use-title" className="spec scroll-mt-20">
          <h2 id="fair-use-title" className="site-h2-stop">
            Limits
          </h2>
          <dl>
            {fairUseLimits.map((row) => (
              <div key={row.resource}>
                <dt>{row.resource}</dt>
                <dd>{row.limit}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
      <StartBand />
    </>
  );
}
