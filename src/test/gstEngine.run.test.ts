import { describe, it, expect } from 'vitest';
import { runGstEngineTests } from './gstEngine.test';

// gstEngine.test.ts exposes a hand-rolled runner; this adapter executes it
// under `npm test` and fails on any failing assertion.
describe('GST engine suite', () => {
  const { passed, failed, results } = runGstEngineTests();

  it('has assertions', () => {
    expect(passed + failed).toBeGreaterThan(0);
  });

  it('passes every assertion', () => {
    const failures = results.filter((r) => r.status === 'FAIL');
    expect(failures).toEqual([]);
  });
});
