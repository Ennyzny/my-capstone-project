import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-page flex-1 px-4 py-12 sm:px-6 sm:py-20">
      <h1 className="max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">
        EkoTrstika
      </h1>
      <p className="mt-4 max-w-prose text-lg text-ink-muted">
        Eco-friendly products made from reed. Placeholder home page.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link
          href="/products"
          className="rounded-full bg-brand px-5 py-3 text-center font-medium text-brand-ink"
        >
          See products
        </Link>
        <Link
          href="/contact"
          className="rounded-full border border-line px-5 py-3 text-center font-medium"
        >
          Contact us
        </Link>
      </div>
    </main>
  );
}
