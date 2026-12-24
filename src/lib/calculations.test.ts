import { describe, expect, it } from 'vitest';
import { calculateBidLine, nextReferenceId } from '@/lib/utils';
import { runSimulatedRequirementAnalysis } from '@/lib/analyzerEngine';
import { DEFAULT_ANALYZER_RULES } from '@/data/seedData';
import { computeEligibilityReadiness } from '@/store/selectors';
import { parseCSVText } from '@/lib/exports';
import type { EligibilityRecord } from '@/types/models';

describe('LEO TenderIQ calculations & deterministic engine', () => {
  it('computes bid line subtotal, discount, GST, and rounded total correctly', () => {
    // Worked test case: qty = 4, unit cost = 850000, discount = 5%, GST = 18%
    // subtotal = 3,400,000; discount = 170,000; taxable = 3,230,000; tax = 581,400; total = 3,811,400
    const res = calculateBidLine(4, 850000, 5, 18);
    expect(res.lineSubtotal).toBe(3400000);
    expect(res.discountAmount).toBe(170000);
    expect(res.taxableAmount).toBe(3230000);
    expect(res.taxAmount).toBe(581400);
    expect(res.lineTotal).toBe(3811400);
  });

  it('guards against negative quantities and out-of-range percentages', () => {
    const res = calculateBidLine(-2, 1000, 150, -5);
    expect(res.lineSubtotal).toBe(0);
    expect(res.discountAmount).toBe(0);
    expect(res.taxAmount).toBe(0);
    expect(res.lineTotal).toBe(0);
  });

  it('runs deterministic local keyword requirement analysis with transparent formula', () => {
    const text = 'Bidder must submit audited turnover certificate with minimum 5 crore annual turnover.';
    const res = runSimulatedRequirementAnalysis(text, DEFAULT_ANALYZER_RULES);
    expect(res.requirementType).toBe('financial');
    expect(res.matchedKeywords.length).toBeGreaterThanOrEqual(2);
    expect(res.simulationConfidence).toBeGreaterThan(50);
    expect(res.simulationConfidence).toBeLessThanOrEqual(95);
    expect(res.simulationExplanation).toContain('Simulated / local demo');
  });

  it('returns fallback result when no keywords match', () => {
    const res = runSimulatedRequirementAnalysis('General administrative remark xyz123', DEFAULT_ANALYZER_RULES);
    expect(res.matchedKeywords).toHaveLength(0);
    expect(res.simulationConfidence).toBe(20);
  });

  it('computes eligibility completion without counting unknowns as complete', () => {
    const sample: EligibilityRecord[] = [
      { id: '1', referenceId: 'ELG-1', tenderId: 't1', requirementId: 'r1', answer: 'yes', evidenceReference: '', expiry: '', responsibleStaffId: 's1', note: '', status: 'evidenced', isArchived: false, createdAt: '', updatedAt: '' },
      { id: '2', referenceId: 'ELG-2', tenderId: 't1', requirementId: 'r2', answer: 'no', evidenceReference: '', expiry: '', responsibleStaffId: 's1', note: '', status: 'flagged_gap', isArchived: false, createdAt: '', updatedAt: '' },
      { id: '3', referenceId: 'ELG-3', tenderId: 't1', requirementId: 'r3', answer: 'unknown', evidenceReference: '', expiry: '', responsibleStaffId: 's1', note: '', status: 'pending', isArchived: false, createdAt: '', updatedAt: '' },
      { id: '4', referenceId: 'ELG-4', tenderId: 't1', requirementId: 'r4', answer: 'unknown', evidenceReference: '', expiry: '', responsibleStaffId: 's1', note: '', status: 'pending', isArchived: false, createdAt: '', updatedAt: '' },
    ];
    const m = computeEligibilityReadiness(sample);
    expect(m.totalChecklist).toBe(4);
    expect(m.answeredYes).toBe(1);
    expect(m.answeredNo).toBe(1);
    expect(m.answeredUnknown).toBe(2);
    expect(m.completionPercent).toBe(50);
  });

  it('generates sequential human-readable reference IDs', () => {
    const year = new Date().getFullYear();
    const ref = nextReferenceId('TND', [`TND-${year}-001`, `TND-${year}-012`]);
    expect(ref).toBe(`TND-${year}-013`);
  });

  it('parses quoted CSV fields cleanly', () => {
    const csv = 'Title,Authority,Value\n"DMS, Portal","TN Corp",1500000\n"Solar Depot","CBE Trust",2400000';
    const parsed = parseCSVText(csv);
    expect(parsed.headers).toEqual(['Title', 'Authority', 'Value']);
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0][0]).toBe('DMS, Portal');
  });
});
