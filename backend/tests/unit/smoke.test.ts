import { describe, expect, it } from 'vitest';
import { QUALITY_CRITERIA } from '../../src/config/criteria.js';

describe('Backend test infrastructure smoke check', () => {
  it('verifies that the 13 configured quality criteria weights sum to 100', () => {
    const totalWeight = QUALITY_CRITERIA.reduce(
      (sum, criterion) => sum + criterion.weight,
      0,
    );

    expect(QUALITY_CRITERIA).toHaveLength(13);
    expect(totalWeight).toBe(100);
  });
});
