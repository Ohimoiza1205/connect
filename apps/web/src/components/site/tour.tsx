"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { products } from "@/content/products";
import { Footage, FootagePause } from "./footage";

/**
 * The products, one after another. On wide screens the words scroll past one window that stays in
 * place and shows the product being read about; on small screens each product has its own picture.
 */
export function Tour() {
  const [active, setActive] = useState(0);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const steps = list.current?.querySelectorAll<HTMLElement>(":scope > li");
    if (!steps?.length) return;
    // A line across the middle of the screen: the step that touches it is the one being read.
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) setActive([...steps].indexOf(e.target as HTMLElement));
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    for (const s of steps) io.observe(s);
    return () => io.disconnect();
  }, []);

  return (
    <section aria-labelledby="products-title" className="site-section">
      <h2 id="products-title" className="sr-only">
        Products
      </h2>
      <div className="tour">
        <ol ref={list} className="tour-steps">
          {products.map((p, i) => (
            <li key={p.slug} data-active={active === i}>
              <h3 className="tour-name">{p.name}</h3>
              <p className="tour-line">{p.line}</p>
              <Link href={`/products/${p.slug}`} className="site-more">
                Explore {p.name.toLowerCase()}
                <Arrow />
              </Link>
              <Footage shot={p.hero} className="tour-own" />
            </li>
          ))}
        </ol>
        <div className="tour-window">
          <div className="tour-frame">
            {/* The same recordings are described beside the words on small screens. */}
            {products.map((p, i) => (
              <div key={p.slug} className="tour-view" data-active={active === i}>
                <Footage shot={p.hero} off={active !== i} />
              </div>
            ))}
            <FootagePause />
          </div>
        </div>
      </div>
      <FootagePause className="tour-pause" />
    </section>
  );
}

export function Arrow() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="site-arrow">
      <path d="M3 8h9.5M8.5 4l4 4-4 4" />
    </svg>
  );
}
