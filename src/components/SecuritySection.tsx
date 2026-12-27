import { useState } from 'react';
import { Lock, ShieldCheck, ShieldOff } from 'lucide-react';
import { ASSETS, EXPLOIT_COMPARISONS } from '../data/diynosk';
import { ResilientImage } from './ResilientImage';

export function SecuritySection() {
  const [selectedId, setSelectedId] = useState(EXPLOIT_COMPARISONS[0].id);
  const current =
    EXPLOIT_COMPARISONS.find((item) => item.id === selectedId) ??
    EXPLOIT_COMPARISONS[0];

  return (
    <section
      id="security"
      className="bg-[#111317] py-20 text-[#F4F6F9] lg:py-24"
    >
      <div className="mx-auto max-w-6xl px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wide text-[#F09A6E]">
              Security Architecture
            </p>
            <h2
              className="mt-3 font-display text-3xl font-semibold tracking-[-0.025em] text-white lg:text-4xl"
              style={{ textWrap: 'balance' }}
            >
              Entire exploit classes eliminated before runtime.
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-[#B6BDC9]">
            Select an attack vector to compare how traditional C++ browser
            engines fail against how Diynosk neutralizes it with Rust and
            process isolation.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div
            role="tablist"
            aria-label="Browser vulnerability classes"
            className="flex flex-col gap-2 lg:col-span-4"
          >
            {EXPLOIT_COMPARISONS.map((item) => {
              const isActive = item.id === current.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSelectedId(item.id)}
                  className={`flex min-h-[60px] flex-col items-start rounded-md border px-4 py-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F09A6E] ${
                    isActive
                      ? 'border-[#C84B11] bg-[#1B1F27] text-white'
                      : 'border-[#262B35] bg-transparent text-[#B6BDC9] transition-colors duration-100 hover:border-[#3A4150] hover:text-white'
                  }`}
                >
                  <span className="text-sm font-semibold">{item.label}</span>
                  <span className="mt-0.5 text-xs text-[#9AA3B2]">
                    {item.shareNote}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            role="tabpanel"
            className="rounded-lg border border-[#262B35] bg-[#171A21] p-6 lg:col-span-8 lg:p-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262B35] pb-4">
              <h3 className="font-display text-2xl font-semibold text-white">
                {current.label}
              </h3>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F09A6E]">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Blocked by architecture
              </span>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#C5CBD6]">
              {current.summary}
            </p>

            <div className="mt-7 grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div className="rounded-md border border-[#303542] bg-[#12151B] p-5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#D69E9E]">
                  <ShieldOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Legacy C++ engine
                </div>
                <p className="mt-3 text-sm leading-relaxed text-[#B6BDC9]">
                  {current.legacyOutcome}
                </p>
              </div>

              <div className="rounded-md border border-[#6E3419] bg-[#1E1614] p-5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#F4AD88]">
                  <ShieldCheck
                    className="h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  Diynosk Rust engine
                </div>
                <p className="mt-3 text-sm leading-relaxed text-[#F1F3F6]">
                  {current.diynoskOutcome}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#262B35] pt-4 text-xs text-[#A3ABB8]">
              <span>Primary defense layer</span>
              <span className="font-mono text-[#E6E9EF]">
                {current.defenseLayer}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-2">
          <div className="overflow-hidden rounded-lg border border-[#262B35] bg-[#171A21]">
            <ResilientImage
              src={ASSETS.sandboxIsolation}
              alt="Four parallel frosted glass containment chambers representing isolated browser tab sandboxes"
              fallbackTitle="Strict Site Isolation"
              className="aspect-[16/10] w-full object-cover"
            />
            <div className="p-6">
              <h3 className="font-display text-lg font-semibold text-white">
                Zero-trust per-origin isolation
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#B6BDC9]">
                Each origin executes inside its own OS process with denied
                filesystem and clipboard capabilities until explicitly granted
                by the user.
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-[#262B35] bg-[#171A21]">
            <ResilientImage
              src={ASSETS.compositorLayers}
              alt="Layered optical glass planes with warm copper edges symbolizing GPU compositing"
              fallbackTitle="Deterministic GPU Compositor"
              className="aspect-[16/10] w-full object-cover"
            />
            <div className="p-6">
              <h3 className="font-display text-lg font-semibold text-white">
                Isolated media &amp; GPU pipelines
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#B6BDC9]">
                Untrusted font tables, images, and shader payloads decode in
                safe Rust crates outside the privileged browser host process.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
