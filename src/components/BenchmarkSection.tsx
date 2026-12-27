import { useMemo, useState } from 'react';
import {
  BENCHMARK_SUITES,
  BENCHMARK_TAB_MAX,
  BENCHMARK_TAB_MIN,
  BenchmarkMetricId,
  computeBenchmarkRows,
  formatAdvantageSummary,
  formatMetricValue,
} from '../utils/benchmarks';

const METRIC_ORDER: BenchmarkMetricId[] = [
  'speedometer',
  'startup',
  'memory',
  'css',
];

export function BenchmarkSection() {
  const [selectedMetric, setSelectedMetric] =
    useState<BenchmarkMetricId>('memory');
  const [tabCount, setTabCount] = useState(40);

  const suite = BENCHMARK_SUITES[selectedMetric];
  const rows = useMemo(
    () => computeBenchmarkRows(selectedMetric, tabCount),
    [selectedMetric, tabCount]
  );
  const advantage = useMemo(
    () => formatAdvantageSummary(selectedMetric, tabCount),
    [selectedMetric, tabCount]
  );

  return (
    <section
      id="benchmarks"
      className="border-b border-[#D8DCE3] bg-[#F6F7F9] py-20 lg:py-24"
    >
      <div className="mx-auto max-w-6xl px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#C84B11]">
              Performance Modeling
            </p>
            <h2
              className="mt-3 font-display text-3xl font-semibold tracking-[-0.025em] text-[#111317] lg:text-4xl"
              style={{ textWrap: 'balance' }}
            >
              Predictable scaling from ten tabs to two hundred.
            </h2>
          </div>
          <p className="max-w-md text-xs leading-relaxed text-[#5B6472]">
            Figures represent Diynosk engineering target projections modeled
            against current C++ browser baselines. Public reproducible suites
            publish alongside the beta release.
          </p>
        </div>

        <div className="mt-10 rounded-lg border border-[#D8DCE3] bg-white p-6 lg:p-8">
          <div className="flex flex-col gap-6 border-b border-[#D8DCE3] pb-6 lg:flex-row lg:items-center lg:justify-between">
            <div
              role="tablist"
              aria-label="Benchmark metrics"
              className="flex flex-wrap items-center gap-1 rounded-md bg-[#F0F2F5] p-1"
            >
              {METRIC_ORDER.map((metricId) => {
                const item = BENCHMARK_SUITES[metricId];
                const isActive = metricId === selectedMetric;
                return (
                  <button
                    key={metricId}
                    type="button"
                    role="tab"
                    id={`bench-tab-${metricId}`}
                    aria-selected={isActive}
                    onClick={() => setSelectedMetric(metricId)}
                    className={`min-h-[38px] rounded px-3.5 py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C84B11] ${
                      isActive
                        ? 'bg-white text-[#111317] shadow-xs'
                        : 'text-[#525B69] hover:text-[#111317]'
                    }`}
                  >
                    {item.tabLabel}
                  </button>
                );
              })}
            </div>

            <div className="w-full max-w-xs">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="tab-workload-slider"
                  className="font-medium text-[#111317]"
                >
                  Open tabs workload
                </label>
                <span
                  data-testid="tab-count-readout"
                  className="font-mono-tabular font-semibold text-[#C84B11]"
                >
                  {tabCount} tabs
                </span>
              </div>
              <input
                id="tab-workload-slider"
                type="range"
                min={BENCHMARK_TAB_MIN}
                max={BENCHMARK_TAB_MAX}
                step={10}
                value={tabCount}
                onChange={(e) => setTabCount(Number(e.target.value))}
                className="diynosk-slider mt-3"
              />
              <div className="mt-1.5 flex justify-between font-mono-tabular text-[11px] text-[#6B7280]">
                <span>{BENCHMARK_TAB_MIN}</span>
                <span>100</span>
                <span>{BENCHMARK_TAB_MAX}</span>
              </div>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <h3 className="font-display text-2xl font-semibold text-[#111317]">
                {suite.title}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#47505E]">
                {suite.subtitle}
              </p>

              <div className="mt-6 border-t border-[#E5E8EE] pt-5">
                <div className="text-xs font-medium text-[#5B6472]">
                  Delta at {tabCount} tabs
                </div>
                <div
                  data-testid="benchmark-advantage"
                  className="mt-1.5 font-display text-xl font-semibold text-[#C84B11]"
                >
                  {advantage}
                </div>
                <p className="mt-3 text-xs leading-relaxed text-[#5B6472]">
                  {suite.methodology}
                </p>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="space-y-6">
                {rows.map((row) => (
                  <div key={row.engineId}>
                    <div className="flex items-baseline justify-between gap-4">
                      <div>
                        <span className="text-sm font-semibold text-[#111317]">
                          {row.label}
                        </span>
                        <span className="ml-2 text-xs text-[#5B6472]">
                          {row.architecture}
                        </span>
                      </div>
                      <span
                        data-testid={`bench-value-${row.engineId}`}
                        className="font-mono-tabular text-sm font-semibold text-[#111317] whitespace-nowrap shrink-0"
                      >
                        {formatMetricValue(row.value, row.unit)}
                      </span>
                    </div>
                    <div className="mt-2 h-3.5 w-full overflow-hidden rounded-sm bg-[#EEF0F4]">
                      <div
                        className={`h-full rounded-sm origin-left transition-transform duration-200 ${
                          row.isBaseline ? 'bg-[#C84B11]' : 'bg-[#8E96A4]'
                        }`}
                        style={{
                          transform: `scaleX(${row.percentOfMax / 100})`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-8 overflow-x-auto border-t border-[#E5E8EE] pt-4">
                <table className="w-full min-w-[420px] text-left text-xs">
                  <thead>
                    <tr className="text-[#5B6472]">
                      <th className="py-2 pr-4 font-medium">Engine</th>
                      <th className="py-2 px-4 font-medium">Target result</th>
                      <th className="py-2 pl-4 text-right font-medium">
                        Relative to Diynosk
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF0F4]">
                    {rows.map((row) => (
                      <tr key={row.engineId}>
                        <td className="py-2.5 pr-4 font-medium text-[#111317]">
                          {row.label}
                        </td>
                        <td className="py-2.5 px-4 font-mono-tabular text-[#47505E]">
                          {formatMetricValue(row.value, row.unit)}
                        </td>
                        <td className="py-2.5 pl-4 text-right font-mono-tabular text-[#47505E]">
                          {row.isBaseline
                            ? 'Baseline (1.00×)'
                            : `${row.ratioToDiynosk.toFixed(2)}× ${
                                suite.direction === 'higher-better'
                                  ? 'slower'
                                  : 'heavier'
                              }`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
