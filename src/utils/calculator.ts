export interface CalculatorResult {
  expression: string;
  value: number;
  formatted: string;
}

const MAX_EXPR_LENGTH = 120;

function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return '';
  if (Number.isInteger(n) && Math.abs(n) < 1e12) {
    return n.toLocaleString('en-US');
  }
  const rounded = Number(n.toPrecision(10));
  return String(rounded);
}

/**
 * Safely evaluates simple arithmetic expressions without eval/Function.
 * Supports +, -, *, /, ^, %, parentheses, unary +/-, and "X% of Y".
 * Returns null if the input is not a math expression (so URLs/queries pass through).
 */
export function evaluateCalculator(raw: string): CalculatorResult | null {
  const input = raw.trim();
  if (!input || input.length > MAX_EXPR_LENGTH) return null;

  // Skip URLs or queries with letters other than the "X% of Y" form
  const percentOfMatch = /^(-?\d+(?:\.\d+)?)\s*%\s+of\s+(-?\d+(?:\.\d+)?)$/i.exec(input);
  if (percentOfMatch) {
    const pct = Number(percentOfMatch[1]);
    const base = Number(percentOfMatch[2]);
    if (!Number.isFinite(pct) || !Number.isFinite(base)) return null;
    const value = (pct / 100) * base;
    if (!Number.isFinite(value)) return null;
    return {
      expression: `${pct}% of ${base}`,
      value,
      formatted: formatNumber(value),
    };
  }

  // Only allow digits, whitespace, decimal point, and arithmetic operators
  const normalized = input.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
  if (!/^[0-9+\-*/%^().\s]+$/.test(normalized)) return null;
  // Must contain at least one operator so plain numbers don't trigger calculator
  if (!/[+\-*/%^]/.test(normalized.replace(/^\s*-/, ''))) return null;
  // Avoid dates like "2026-12-28" or IP-like dots "1.2.3.4"
  if (/\d+\.\d+\.\d+/.test(normalized)) return null;

  let index = 0;

  const skipWhitespace = () => {
    while (index < normalized.length && /\s/.test(normalized[index])) {
      index += 1;
    }
  };

  const parseExpression = (): number | null => {
    let left = parseTerm();
    if (left === null) return null;
    while (true) {
      skipWhitespace();
      const ch = normalized[index];
      if (ch === '+' || ch === '-') {
        index += 1;
        const right = parseTerm();
        if (right === null) return null;
        left = ch === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  };

  const parseTerm = (): number | null => {
    let left = parsePower();
    if (left === null) return null;
    while (true) {
      skipWhitespace();
      const ch = normalized[index];
      if (ch === '*' || ch === '/' || ch === '%') {
        index += 1;
        const right = parsePower();
        if (right === null) return null;
        if (ch === '*') left *= right;
        else if (ch === '/') {
          if (right === 0) return null;
          left /= right;
        } else {
          if (right === 0) return null;
          left %= right;
        }
      } else {
        break;
      }
    }
    return left;
  };

  const parsePower = (): number | null => {
    const base = parseUnary();
    if (base === null) return null;
    skipWhitespace();
    if (normalized[index] === '^') {
      index += 1;
      const exponent = parsePower();
      if (exponent === null || Math.abs(exponent) > 200) return null;
      return base ** exponent;
    }
    return base;
  };

  const parseUnary = (): number | null => {
    skipWhitespace();
    const ch = normalized[index];
    if (ch === '+') {
      index += 1;
      return parseUnary();
    }
    if (ch === '-') {
      index += 1;
      const val = parseUnary();
      return val === null ? null : -val;
    }
    return parsePrimary();
  };

  const parsePrimary = (): number | null => {
    skipWhitespace();
    if (normalized[index] === '(') {
      index += 1;
      const inner = parseExpression();
      skipWhitespace();
      if (inner === null || normalized[index] !== ')') return null;
      index += 1;
      return inner;
    }
    const start = index;
    let seenDot = false;
    while (index < normalized.length) {
      const ch = normalized[index];
      if (ch >= '0' && ch <= '9') {
        index += 1;
      } else if (ch === '.' && !seenDot) {
        seenDot = true;
        index += 1;
      } else {
        break;
      }
    }
    if (index === start) return null;
    const token = normalized.slice(start, index);
    if (token === '.') return null;
    const num = Number(token);
    return Number.isFinite(num) ? num : null;
  };

  const value = parseExpression();
  skipWhitespace();
  if (value === null || index !== normalized.length || !Number.isFinite(value)) {
    return null;
  }

  return {
    expression: normalized.replace(/\s+/g, ' ').trim(),
    value,
    formatted: formatNumber(value),
  };
}
