import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BENCHMARK_TAB_MAX,
  BENCHMARK_TAB_MIN,
  clampTabCount,
  computeBenchmarkRows,
  formatAdvantageSummary,
  formatMetricValue,
} from './benchmarks';

test('clampTabCount bounds values within supported range', () => {
  assert.equal(clampTabCount(2), BENCHMARK_TAB_MIN);
  assert.equal(clampTabCount(450), BENCHMARK_TAB_MAX);
  assert.equal(clampTabCount(64.6), 65);
  assert.equal(clampTabCount(Number.NaN), BENCHMARK_TAB_MIN);
});

test('computeBenchmarkRows scales memory monotonically with tab count', () => {
  const lowTabs = computeBenchmarkRows('memory', 10);
  const highTabs = computeBenchmarkRows('memory', 120);

  const diynoskLow = lowTabs.find((r) => r.engineId === 'diynosk')!;
  const diynoskHigh = highTabs.find((r) => r.engineId === 'diynosk')!;
  const chromiumHigh = highTabs.find((r) => r.engineId === 'chromium')!;

  assert.ok(diynoskHigh.value > diynoskLow.value);
  assert.ok(chromiumHigh.value > diynoskHigh.value);
  assert.equal(diynoskHigh.ratioToDiynosk, 1);
  assert.equal(chromiumHigh.percentOfMax, 100);
});

test('speedometer keeps higher-better ratio meaningful', () => {
  const rows = computeBenchmarkRows('speedometer', 20);
  const diynosk = rows.find((r) => r.engineId === 'diynosk')!;
  const chromium = rows.find((r) => r.engineId === 'chromium')!;

  assert.ok(diynosk.value > chromium.value);
  assert.ok(chromium.ratioToDiynosk > 1);
});

test('formatAdvantageSummary returns clear plain-language delta', () => {
  const memorySummary = formatAdvantageSummary('memory', 60);
  assert.match(memorySummary, /lower RAM footprint/);

  const speedSummary = formatAdvantageSummary('speedometer', 20);
  assert.match(speedSummary, /higher throughput/);
});

test('formatMetricValue converts large megabyte totals to GB', () => {
  assert.equal(formatMetricValue(2450, 'MB'), '2.45 GB');
  assert.equal(formatMetricValue(420, 'MB'), '420 MB');
  assert.equal(formatMetricValue(1.9, 'ms'), '1.90 ms');
});
