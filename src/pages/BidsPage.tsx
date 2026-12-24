import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Calculator,
  Copy,
  Edit3,
  Archive,
  RotateCcw,
  Download,
  FileSpreadsheet,
  Printer,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  FormField,
  Input,
  PageHeader,
  Select,
  SimulatedBadge,
  Textarea,
} from '@/components/ui/Primitives';
import { Modal } from '@/components/ui/Modal';
import { useTenderStore } from '@/store/useTenderStore';
import { computeBidTotals } from '@/store/selectors';
import { BID_STATUS_META } from '@/lib/constants';
import { bidFormSchema } from '@/lib/validation';
import {
  exportRowsToCSV,
  exportRowsToExcel,
  openPrintableTenderPack,
} from '@/lib/exports';
import { calculateBidLine, formatINR, nextReferenceId } from '@/lib/utils';
import type { BidItemRecord, BidStatus } from '@/types/models';

export function BidsPage() {
  const state = useTenderStore();
  const { bidItems, tenders, staff, settings, can, pushToast } = state;

  const [query, setQuery] = useState('');
  const [tenderFilter, setTenderFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showArchived, setShowArchived] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BidItemRecord | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    referenceId: '',
    tenderId: '',
    technicalItem: '',
    commercialItem: '',
    qty: '1',
    cost: '0',
    discountPercent: String(settings.defaultDiscountPercent),
    taxPercent: String(settings.defaultTaxPercent),
    quote: '',
    assumptions: '',
    status: 'draft' as BidStatus,
    ownerId: '',
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bidItems.filter((b) => {
      if (!showArchived && b.isArchived) return false;
      if (showArchived && !b.isArchived) return false;
      if (tenderFilter !== 'all' && b.tenderId !== tenderFilter) return false;
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (q) {
        return (
          b.referenceId.toLowerCase().includes(q) ||
          b.technicalItem.toLowerCase().includes(q) ||
          b.commercialItem.toLowerCase().includes(q) ||
          b.quote.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [bidItems, showArchived, tenderFilter, statusFilter, query]);

  const totals = useMemo(() => computeBidTotals(filtered), [filtered]);
  const liveCalc = useMemo(
    () =>
      calculateBidLine(
        Number(form.qty) || 0,
        Number(form.cost) || 0,
        Number(form.discountPercent) || 0,
        Number(form.taxPercent) || 0
      ),
    [form.qty, form.cost, form.discountPercent, form.taxPercent]
  );

  const openCreate = () => {
    setEditing(null);
    setFormErrors({});
    setForm({
      referenceId: nextReferenceId(
        settings.referenceFormats.bidPrefix,
        bidItems.map((b) => b.referenceId)
      ),
      tenderId:
        tenderFilter !== 'all'
          ? tenderFilter
          : tenders.find((t) => !t.isArchived)?.id || '',
      technicalItem: '',
      commercialItem: '',
      qty: '1',
      cost: '100000',
      discountPercent: String(settings.defaultDiscountPercent),
      taxPercent: String(settings.defaultTaxPercent),
      quote: `QTN-${new Date().getFullYear()}-${String(bidItems.length + 1).padStart(3, '0')}`,
      assumptions: '',
      status: 'draft',
      ownerId: state.activeUserId || staff[0]?.id || '',
    });
    setFormOpen(true);
  };

  const openEdit = (b: BidItemRecord) => {
    setEditing(b);
    setFormErrors({});
    setForm({
      referenceId: b.referenceId,
      tenderId: b.tenderId,
      technicalItem: b.technicalItem,
      commercialItem: b.commercialItem,
      qty: String(b.qty),
      cost: String(b.cost),
      discountPercent: String(b.discountPercent),
      taxPercent: String(b.taxPercent),
      quote: b.quote,
      assumptions: b.assumptions,
      status: b.status,
      ownerId: b.ownerId,
    });
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = bidFormSchema.safeParse(form);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) errs[String(issue.path[0])] = issue.message;
      setFormErrors(errs);
      return;
    }
    if (editing) {
      state.updateBidItem(editing.id, parsed.data);
      pushToast({ title: 'Bid line updated', message: parsed.data.referenceId, variant: 'success' });
    } else {
      state.createBidItem(parsed.data);
      pushToast({ title: 'Bid line added', message: parsed.data.referenceId, variant: 'success' });
    }
    setFormOpen(false);
  };

  const exportRows = () =>
    filtered.map((b) => {
      const c = calculateBidLine(b.qty, b.cost, b.discountPercent, b.taxPercent);
      return {
        'Reference ID': b.referenceId,
        Tender: tenders.find((t) => t.id === b.tenderId)?.referenceId || '—',
        'Technical Item': b.technicalItem,
        'Commercial Item': b.commercialItem,
        Qty: b.qty,
        'Unit Cost (INR)': b.cost,
        'Line Subtotal (INR)': c.lineSubtotal,
        'Discount %': b.discountPercent,
        'Tax (GST %)': b.taxPercent,
        'Tax Amount (INR)': c.taxAmount,
        'Line Total (INR)': c.lineTotal,
        Quote: b.quote,
        Status: BID_STATUS_META[b.status].label,
        Assumptions: b.assumptions,
      };
    });

  const handlePrintSelectedTender = () => {
    const targetId = tenderFilter !== 'all' ? tenderFilter : filtered[0]?.tenderId;
    const tender = tenders.find((t) => t.id === targetId);
    if (!tender) return;
    openPrintableTenderPack({
      profile: settings.businessProfile,
      tender,
      requirements: state.requirements.filter((r) => r.tenderId === tender.id && !r.isArchived),
      eligibility: state.eligibilityItems.filter((e) => e.tenderId === tender.id && !e.isArchived),
      documents: state.documents.filter((d) => d.linkedTenderId === tender.id && !d.isArchived),
      bids: state.bidItems.filter((b) => b.tenderId === tender.id && !b.isArchived),
      reviews: state.reviews.filter((r) => r.tenderId === tender.id && !r.isArchived),
      dateFormat: settings.dateFormat,
    });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Bid Preparation"
        subtitle="Cost schedules, editable commercial drafts, and GST demo calculations. No automatic official submissions."
        badge={<SimulatedBadge label="Demo pricing estimates" />}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={handlePrintSelectedTender} disabled={filtered.length === 0}>
              <Printer className="h-3.5 w-3.5" /> Print Pack
            </Button>
            {can('bids', 'export') && (
              <>
                <Button variant="outline" size="sm" onClick={() => exportRowsToCSV(exportRows(), 'leo-tenderiq-bids.csv')}>
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
                <Button variant="outline" size="sm" onClick={() => exportRowsToExcel(exportRows(), 'BidSchedule', 'leo-tenderiq-bids.xlsx')}>
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                </Button>
              </>
            )}
            {can('bids', 'create') && (
              <Button variant="amber" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" /> Add Bid Item
              </Button>
            )}
          </>
        }
      />

      {/* Financial Summary KPI Row */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Line Subtotal</div>
          <div className="mt-1 font-mono text-lg font-extrabold text-slate-900 dark:text-white">
            {formatINR(totals.subtotal)}
          </div>
          <div className="text-[10px] text-slate-400">{filtered.length} line item(s)</div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Total Discount</div>
          <div className="mt-1 font-mono text-lg font-extrabold text-amber-600">
            −{formatINR(totals.discount)}
          </div>
          <div className="text-[10px] text-slate-400">Pre-tax deductions</div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Estimated Tax (GST Demo)</div>
          <div className="mt-1 font-mono text-lg font-extrabold text-slate-800 dark:text-slate-200">
            +{formatINR(totals.tax)}
          </div>
          <div className="text-[10px] text-slate-400">Default config: {settings.defaultTaxPercent}%</div>
        </Card>
        <Card className="border-navy-800 bg-navy-900 p-3.5 text-white dark:border-amber-500/40">
          <div className="text-[11px] font-medium text-slate-300">Grand Total (Payable Est.)</div>
          <div className="mt-1 font-mono text-lg font-extrabold text-amber-400">
            {formatINR(totals.grandTotal)}
          </div>
          <div className="text-[10px] text-slate-400">Illustrative INR — not tax advice</div>
        </Card>
      </div>

      {/* Filters */}
      <Card className="p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search item, quote ref..."
              className="pl-8 py-1.5 text-xs"
            />
          </div>
          <Select value={tenderFilter} onChange={(e) => setTenderFilter(e.target.value)} className="w-auto py-1.5 text-xs">
            <option value="all">All Tenders</option>
            {tenders.filter((t) => !t.isArchived).map((t) => (
              <option key={t.id} value={t.id}>{t.referenceId} — {t.title.slice(0, 26)}</option>
            ))}
          </Select>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-auto py-1.5 text-xs">
            <option value="all">All Statuses</option>
            {(Object.keys(BID_STATUS_META) as BidStatus[])
              .filter((st) => st !== 'archived')
              .map((st) => (
                <option key={st} value={st}>{BID_STATUS_META[st].label}</option>
              ))}
          </Select>
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer ml-1">
            <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
            Archived
          </label>
        </div>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Calculator className="h-6 w-6" />}
              title="No bid line items found"
              description="Add technical & commercial line items to compute tender bid estimates."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-navy-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">Ref ID</th>
                  <th className="px-3 py-2.5">Tender</th>
                  <th className="px-3 py-2.5">Technical / Commercial Item</th>
                  <th className="px-3 py-2.5 text-right">Qty</th>
                  <th className="px-3 py-2.5 text-right">Unit Cost</th>
                  <th className="px-3 py-2.5 text-right">Disc / GST</th>
                  <th className="px-3 py-2.5 text-right">Line Total</th>
                  <th className="px-3 py-2.5">Quote</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((b) => {
                  const tender = tenders.find((t) => t.id === b.tenderId);
                  const calc = calculateBidLine(b.qty, b.cost, b.discountPercent, b.taxPercent);
                  const sm = BID_STATUS_META[b.status];
                  return (
                    <tr key={b.id} className="hover:bg-slate-50/80 dark:hover:bg-navy-800/40">
                      <td className="px-3 py-2.5 font-mono font-semibold text-navy-900 dark:text-amber-400 whitespace-nowrap">
                        {b.referenceId}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] whitespace-nowrap">
                        {tender?.referenceId || '—'}
                      </td>
                      <td className="px-3 py-2.5 max-w-[230px]">
                        <div className="font-medium text-slate-900 dark:text-white">{b.technicalItem}</div>
                        <div className="text-[11px] text-slate-500">{b.commercialItem}</div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono">{b.qty}</td>
                      <td className="px-3 py-2.5 text-right font-mono whitespace-nowrap">{formatINR(b.cost)}</td>
                      <td className="px-3 py-2.5 text-right text-[11px] whitespace-nowrap text-slate-500">
                        {b.discountPercent}% / {b.taxPercent}%
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900 dark:text-amber-400 whitespace-nowrap">
                        {formatINR(calc.lineTotal)}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px]">{b.quote}</td>
                      <td className="px-3 py-2.5"><Badge className={sm.badgeClass}>{sm.label}</Badge></td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {can('bids', 'edit') && !b.isArchived && (
                            <button onClick={() => openEdit(b)} className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-800 cursor-pointer" title="Edit">
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {can('bids', 'create') && !b.isArchived && (
                            <button
                              onClick={() => {
                                const copy = state.duplicateBidItem(b.id);
                                if (copy) pushToast({ title: 'Bid line duplicated', message: copy.referenceId, variant: 'info' });
                              }}
                              className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-800 cursor-pointer"
                              title="Duplicate"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {can('bids', 'archive') &&
                            (b.isArchived ? (
                              <button onClick={() => state.restoreBidItem(b.id)} className="rounded p-1 text-emerald-600 cursor-pointer" title="Restore">
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            ) : (
                              <button onClick={() => state.archiveBidItem(b.id)} className="rounded p-1 text-slate-400 hover:text-rose-600 cursor-pointer" title="Archive">
                                <Archive className="h-3.5 w-3.5" />
                              </button>
                            ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Form Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Bid Line — ${editing.referenceId}` : 'Add Bid Preparation Item'}
        size="lg"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="amber" size="sm" onClick={handleSave}>Save Line Item</Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Reference ID" required error={formErrors.referenceId}>
            <Input value={form.referenceId} onChange={(e) => setForm((f) => ({ ...f, referenceId: e.target.value }))} />
          </FormField>
          <FormField label="Linked Tender" required error={formErrors.tenderId}>
            <Select value={form.tenderId} onChange={(e) => setForm((f) => ({ ...f, tenderId: e.target.value }))}>
              <option value="">Select tender...</option>
              {tenders.filter((t) => !t.isArchived).map((t) => (
                <option key={t.id} value={t.id}>{t.referenceId} — {t.title.slice(0, 32)}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Technical Item" required error={formErrors.technicalItem}>
            <Input value={form.technicalItem} onChange={(e) => setForm((f) => ({ ...f, technicalItem: e.target.value }))} />
          </FormField>
          <FormField label="Commercial Item" required error={formErrors.commercialItem}>
            <Input value={form.commercialItem} onChange={(e) => setForm((f) => ({ ...f, commercialItem: e.target.value }))} />
          </FormField>
          <FormField label="Quantity" required error={formErrors.qty}>
            <Input type="number" min="0" value={form.qty} onChange={(e) => setForm((f) => ({ ...f, qty: e.target.value }))} />
          </FormField>
          <FormField label="Unit Cost (INR)" required error={formErrors.cost}>
            <Input type="number" min="0" value={form.cost} onChange={(e) => setForm((f) => ({ ...f, cost: e.target.value }))} />
          </FormField>
          <FormField label="Discount %" error={formErrors.discountPercent}>
            <Input type="number" min="0" max="100" step="0.5" value={form.discountPercent} onChange={(e) => setForm((f) => ({ ...f, discountPercent: e.target.value }))} />
          </FormField>
          <FormField label="Tax / GST % (Demo Config)" error={formErrors.taxPercent}>
            <Input type="number" min="0" max="100" step="0.5" value={form.taxPercent} onChange={(e) => setForm((f) => ({ ...f, taxPercent: e.target.value }))} />
          </FormField>
          <div className="sm:col-span-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-navy-950">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div><span className="text-slate-500">Subtotal:</span><div className="font-mono font-semibold">{formatINR(liveCalc.lineSubtotal)}</div></div>
              <div><span className="text-slate-500">Discount:</span><div className="font-mono font-semibold text-amber-600">−{formatINR(liveCalc.discountAmount)}</div></div>
              <div><span className="text-slate-500">GST Tax:</span><div className="font-mono font-semibold">+{formatINR(liveCalc.taxAmount)}</div></div>
              <div><span className="text-slate-500">Line Total:</span><div className="font-mono font-extrabold text-navy-900 dark:text-amber-400">{formatINR(liveCalc.lineTotal)}</div></div>
            </div>
          </div>
          <FormField label="Quote Reference" required error={formErrors.quote}>
            <Input value={form.quote} onChange={(e) => setForm((f) => ({ ...f, quote: e.target.value }))} />
          </FormField>
          <FormField label="Status" required>
            <Select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as BidStatus }))}>
              {(Object.keys(BID_STATUS_META) as BidStatus[])
                .filter((st) => st !== 'archived')
                .map((st) => (
                  <option key={st} value={st}>{BID_STATUS_META[st].label}</option>
                ))}
            </Select>
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Assumptions & Notes">
              <Textarea rows={2} value={form.assumptions} onChange={(e) => setForm((f) => ({ ...f, assumptions: e.target.value }))} />
            </FormField>
          </div>
        </form>
      </Modal>
    </div>
  );
}
