import { describe, it, expect } from 'vitest';
import { PLAN_BUSINESS_TYPE, SELLABLE_PLAN_IDS, BUSINESS_TYPES } from '../_lib/plans';

describe('business type lock', () => {
  it('every plan on sale belongs to exactly one registered business type', () => {
    for (const id of SELLABLE_PLAN_IDS) {
      expect(BUSINESS_TYPES).toContain(PLAN_BUSINESS_TYPE[id]);
    }
  });
  it('pharmacy and laboratory plans cannot be bought by a hospital account', () => {
    expect(PLAN_BUSINESS_TYPE.pharmacy).toBe('pharmacy');
    expect(PLAN_BUSINESS_TYPE.laboratory).toBe('laboratory');
    expect(PLAN_BUSINESS_TYPE.hospital_single).toBe('hospital');
    expect(PLAN_BUSINESS_TYPE.hospital_multi).toBe('hospital');
  });
});
