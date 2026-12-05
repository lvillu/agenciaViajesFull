import { describe, expect, it } from 'vitest';
import { saleService } from './saleService';

describe('calculateRequiredDeposit', () => {
  it('calculates the provider deposit in USD using the MXN equivalent and exchange rate', () => {
    expect(saleService.calculateRequiredDeposit(123.45, 15, 20.55)).toBe(18.52);
  });

  it('keeps MXN deposits on the existing percentage calculation', () => {
    expect(saleService.calculateRequiredDeposit(10000, 15)).toBe(1500);
  });
});
