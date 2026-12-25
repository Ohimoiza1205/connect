import Link from "next/link";

/** The last thing on a page about the product: the way in. */
export function StartBand() {
  return (
    <section aria-labelledby="start-title" className="start-band">
      <div>
        <h2 id="start-title" className="site-h2">
          Get started
        </h2>
        <div className="flex flex-wrap gap-3">
          <Link href="/sign-up" className="site-button site-button-lg start-band-first">
            Create an account
          </Link>
          <Link href="/contact" className="site-button site-button-lg start-band-second">
            Contact us
          </Link>
        </div>
      </div>
    </section>
  );
}
