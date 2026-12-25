"use client";

import Link from "next/link";
import { products, type Product } from "@/content/products";
import { useClosingDetails } from "./use-closing-details";

const ICONS: Record<Product["slug"], string> = {
  meetings: "M4 7.5h10.5v9H4zM14.5 10.5 20 7.8v8.4l-5.5-2.7",
  whiteboard: "M4 5.5h16v11H4zM9 20l3-3.5L15 20M8 12.5c1.5-3 3-3 4 0s2.5 3 4 0",
  classroom: "M3 9.5 12 5l9 4.5L12 14zM7 11.7V16c3 2.2 7 2.2 10 0v-4.3M21 9.5V15",
  messages: "M4 5.5h16v10.5H11l-4 3.5V16H4z",
};

export function ProductIcon({ slug }: { slug: Product["slug"] }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="product-icon">
      <path d={ICONS[slug]} />
    </svg>
  );
}

/** The Products menu in the header on wide screens. Opens without JavaScript too. */
export function ProductsMenu() {
  const { ref, close } = useClosingDetails();
  return (
    <details ref={ref} className="products-menu" name="site-menu">
      <summary>
        Products
        <svg viewBox="0 0 12 12" aria-hidden="true">
          <path d="m2.5 4.5 3.5 3.5 3.5-3.5" />
        </svg>
      </summary>
      <div>
        <ul>
          {products.map((p) => (
            <li key={p.slug}>
              <Link href={`/products/${p.slug}`} onClick={close}>
                <ProductIcon slug={p.slug} />
                <span>
                  <span className="products-menu-name">{p.name}</span>
                  <span className="products-menu-line">{p.short}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
