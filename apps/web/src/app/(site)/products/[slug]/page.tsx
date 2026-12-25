import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { CaptionsDemo, MarkingDemo, PadDemo, RoomsDemo } from "@/components/site/feature-demos";
import { Footage, FootagePause } from "@/components/site/footage";
import { StartBand } from "@/components/site/start-band";
import { TodoDemo } from "@/components/site/todo-demo";
import { Arrow } from "@/components/site/tour";
import { productBySlug, products, type Product } from "@/content/products";
import { cn } from "@/lib/cn";

export function generateStaticParams() {
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/products/[slug]">): Promise<Metadata> {
  const product = productBySlug((await params).slug);
  return product ? { title: product.name, description: product.line } : { title: "Page not found" };
}

/** Small working samples, for the products that have one. */
const samples: Partial<Record<Product["slug"], ReactNode>> = {
  meetings: (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-12 md:grid-cols-2">
      <CaptionsDemo />
      <RoomsDemo />
      <div className="md:col-span-2">
        <TodoDemo />
      </div>
    </div>
  ),
  whiteboard: <PadDemo />,
  classroom: <MarkingDemo />,
};

export default async function ProductPage({ params }: PageProps<"/products/[slug]">) {
  const product = productBySlug((await params).slug);
  if (!product) notFound();
  const sample = samples[product.slug];
  return (
    <>
      <section aria-labelledby="product-title" className="hero hero-product">
        <h1 id="product-title" className="site-h1 site-h1-home">
          {product.name}
        </h1>
        <p className="hero-line">{product.line}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/sign-up" className="site-button site-button-lg">
            Create an account
          </Link>
        </div>
      </section>
      <div className="hero-shot">
        <Footage shot={product.hero} eager sizes="(min-width: 80rem) 76rem, 100vw" />
        <FootagePause />
      </div>

      <section aria-labelledby="shows-title" className="site-section">
        <h2 id="shows-title" className="sr-only">
          What it looks like
        </h2>
        <ul className={cn("shows", product.shows.length % 3 === 0 ? "shows-3" : "shows-2")}>
          {product.shows.map((s) => (
            <li key={s.shot}>
              <Footage shot={s.shot} sizes="(min-width: 64rem) 45vw, 100vw" />
              <h3>{s.name}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ul>
      </section>

      {sample ? (
        <section aria-labelledby="try-title" className="try-band">
          <div className="mx-auto max-w-[76rem]">
            <h2 id="try-title" className="site-h2 mb-10 text-center">
              Try it here
            </h2>
            {sample}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="all-title" className="site-section site-section-last">
        <h2 id="all-title" className="site-h2">
          Included
        </h2>
        <ul className="included">
          {product.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        {product.slug === "classroom" ? (
          <p className="mt-8 text-[1.0625rem] text-text-2">
            Not ready for teaching children yet.{" "}
            <Link href="/security#schools" className="site-link">
              See why
            </Link>
          </p>
        ) : null}
        <p className="mt-8">
          <Link href="/features#fair-use" className="site-more">
            Limits
            <Arrow />
          </Link>
        </p>
      </section>
      <StartBand />
    </>
  );
}
