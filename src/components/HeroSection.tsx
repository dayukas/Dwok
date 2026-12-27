import { ArrowRight } from 'lucide-react';
import { ASSETS, HERO_METRICS } from '../data/diynosk';
import { ResilientImage } from './ResilientImage';

export function HeroSection() {
  return (
    <section
      id="top"
      className="border-b border-[#D8DCE3] bg-[#F6F7F9] pt-12 pb-0 lg:pt-16"
    >
      <div className="mx-auto max-w-6xl px-6 lg:px-8">
        <div className="grid grid-cols-1 items-stretch gap-10 pb-12 lg:grid-cols-12 lg:gap-12 lg:pb-16">
          <div className="flex flex-col justify-between lg:col-span-6">
            <div>
              <p className="text-xs font-medium tracking-wide text-[#5B6472]">
                Built in Rust · Memory-safe engine · Multi-core layout
              </p>

              <h1
                className="mt-5 max-w-[14ch] font-display text-[#111317] font-semibold leading-[1.05] tracking-[-0.03em]"
                style={{
                  fontSize: 'clamp(2.3rem, 3.9vw, 3.6rem)',
                  textWrap: 'balance',
                }}
              >
                A faster browser engineered to reject memory bugs.
              </h1>

              <p className="mt-5 max-w-lg text-base leading-relaxed text-[#47505E]">
                Diynosk replaces decades-old C++ browser internals with a
                ground-up Rust rendering engine. Style calculation runs in
                parallel across every core while strict ownership and origin
                sandboxing lock down every tab.
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <a
                href="#waitlist"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-[#C84B11] px-5 py-2.5 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors duration-100 hover:bg-[#A93D0B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111317]"
              >
                Request Early Access
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>

              <a
                href="#benchmarks"
                className="inline-flex min-h-[40px] items-center text-sm font-medium text-[#111317] whitespace-nowrap shrink-0 underline underline-offset-8 decoration-[#B8BEC9] transition-colors duration-100 hover:decoration-[#C84B11] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C84B11]"
              >
                Explore benchmark targets
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full overflow-hidden rounded-lg border border-[#D8DCE3] bg-[#EAECEF]">
              <ResilientImage
                src={ASSETS.heroHardware}
                alt="Matte dark aluminum laptop running the minimalist Diynosk browser interface in soft daylight"
                fallbackTitle="Diynosk Browser Preview"
                className="h-full min-h-[260px] w-full object-cover aspect-[16/9] lg:aspect-auto"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 border-t border-[#D8DCE3] sm:grid-cols-2 lg:grid-cols-4">
          {HERO_METRICS.map((metric, idx) => (
            <div
              key={metric.label}
              className={`py-7 lg:py-8 ${
                idx > 0
                  ? 'border-t border-[#D8DCE3] sm:border-t-0 lg:border-l lg:pl-7'
                  : ''
              } ${idx === 1 ? 'sm:border-l sm:pl-7' : ''} ${
                idx === 2 ? 'sm:border-t lg:border-t-0' : ''
              } ${idx === 3 ? 'sm:border-t sm:border-l sm:pl-7 lg:border-t-0' : ''} lg:pr-6`}
            >
              <div className="font-mono-tabular text-3xl font-semibold tracking-tight text-[#111317]">
                {metric.value}
              </div>
              <div className="mt-1.5 text-sm font-medium text-[#111317]">
                {metric.label}
              </div>
              <div className="mt-1 text-xs leading-relaxed text-[#5B6472]">
                {metric.context}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
