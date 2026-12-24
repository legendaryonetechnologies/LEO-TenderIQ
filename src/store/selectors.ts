import type {
  BidItemRecord,
  DocumentRecord,
  EligibilityRecord,
  TenderIQStateData,
  TenderRecord,
} from '@/types/models';
import { calculateBidLine, daysUntil } from '@/lib/utils';

export function getActiveTenders(state: TenderIQStateData): TenderRecord[] {
  const branchFilter = state.settings.activeBranchFilter;
  return state.tenders.filter(
    (t) => !t.isArchived && (branchFilter === 'all' || t.branchId === branchFilter)
  );
}

export function isOpenTenderStatus(status: TenderRecord['status']): boolean {
  return [
    'open',
    'under_analysis',
    'in_preparation',
    'under_review',
    'ready_to_submit',
    'draft',
  ].includes(status);
}

export interface ReadinessMetrics {
  totalChecklist: number;
  answeredYes: number;
  answeredNo: number;
  answeredUnknown: number;
  completionPercent: number;
}

/**
 * Calculates checklist completion (NOT legal or official eligibility).
 */
export function computeEligibilityReadiness(items: EligibilityRecord[]): ReadinessMetrics {
  const active = items.filter((e) => !e.isArchived);
  const totalChecklist = active.length;
  const answeredYes = active.filter((e) => e.answer === 'yes').length;
  const answeredNo = active.filter((e) => e.answer === 'no').length;
  const answeredUnknown = active.filter((e) => e.answer === 'unknown').length;
  const completionPercent =
    totalChecklist === 0 ? 0 : Math.round(((answeredYes + answeredNo) / totalChecklist) * 100);
  return { totalChecklist, answeredYes, answeredNo, answeredUnknown, completionPercent };
}

export function computeDocumentAlerts(docs: DocumentRecord[], expiryAlertDays = 30) {
  const active = docs.filter((d) => !d.isArchived);
  const expired = active.filter((d) => {
    const du = daysUntil(d.expiry);
    return d.status === 'expired' || (du !== null && du < 0);
  });
  const expiringSoon = active.filter((d) => {
    const du = daysUntil(d.expiry);
    return (
      d.status === 'expiring_soon' || (du !== null && du >= 0 && du <= expiryAlertDays)
    );
  });
  const missingDrafts = active.filter((d) => d.status === 'draft');
  return { expired, expiringSoon, missingDrafts, totalFlagged: expired.length + expiringSoon.length };
}

export function computeBidTotals(items: BidItemRecord[]) {
  return items
    .filter((i) => !i.isArchived)
    .reduce(
      (acc, item) => {
        const calc = calculateBidLine(item.qty, item.cost, item.discountPercent, item.taxPercent);
        return {
          subtotal: acc.subtotal + calc.lineSubtotal,
          discount: acc.discount + calc.discountAmount,
          taxable: acc.taxable + calc.taxableAmount,
          tax: acc.tax + calc.taxAmount,
          grandTotal: acc.grandTotal + calc.lineTotal,
        };
      },
      { subtotal: 0, discount: 0, taxable: 0, tax: 0, grandTotal: 0 }
    );
}

export function computeDashboardKPIs(state: TenderIQStateData) {
  const tenders = getActiveTenders(state);
  const tenderIds = new Set(tenders.map((t) => t.id));

  const openTenders = tenders.filter((t) => isOpenTenderStatus(t.status));
  const dueSoonTenders = openTenders.filter((t) => {
    const du = daysUntil(t.closingDate);
    return du !== null && du >= 0 && du <= state.settings.notifications.deadlineAlertDays;
  });
  const overdueTenders = openTenders.filter((t) => {
    const du = daysUntil(t.closingDate);
    return du !== null && du < 0;
  });

  const scopedEligibility = state.eligibilityItems.filter(
    (e) => !e.isArchived && tenderIds.has(e.tenderId)
  );
  const readiness = computeEligibilityReadiness(scopedEligibility);

  const scopedDocs = state.documents.filter(
    (d) => !d.isArchived && tenderIds.has(d.linkedTenderId)
  );
  const docAlerts = computeDocumentAlerts(scopedDocs, state.settings.notifications.expiryAlertDays);

  const scopedReviews = state.reviews.filter(
    (r) => !r.isArchived && tenderIds.has(r.tenderId)
  );
  const reviewedBids = scopedReviews.filter((r) =>
    ['decision_logged', 'submitted_demo'].includes(r.status)
  );
  const pendingReviews = scopedReviews.filter((r) =>
    ['scheduled', 'in_review', 'overdue'].includes(r.status)
  );

  const scopedBids = state.bidItems.filter(
    (b) => !b.isArchived && tenderIds.has(b.tenderId)
  );
  const bidTotals = computeBidTotals(scopedBids);
  const pipelineValue = openTenders.reduce((sum, t) => sum + t.estimatedValue, 0);

  const pendingRequirements = state.requirements.filter(
    (r) => !r.isArchived && tenderIds.has(r.tenderId) && r.status === 'pending_review'
  );

  return {
    totalTenders: tenders.length,
    openTendersCount: openTenders.length,
    pipelineValue,
    dueSoonCount: dueSoonTenders.length,
    overdueCount: overdueTenders.length,
    dueSoonTenders,
    readiness,
    missingDocsCount: docAlerts.expired.length + docAlerts.missingDrafts.length,
    expiringDocsCount: docAlerts.expiringSoon.length,
    expiredDocsCount: docAlerts.expired.length,
    reviewedBidsCount: reviewedBids.length,
    pendingReviewsCount: pendingReviews.length,
    pendingRequirementsCount: pendingRequirements.length,
    bidTotals,
  };
}
