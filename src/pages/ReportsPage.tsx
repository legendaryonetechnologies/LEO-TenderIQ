import { useMemo, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  Printer,
  BarChart3,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  Select,
  SimulatedBadge,
} from '@/components/ui/Primitives';
import { useTenderStore } from '@/store/useTenderStore';
import { computeBidTotals, computeDocumentAlerts, computeEligibilityReadiness } from '@/store/selectors';
import { TENDER_STATUS_META } from '@/lib/constants';
import { exportRowsToCSV, exportRowsToExcel } from '@/lib/exports';
import { formatDisplayDate, formatINR } from '@/lib/utils';

export function ReportsPage() {
  const state = useTenderStore();
  const { tenders, eligibilityItems, documents, bidItems, reviews, branches, settings } = state;

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [branchFilter, setBranchFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const scopedTenders = useMemo(() => {
    return tenders.filter((t) => {
      if (t.isArchived) return false;
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (branchFilter !== 'all' && t.branchId !== branchFilter) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      return true;
    });
  }, [tenders, categoryFilter, branchFilter, statusFilter]);

  const tenderIds = useMemo(() => new Set(scopedTenders.map((t) => t.id)), [scopedTenders]);

  const readiness = useMemo(
    () => computeEligibilityReadiness(eligibilityItems.filter((e) => tenderIds.has(e.tenderId))),
    [eligibilityItems, tenderIds]
  );
  const docAlerts = useMemo(
    () =>
      computeDocumentAlerts(
        documents.filter((d) => tenderIds.has(d.linkedTenderId)),
        settings.notifications.expiryAlertDays
      ),
    [documents, tenderIds, settings.notifications.expiryAlertDays]
  );
  const bidTotals = useMemo(
    () => computeBidTotals(bidItems.filter((b) => tenderIds.has(b.tenderId))),
    [bidItems, tenderIds]
  );
  const reviewedCount = useMemo(
    () =>
      reviews.filter(
        (r) =>
          !r.isArchived &&
          tenderIds.has(r.tenderId) &&
          ['decision_logged', 'submitted_demo'].includes(r.status)
      ).length,
    [reviews, tenderIds]
  );

  const categoryChart = useMemo(() => {
    const map = new Map<string, { category: string; tenders: number; valueCr: number }>();
    for (const t of scopedTenders) {
      const cur = map.get(t.category) || { category: t.category, tenders: 0, valueCr: 0 };
      cur.tenders += 1;
      cur.valueCr = Number((cur.valueCr + t.estimatedValue / 1e7).toFixed(2));
      map.set(t.category, cur);
    }
    return Array.from(map.values());
  }, [scopedTenders]);

  const exportRows = () =>
    scopedTenders.map((t) => {
      const tElg = eligibilityItems.filter((e) => e.tenderId === t.id && !e.isArchived);
      const tReadiness = computeEligibilityReadiness(tElg);
      const tBids = bidItems.filter((b) => b.tenderId === t.id && !b.isArchived);
      const tBidTotal = computeBidTotals(tBids).grandTotal;
      return {
        'Reference ID': t.referenceId,
        Title: t.title,
        Category: t.category,
        Branch: branches.find((b) => b.id === t.branchId)?.city || '—',
        'Closing Date': t.closingDate,
        Status: TENDER_STATUS_META[t.status].label,
        'Est. Value (INR)': t.estimatedValue,
        'Checklist Completion (%)': tReadiness.completionPercent,
        'Unknown Checks': tReadiness.answeredUnknown,
        'Bid Pack Est. (INR incl. GST)': tBidTotal,
      };
    });

  return (
    <div className="space-y-4">
      <PageHeader
        title="Reports & Analytics"
        subtitle="Filtered operational, readiness, document compliance, and bid estimate reports computed directly from local records."
        badge={<SimulatedBadge label="Illustrative demo analytics" />}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => exportRowsToCSV(exportRows(), 'leo-tenderiq-report.csv')}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => exportRowsToExcel(exportRows(), 'TenderReport', 'leo-tenderiq-report.xlsx')}>
              <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
            </Button>
            <Button variant="primary" size="sm" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print / PDF
            </Button>
          </>
        }
      />

      {/* Filters */}
      <Card className="p-3 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="w-auto py-1.5 text-xs">
            <option value="all">All Categories</option>
            {settings.tenderCategories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </Select>
          <Select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="w-auto py-1.5 text-xs">
            <option value="all">All Branches</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </Select>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-auto py-1.5 text-xs">
            <option value="all">All Statuses</option>
            {(Object.keys(TENDER_STATUS_META) as Array<keyof typeof TENDER_STATUS_META>)
              .filter((s) => s !== 'archived')
              .map((s) => (
                <option key={s} value={s}>{TENDER_STATUS_META[s].label}</option>
              ))}
          </Select>
          <span className="ml-auto text-xs text-slate-500">
            Scope: <strong>{scopedTenders.length}</strong> tender(s)
          </span>
        </div>
      </Card>

      {/* Summary Metric Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Card className="p-3.5">
          <div className="text-[11px] text-slate-500">Filtered Tenders</div>
          <div className="mt-1 text-2xl font-extrabold">{scopedTenders.length}</div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-slate-500">Readiness Score</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-600">{readiness.completionPercent}%</div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-slate-500">Expired / Draft Docs</div>
          <div className="mt-1 text-2xl font-extrabold text-rose-600">{docAlerts.expired.length + docAlerts.missingDrafts.length}</div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-slate-500">Reviewed Bids</div>
          <div className="mt-1 text-2xl font-extrabold text-purple-600">{reviewedCount}</div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-slate-500">Total Bid Estimates</div>
          <div className="mt-1 font-mono text-lg font-extrabold text-navy-900 dark:text-amber-400">
            {formatINR(bidTotals.grandTotal, true)}
          </div>
        </Card>
      </div>

      {/* Category Value Chart */}
      <Card className="p-4">
        <div className="mb-3 flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-amber-500" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Estimated Value by Category (₹ Crore)
          </h2>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categoryChart} margin={{ top: 8, right: 12, left: -12, bottom: 24 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
              <XAxis dataKey="category" tick={{ fontSize: 10, fill: '#64748b' }} angle={-15} textAnchor="end" interval={0} />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0a1628',
                  borderColor: '#1f4070',
                  color: '#fff',
                  fontSize: '12px',
                  borderRadius: '8px',
                }}
              />
              <Bar dataKey="valueCr" name="Value (₹ Cr)" fill="#0f213d" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Detailed Report Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-navy-950/60 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2.5">Ref ID</th>
                <th className="px-3 py-2.5">Tender Title</th>
                <th className="px-3 py-2.5">Category</th>
                <th className="px-3 py-2.5">Closing</th>
                <th className="px-3 py-2.5 text-right">Est. Value</th>
                <th className="px-3 py-2.5 text-right">Readiness</th>
                <th className="px-3 py-2.5 text-right">Bid Est. (incl. GST)</th>
                <th className="px-3 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {scopedTenders.map((t) => {
                const tRead = computeEligibilityReadiness(eligibilityItems.filter((e) => e.tenderId === t.id));
                const tBid = computeBidTotals(bidItems.filter((b) => b.tenderId === t.id)).grandTotal;
                const sm = TENDER_STATUS_META[t.status];
                return (
                  <tr key={t.id}>
                    <td className="px-3 py-2 font-mono font-semibold text-navy-900 dark:text-amber-400 whitespace-nowrap">{t.referenceId}</td>
                    <td className="px-3 py-2 max-w-[220px] truncate">{t.title}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{t.category}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{formatDisplayDate(t.closingDate, settings.dateFormat)}</td>
                    <td className="px-3 py-2 text-right font-mono">{formatINR(t.estimatedValue, true)}</td>
                    <td className="px-3 py-2 text-right font-semibold">{tRead.completionPercent}%</td>
                    <td className="px-3 py-2 text-right font-mono">{formatINR(tBid, true)}</td>
                    <td className="px-3 py-2"><Badge className={sm.badgeClass}>{sm.label}</Badge></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
