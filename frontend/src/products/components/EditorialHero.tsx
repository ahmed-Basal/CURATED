"use client";

export function EditorialHero({ onExplore }: { onExplore?: () => void }) {
  return (
    <section className="relative overflow-hidden bg-[#3E352B] text-white">
      <div className="mx-auto grid max-w-7xl items-center md:min-h-[430px] md:grid-cols-12">
        <div className="relative z-10 px-6 py-14 sm:px-10 md:col-span-6 lg:px-12 lg:py-20">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D8C5AF]">
            Autumn / Winter Collection
          </p>
          <h1 className="font-editorial mt-3 text-4xl font-normal uppercase leading-[1.03] tracking-[0.04em] text-white sm:text-5xl lg:text-6xl">
            Curated
            <br />
            Fashion
          </h1>
          <p className="mt-4 max-w-md text-xs leading-relaxed text-[#E7DED3] sm:text-sm">
            Essential silhouettes &amp; studio craft. Tailored outerwear, Italian suede footwear, and architectural leather goods.
          </p>
          <div className="mt-7">
            <button
              type="button"
              onClick={onExplore}
              className="rounded-full bg-white px-6 py-2.5 text-xs font-semibold text-[#1A1C1E] shadow-sm transition hover:bg-[#F3F0EB]"
            >
              Explore Collection
            </button>
          </div>
        </div>

        <div className="relative h-72 w-full md:col-span-6 md:h-[430px]">
          <img
            src="/images/products/hero-editorial.jpg"
            alt="Curated Fashion Autumn Winter editorial portrait"
            className="h-full w-full object-cover object-top"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#3E352B] via-transparent to-transparent md:w-28" />
        </div>
      </div>
    </section>
  );
}
