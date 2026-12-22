import { describe, it, expect } from 'vitest';
import { readdirSync, statSync } from 'fs';
import { join } from 'path';

// Vercel's Hobby plan rejects any deployment with more than 12 serverless functions,
// and a rejected deployment means new features never go live. Fold new endpoints into
// existing handlers (or upgrade the plan) before this number goes up.
const LIMIT = 12;

const countFunctions = (dir: string): number =>
  readdirSync(dir).reduce((n, name) => {
    if (name.startsWith('_')) return n;
    const p = join(dir, name);
    return n + (statSync(p).isDirectory() ? countFunctions(p) : /\.(ts|js)$/.test(name) ? 1 : 0);
  }, 0);

describe('serverless function limit', () => {
  it(`stays within ${LIMIT} functions`, () => {
    expect(countFunctions(join(process.cwd(), 'api'))).toBeLessThanOrEqual(LIMIT);
  });
});
