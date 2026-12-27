export type BenchmarkMetricId = 'speedometer' | 'startup' | 'memory' | 'css';

export type EngineId = 'diynosk' | 'chromium' | 'webkit';

export interface BenchmarkResultRow {
  engineId: EngineId;
  label: string;
  architecture: string;
  value: number;
  unit: string;
  ratioToDiynosk: number;
  percentOfMax: number;
  isBaseline: boolean;
}

export interface BenchmarkSuite {
  id: BenchmarkMetricId;
  tabLabel: string;
  title: string;
  subtitle: string;
  unit: string;
  direction: 'higher-better' | 'lower-better';
  methodology: string;
  baseValues: Record<EngineId, number>;
  perTabDelta: Record<EngineId, number>;
}

export const ENGINE_METADATA: Record<
  EngineId,
  { label: string; architecture: string }
> = {
  diynosk: {
    label: 'Diynosk Engine',
    architecture: 'Rust · Parallel DOM & Layout',
  },
  chromium: {
    label: 'Chromium-based',
    architecture: 'C++ · Multi-process Blink',
  },
  webkit: {
    label: 'WebKit-based',
    architecture: 'C++ · Single-threaded Style',
  },
};

export const BENCHMARK_SUITES: Record<BenchmarkMetricId, BenchmarkSuite> = {
  speedometer: {
    id: 'speedometer',
    tabLabel: 'Speedometer 3.0',
    title: 'Interactive Web App Throughput',
    subtitle:
      'Higher is better. Projected score targets on a 10-core desktop CPU across varying active tab loads.',
    unit: 'pts',
    direction: 'higher-better',
    methodology:
      'Measures simulated framework DOM mutations, layout flushes, and paint commits per minute under contention.',
    baseValues: {
      diynosk: 48.2,
      chromium: 31.4,
      webkit: 28.9,
    },
    perTabDelta: {
      diynosk: -0.04,
      chromium: -0.075,
      webkit: -0.068,
    },
  },
  startup: {
    id: 'startup',
    tabLabel: 'Cold Startup',
    title: 'Time to Interactive First Tab',
    subtitle:
      'Lower is better. Projected launch latency from binary execution to restored interactive session.',
    unit: 'ms',
    direction: 'lower-better',
    methodology:
      'Includes process initialization, TLS store load, session deserialization, and first GPU frame commit.',
    baseValues: {
      diynosk: 145,
      chromium: 410,
      webkit: 295,
    },
    perTabDelta: {
      diynosk: 1.8,
      chromium: 7.4,
      webkit: 5.1,
    },
  },
  memory: {
    id: 'memory',
    tabLabel: 'Memory Footprint',
    title: 'Resident RAM Across Active Tabs',
    subtitle:
      'Lower is better. Arena-allocated Rust DOM trees keep per-tab overhead predictable under heavy sessions.',
    unit: 'MB',
    direction: 'lower-better',
    methodology:
      'Total resident set size (RSS) across browser host, GPU process, and isolated tab renderer processes.',
    baseValues: {
      diynosk: 112,
      chromium: 280,
      webkit: 220,
    },
    perTabDelta: {
      diynosk: 18.5,
      chromium: 58.2,
      webkit: 44.0,
    },
  },
  css: {
    id: 'css',
    tabLabel: 'CSS Recalc',
    title: 'Parallel Style Cascade Duration',
    subtitle:
      'Lower is better. Work-stealing selector matching distributes 10,000+ DOM nodes across CPU cores.',
    unit: 'ms',
    direction: 'lower-better',
    methodology:
      'Time required to invalidate and recompute computed style structs after a root stylesheet mutation.',
    baseValues: {
      diynosk: 1.9,
      chromium: 6.1,
      webkit: 5.4,
    },
    perTabDelta: {
      diynosk: 0.008,
      chromium: 0.032,
      webkit: 0.028,
    },
  },
};

export const BENCHMARK_TAB_MIN = 10;
export const BENCHMARK_TAB_MAX = 200;

export function clampTabCount(tabCount: number): number {
  if (!Number.isFinite(tabCount)) {
    return BENCHMARK_TAB_MIN;
  }
  return Math.max(
    BENCHMARK_TAB_MIN,
    Math.min(BENCHMARK_TAB_MAX, Math.round(tabCount))
  );
}

function roundToPrecision(value: number, unit: string): number {
  if (unit === 'MB' || unit === 'ms') {
    return unit === 'ms' && value < 20
      ? Number(value.toFixed(2))
      : Math.round(value);
  }
  return Number(value.toFixed(1));
}

export function computeBenchmarkRows(
  metricId: BenchmarkMetricId,
  rawTabCount: number
): BenchmarkResultRow[] {
  const suite = BENCHMARK_SUITES[metricId];
  const tabs = clampTabCount(rawTabCount);
  const engineIds: EngineId[] = ['diynosk', 'chromium', 'webkit'];

  const rawValues = engineIds.map((engineId) => {
    const raw =
      suite.baseValues[engineId] + suite.perTabDelta[engineId] * (tabs - 10);
    const bounded = Math.max(suite.unit === 'pts' ? 8.0 : 0.4, raw);
    return {
      engineId,
      value: roundToPrecision(bounded, suite.unit),
    };
  });

  const maxValue = Math.max(...rawValues.map((item) => item.value), 1);
  const diynoskValue =
    rawValues.find((item) => item.engineId === 'diynosk')?.value ?? 1;

  return rawValues.map(({ engineId, value }) => {
    const meta = ENGINE_METADATA[engineId];
    const ratioToDiynosk =
      suite.direction === 'higher-better'
        ? Number((diynoskValue / value).toFixed(2))
        : Number((value / diynoskValue).toFixed(2));

    return {
      engineId,
      label: meta.label,
      architecture: meta.architecture,
      value,
      unit: suite.unit,
      ratioToDiynosk,
      percentOfMax: Math.max(6, Math.round((value / maxValue) * 100)),
      isBaseline: engineId === 'diynosk',
    };
  });
}

export function formatAdvantageSummary(
  metricId: BenchmarkMetricId,
  rawTabCount: number
): string {
  const suite = BENCHMARK_SUITES[metricId];
  const rows = computeBenchmarkRows(metricId, rawTabCount);
  const diynosk = rows.find((r) => r.engineId === 'diynosk');
  const chromium = rows.find((r) => r.engineId === 'chromium');
  if (!diynosk || !chromium) return '';

  if (suite.direction === 'higher-better') {
    const pct = Math.round(((diynosk.value - chromium.value) / chromium.value) * 100);
    return `${pct}% higher throughput than Chromium-based target`;
  }
  const savings = Math.round(((chromium.value - diynosk.value) / chromium.value) * 100);
  const factor = (chromium.value / diynosk.value).toFixed(1);
  if (metricId === 'memory') {
    return `${savings}% lower RAM footprint (${factor}× leaner)`;
  }
  return `${factor}× faster (${savings}% lower latency)`;
}

export function formatMetricValue(value: number, unit: string): string {
  if (unit === 'MB' && value >= 1000) {
    return `${(value / 1000).toFixed(2)} GB`;
  }
  if (unit === 'ms' && value < 20) {
    return `${value.toFixed(2)} ms`;
  }
  return `${value.toLocaleString('en-US')} ${unit}`;
}
