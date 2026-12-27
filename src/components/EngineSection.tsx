import { useState } from 'react';
import { PIPELINE_STAGES } from '../data/diynosk';
import { ResilientImage } from './ResilientImage';

export function EngineSection() {
  const [activeId, setActiveId] = useState(PIPELINE_STAGES[0].id);
  const activeStage =
    PIPELINE_STAGES.find((stage) => stage.id === activeId) ?? PIPELINE_STAGES[0];

  return (
    <section
      id="engine"
      className="border-b border-[#D8DCE3] bg-white py-20 lg:py-24"
    >
      <div className="mx-auto max-w-6xl px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#C84B11]">
              Rust Engine Pipeline
            </p>
            <h2
              className="mt-3 font-display text-3xl font-semibold tracking-[-0.025em] text-[#111317] lg:text-4xl"
              style={{ textWrap: 'balance' }}
            >
              Four safe stages from raw bytes to 120 Hz pixels.
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-[#5B6472]">
            Select any stage in the pipeline to inspect how Diynosk eliminates
            manual memory management and unlocks multi-core execution.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Diynosk engine pipeline stages"
          className="mt-10 grid grid-cols-1 gap-2 border-y border-[#D8DCE3] py-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          {PIPELINE_STAGES.map((stage) => {
            const isSelected = stage.id === activeStage.id;
            return (
              <button
                key={stage.id}
                type="button"
                role="tab"
                id={`stage-tab-${stage.id}`}
                aria-selected={isSelected}
                aria-controls={`stage-panel-${stage.id}`}
                onClick={() => setActiveId(stage.id)}
                className={`flex min-h-[48px] flex-col items-start rounded-md px-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C84B11] ${
                  isSelected
                    ? 'bg-[#111317] text-white'
                    : 'bg-transparent text-[#47505E] transition-colors duration-100 hover:bg-[#F1F3F6] hover:text-[#111317]'
                }`}
              >
                <span
                  className={`font-mono-tabular text-xs ${
                    isSelected ? 'text-[#F09A6E]' : 'text-[#6B7280]'
                  }`}
                >
                  {stage.index}
                </span>
                <span className="mt-1 text-sm font-medium leading-snug">
                  {stage.title}
                </span>
              </button>
            );
          })}
        </div>

        <div
          role="tabpanel"
          id={`stage-panel-${activeStage.id}`}
          aria-labelledby={`stage-tab-${activeStage.id}`}
          className="mt-10 grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12"
        >
          <div className="flex flex-col justify-between lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B6472]">
                <span className="font-mono-tabular font-medium text-[#C84B11]">
                  Stage {activeStage.index}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeStage.parallelism}</span>
              </div>

              <h3 className="mt-3 font-display text-2xl font-semibold tracking-tight text-[#111317] lg:text-[28px]">
                {activeStage.title}
              </h3>

              <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#47505E]">
                {activeStage.summary}
              </p>

              <p className="mt-4 text-sm font-medium text-[#111317]">
                Guarantee: {activeStage.guarantee}
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 border-t border-[#D8DCE3] pt-6 sm:grid-cols-2">
              <div>
                <h4 className="text-xs font-semibold text-[#5B6472]">
                  Legacy C++ bottleneck
                </h4>
                <p className="mt-2 text-sm leading-relaxed text-[#47505E]">
                  {activeStage.legacyProblem}
                </p>
              </div>
              <div>
                <h4 className="text-xs font-semibold text-[#C84B11]">
                  Diynosk Rust approach
                </h4>
                <p className="mt-2 text-sm leading-relaxed text-[#111317]">
                  {activeStage.diynoskSolution}
                </p>
              </div>
            </div>

            <div className="mt-8 overflow-hidden rounded-lg border border-[#23272F] bg-[#111317]">
              <div className="flex items-center justify-between border-b border-[#23272F] px-4 py-2.5 text-xs text-[#A3ABB8]">
                <span className="font-mono-tabular">
                  crates/diynosk-{activeStage.id}/src/lib.rs
                </span>
                <span>Rust 2024</span>
              </div>
              <pre className="overflow-x-auto p-4 text-[13px] leading-relaxed text-[#E6E9EF]">
                <code className="font-mono">{activeStage.codeSnippet}</code>
              </pre>
            </div>
          </div>

          <div className="flex flex-col gap-6 lg:col-span-5">
            <figure className="overflow-hidden rounded-lg border border-[#D8DCE3] bg-[#F1F3F6]">
              <ResilientImage
                src={activeStage.image}
                alt={activeStage.imageAlt}
                fallbackTitle={activeStage.title}
                className={`aspect-[4/3] w-full object-cover ${
                  activeStage.id === 'parser' ? 'object-left' : 'object-center'
                }`}
              />
              <figcaption className="border-t border-[#D8DCE3] bg-white px-4 py-2.5 text-xs text-[#5B6472]">
                Stage {activeStage.index} schematic · {activeStage.parallelism}
              </figcaption>
            </figure>

            <div className="rounded-lg border border-[#D8DCE3] bg-[#F6F7F9] p-5">
              <div className="flex items-baseline justify-between gap-4">
                <h4 className="text-sm font-semibold text-[#111317]">
                  Execution profile
                </h4>
                <span className="text-xs text-[#5B6472]">
                  Target allocation
                </span>
              </div>

              <div className="mt-5 space-y-4">
                {activeStage.lanes.map((lane) => (
                  <div key={lane.name}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#111317]">
                        {lane.name}
                      </span>
                      <span className="font-mono-tabular text-[#5B6472]">
                        {lane.threads}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-sm bg-[#DFE3EA]">
                      <div
                        className="h-full rounded-sm bg-[#C84B11] transition-[transform] duration-200 origin-left"
                        style={{ transform: `scaleX(${lane.widthPercent / 100})` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
