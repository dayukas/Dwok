import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateCalculator } from './calculator';

test('evaluateCalculator evaluates arithmetic precedence and parentheses safely', () => {
  assert.equal(evaluateCalculator('2 + 2')?.formatted, '4');
  assert.equal(evaluateCalculator('(12 * 4) - 7')?.formatted, '41');
  assert.equal(evaluateCalculator('10 + 2 * 5')?.formatted, '20');
  assert.equal(evaluateCalculator('2^10')?.formatted, '1,024');
  assert.equal(evaluateCalculator('15% of 240')?.formatted, '36');
  assert.equal(evaluateCalculator('-5 + 8')?.formatted, '3');
});

test('evaluateCalculator rejects non-math inputs, URLs, and division by zero', () => {
  assert.equal(evaluateCalculator(''), null);
  assert.equal(evaluateCalculator('42'), null);
  assert.equal(evaluateCalculator('https://example.com/1+2'), null);
  assert.equal(evaluateCalculator('10 / 0'), null);
  assert.equal(evaluateCalculator('1.2.3.4'), null);
  assert.equal(evaluateCalculator('rust lang'), null);
  assert.equal(evaluateCalculator('2 + (3'), null);
});
