import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  ClipboardCheck,
  Send,
  Edit3,
  Archive,
  RotateCcw,
  Download,
  ShieldAlert,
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
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { useTenderStore } from '@/store/useTenderStore';
import { APPROVAL_DECISION_META, REVIEW_STATUS_META } from '@/lib/constants';
import { reviewFormSchema } from '@/lib/validation';
import { exportRowsToCSV } from '@/lib/exports';
import { daysUntil, formatDisplayDate, nextReferenceId } from '@/lib/utils';
import type { ApprovalDecision, ReviewRecord, ReviewStatus } from '@/types/models';

export function ReviewsPage() {
  const state = useTenderStore();
  const { reviews, tenders, staff, settings, can, pushToast } = state;

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [decisionFilter, setDecisionFilter] = useState('all');
  const [showArchived, setShowArchived] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ReviewRecord | null>(null);
  const [submitTarget, setSubmitTarget] = useState<ReviewRecord | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    referenceId: '',
    tenderId: '',
    assignedReviewerId: '',
    dueDate: '',
    approvalDecision: 'pending' as ApprovalDecision,
    comment: '',
    simulatedSubmissionRef: '',
    status: 'scheduled' as ReviewStatus,
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reviews.filter((r) => {
      if (!showArchived && r.isArchived) return false;
      if (showArchived && !r.isArchived) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (decisionFilter !== 'all' && r.approvalDecision !== decisionFilter) return false;
      if (q) {
        return (
          r.referenceId.toLowerCase().includes(q) ||
          r.comment.toLowerCase().includes(q) ||
          r.simulatedSubmissionRef.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [reviews, showArchived, statusFilter, decisionFilter, query]);

  const openCreate = () => {
    setEditing(null);
    setFormErrors({});
    setForm({
      referenceId: nextReferenceId(
        settings.referenceFormats.reviewPrefix,
        reviews.map((r) => r.referenceId)
      ),
      tenderId: tenders.find((t) => !t.isArchived)?.id || '',
      assignedReviewerId: staff.find((s) => s.role === 'reviewer')?.id || staff[0]?.id || '',
      dueDate: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
      approvalDecision: 'pending',
      comment: '',
      simulatedSubmissionRef: '',
      status: 'scheduled',
    });
    setFormOpen(true);
  };

  const openEdit = (r: ReviewRecord) => {
    setEditing(r);
    setFormErrors({});
    setForm({
      referenceId: r.referenceId,
      tenderId: r.tenderId,
      assignedReviewerId: r.assignedReviewerId,
      dueDate: r.dueDate,
      approvalDecision: r.approvalDecision,
      comment: r.comment,
      simulatedSubmissionRef: r.simulatedSubmissionRef,
      status: r.status,
    });
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = reviewFormSchema.safeParse(form);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) errs[String(issue.path[0])] = issue.message;
      setFormErrors(errs);
      return;
    }
    if (editing) {
      state.updateReview(editing.id, parsed.data);
      pushToast({ title: 'Review updated', message: parsed.data.referenceId, variant: 'success' });
    } else {
      state.createReview(parsed.data);
      pushToast({ title: 'Review scheduled', message: parsed.data.referenceId, variant: 'success' });
    }
    setFormOpen(false);
  };

  const handleExport = () => {
    const rows = filtered.map((r) => ({
      'Reference ID': r.referenceId,
      Tender: tenders.find((t) => t.id === r.tenderId)?.referenceId || '—',
      Reviewer: staff.find((s) => s.id === r.assignedReviewerId)?.name || '—',
      'Due Date': r.dueDate,
      Decision: APPROVAL_DECISION_META[r.approvalDecision].label,
      Status: REVIEW_STATUS_META[r.status].label,
      'Simulated Submission Ref': r.simulatedSubmissionRef || '—',
      Comment: r.comment,
    }));
    exportRowsToCSV(rows, 'leo-tenderiq-reviews.csv');
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Reviews & Deadlines"
        subtitle="Internal approval workflow and deadline audit. All submission actions are strictly simulated local demos."
        badge={<SimulatedBadge label="Demo-only submissions" />}
        actions={
          <>
            {can('reviews', 'export') && (
              <Button variant="outline" size="sm" onClick={handleExport}>
                <Download className="h-3.5 w-3.5" /> Export CSV
              </Button>
            )}
            {can('reviews', 'create') && (
              <Button variant="amber" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" /> Schedule Review
              </Button>
            )}
          </>
        }
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <div>
          <strong>Simulated Submission Notice:</strong> Marking a review as submitted assigns a local reference (e.g., <code className="font-mono">DEMO-SUB-2026-XXX</code>) and updates the linked tender to <em>Submitted (Demo)</em>. No official portal or government system is contacted.
        </div>
      </div>

      <Card className="p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ref, comment, demo sub ref..."
              className="pl-8 py-1.5 text-xs"
            />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-auto py-1.5 text-xs">
            <option value="all">All Statuses</option>
            {(Object.keys(REVIEW_STATUS_META) as ReviewStatus[])
              .filter((st) => st !== 'archived')
              .map((st) => (
                <option key={st} value={st}>{REVIEW_STATUS_META[st].label}</option>
              ))}
          </Select>
          <Select value={decisionFilter} onChange={(e) => setDecisionFilter(e.target.value)} className="w-auto py-1.5 text-xs">
            <option value="all">All Decisions</option>
            {(Object.keys(APPROVAL_DECISION_META) as ApprovalDecision[]).map((d) => (
              <option key={d} value={d}>{APPROVAL_DECISION_META[d].label}</option>
            ))}
          </Select>
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer ml-1">
            <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
            Archived
          </label>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<ClipboardCheck className="h-6 w-6" />}
              title="No reviews found"
              description="Schedule a compliance or pricing review linked to an open tender."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-navy-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">Ref ID</th>
                  <th className="px-3 py-2.5">Tender</th>
                  <th className="px-3 py-2.5">Assigned Reviewer</th>
                  <th className="px-3 py-2.5">Due Date</th>
                  <th className="px-3 py-2.5">Approval Decision</th>
                  <th className="px-3 py-2.5">Simulated Sub. Ref</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((r) => {
                  const tender = tenders.find((t) => t.id === r.tenderId);
                  const reviewer = staff.find((s) => s.id === r.assignedReviewerId);
                  const du = daysUntil(r.dueDate);
                  const dm = APPROVAL_DECISION_META[r.approvalDecision];
                  const sm = REVIEW_STATUS_META[r.status];
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/80 dark:hover:bg-navy-800/40">
                      <td className="px-3 py-2.5 font-mono font-semibold text-navy-900 dark:text-amber-400 whitespace-nowrap">
                        {r.referenceId}
                      </td>
                      <td className="px-3 py-2.5 max-w-[200px]">
                        <div className="font-mono text-[11px] font-medium">{tender?.referenceId || '—'}</div>
                        <div className="truncate text-[11px] text-slate-500">{tender?.title}</div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-[11px]">{reviewer?.name || '—'}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-[11px]">
                        <div>{formatDisplayDate(r.dueDate, settings.dateFormat)}</div>
                        {du !== null && du < 0 && r.status !== 'submitted_demo' && (
                          <div className="text-[10px] font-bold text-rose-600">{Math.abs(du)}d overdue</div>
                        )}
                      </td>
                      <td className="px-3 py-2.5"><Badge className={dm.badgeClass}>{dm.label}</Badge></td>
                      <td className="px-3 py-2.5 font-mono text-[11px]">
                        {r.simulatedSubmissionRef ? (
                          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800">
                            {r.simulatedSubmissionRef}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5"><Badge className={sm.badgeClass}>{sm.label}</Badge></td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {can('reviews', 'approve') && !r.isArchived && r.status !== 'submitted_demo' && (
                            <Button variant="outline" size="xs" onClick={() => setSubmitTarget(r)}>
                              <Send className="h-3 w-3 text-amber-600" /> Demo Submit
                            </Button>
                          )}
                          {can('reviews', 'edit') && !r.isArchived && (
                            <button onClick={() => openEdit(r)} className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-800 cursor-pointer" title="Edit">
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {can('reviews', 'archive') &&
                            (r.isArchived ? (
                              <button onClick={() => state.restoreReview(r.id)} className="rounded p-1 text-emerald-600 cursor-pointer" title="Restore">
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            ) : (
                              <button onClick={() => state.archiveReview(r.id)} className="rounded p-1 text-slate-400 hover:text-rose-600 cursor-pointer" title="Archive">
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

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Review — ${editing.referenceId}` : 'Schedule Tender Review'}
        size="lg"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="amber" size="sm" onClick={handleSave}>Save Review</Button>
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
          <FormField label="Assigned Reviewer" required error={formErrors.assignedReviewerId}>
            <Select value={form.assignedReviewerId} onChange={(e) => setForm((f) => ({ ...f, assignedReviewerId: e.target.value }))}>
              {staff.map((st) => (
                <option key={st.id} value={st.id}>{st.name}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Due Date" required error={formErrors.dueDate}>
            <Input type="date" value={form.dueDate} onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))} />
          </FormField>
          <FormField label="Approval Decision">
            <Select value={form.approvalDecision} onChange={(e) => setForm((f) => ({ ...f, approvalDecision: e.target.value as ApprovalDecision }))}>
              {(Object.keys(APPROVAL_DECISION_META) as ApprovalDecision[]).map((d) => (
                <option key={d} value={d}>{APPROVAL_DECISION_META[d].label}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Status">
            <Select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as ReviewStatus }))}>
              {(Object.keys(REVIEW_STATUS_META) as ReviewStatus[])
                .filter((st) => st !== 'archived')
                .map((st) => (
                  <option key={st} value={st}>{REVIEW_STATUS_META[st].label}</option>
                ))}
            </Select>
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Simulated Submission Reference (optional)">
              <Input value={form.simulatedSubmissionRef} onChange={(e) => setForm((f) => ({ ...f, simulatedSubmissionRef: e.target.value }))} placeholder="Auto-generated on Demo Submit" />
            </FormField>
          </div>
          <div className="sm:col-span-2">
            <FormField label="Review Comment">
              <Textarea rows={3} value={form.comment} onChange={(e) => setForm((f) => ({ ...f, comment: e.target.value }))} />
            </FormField>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(submitTarget)}
        title="Confirm Simulated Submission (Demo Only)"
        message={`This will assign a fictional local submission reference to ${submitTarget?.referenceId} and update its linked tender status to "Submitted (Demo)". NO real portal or official authority receives any data.`}
        confirmLabel="Mark Submitted (Demo)"
        variant="amber"
        onCancel={() => setSubmitTarget(null)}
        onConfirm={() => {
          if (submitTarget) {
            const ref = state.markSimulatedSubmission(submitTarget.id, 'Confirmed in Reviews & Deadlines workflow.');
            pushToast({
              title: 'Simulated submission logged',
              message: `Local demo reference: ${ref}`,
              variant: 'success',
            });
          }
          setSubmitTarget(null);
        }}
      />
    </div>
  );
}
