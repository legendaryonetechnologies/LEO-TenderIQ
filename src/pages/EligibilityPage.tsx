import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  CheckSquare,
  AlertTriangle,
  Download,
  Edit3,
  Archive,
  RotateCcw,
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
  Textarea,
} from '@/components/ui/Primitives';
import { Modal } from '@/components/ui/Modal';
import { useTenderStore } from '@/store/useTenderStore';
import { computeEligibilityReadiness } from '@/store/selectors';
import { ELIGIBILITY_ANSWER_META, ELIGIBILITY_STATUS_META } from '@/lib/constants';
import { eligibilityFormSchema } from '@/lib/validation';
import { exportRowsToCSV } from '@/lib/exports';
import { formatDisplayDate, nextReferenceId } from '@/lib/utils';
import type { EligibilityAnswer, EligibilityRecord, EligibilityStatus } from '@/types/models';

export function EligibilityPage() {
  const state = useTenderStore();
  const { eligibilityItems, tenders, requirements, documents, staff, settings, can, pushToast } = state;

  const [query, setQuery] = useState('');
  const [tenderFilter, setTenderFilter] = useState('all');
  const [answerFilter, setAnswerFilter] = useState('all');
  const [showArchived, setShowArchived] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EligibilityRecord | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    referenceId: '',
    tenderId: '',
    requirementId: '',
    answer: 'unknown' as EligibilityAnswer,
    evidenceReference: '',
    linkedDocumentId: '',
    expiry: '',
    responsibleStaffId: '',
    note: '',
    status: 'pending' as EligibilityStatus,
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return eligibilityItems.filter((e) => {
      if (!showArchived && e.isArchived) return false;
      if (showArchived && !e.isArchived) return false;
      if (tenderFilter !== 'all' && e.tenderId !== tenderFilter) return false;
      if (answerFilter !== 'all' && e.answer !== answerFilter) return false;
      if (q) {
        return (
          e.referenceId.toLowerCase().includes(q) ||
          e.evidenceReference.toLowerCase().includes(q) ||
          e.note.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [eligibilityItems, showArchived, tenderFilter, answerFilter, query]);

  const metrics = useMemo(() => computeEligibilityReadiness(filtered), [filtered]);

  const openCreate = () => {
    setEditing(null);
    setFormErrors({});
    const defaultTender = tenders.find((t) => !t.isArchived)?.id || '';
    const defaultReq = requirements.find((r) => !r.isArchived && r.tenderId === defaultTender)?.id || requirements.find((r) => !r.isArchived)?.id || '';
    setForm({
      referenceId: nextReferenceId(
        settings.referenceFormats.eligibilityPrefix,
        eligibilityItems.map((e) => e.referenceId)
      ),
      tenderId: defaultTender,
      requirementId: defaultReq,
      answer: 'unknown',
      evidenceReference: '',
      linkedDocumentId: '',
      expiry: '',
      responsibleStaffId: state.activeUserId || staff[0]?.id || '',
      note: '',
      status: 'pending',
    });
    setFormOpen(true);
  };

  const openEdit = (e: EligibilityRecord) => {
    setEditing(e);
    setFormErrors({});
    setForm({
      referenceId: e.referenceId,
      tenderId: e.tenderId,
      requirementId: e.requirementId,
      answer: e.answer,
      evidenceReference: e.evidenceReference,
      linkedDocumentId: e.linkedDocumentId || '',
      expiry: e.expiry,
      responsibleStaffId: e.responsibleStaffId,
      note: e.note,
      status: e.status,
    });
    setFormOpen(true);
  };

  const handleSave = (ev: React.FormEvent) => {
    ev.preventDefault();
    const parsed = eligibilityFormSchema.safeParse(form);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) errs[String(issue.path[0])] = issue.message;
      setFormErrors(errs);
      return;
    }
    if (editing) {
      state.updateEligibility(editing.id, parsed.data);
      pushToast({ title: 'Eligibility item updated', message: parsed.data.referenceId, variant: 'success' });
    } else {
      state.createEligibility(parsed.data);
      pushToast({ title: 'Eligibility item added', message: parsed.data.referenceId, variant: 'success' });
    }
    setFormOpen(false);
  };

  const handleExport = () => {
    const rows = filtered.map((e) => ({
      'Reference ID': e.referenceId,
      Tender: tenders.find((t) => t.id === e.tenderId)?.referenceId || '—',
      Requirement: requirements.find((r) => r.id === e.requirementId)?.referenceId || '—',
      'Yes/No/Unknown': e.answer.toUpperCase(),
      'Evidence Reference': e.evidenceReference,
      Expiry: e.expiry,
      'Responsible Staff': staff.find((s) => s.id === e.responsibleStaffId)?.name || '—',
      Status: ELIGIBILITY_STATUS_META[e.status].label,
      Note: e.note,
    }));
    exportRowsToCSV(rows, 'leo-tenderiq-eligibility.csv');
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Eligibility Checklist"
        subtitle="Calculates internal checklist completion — NOT legal or official eligibility. Unknowns are highlighted for action."
        actions={
          <>
            {can('eligibility', 'export') && (
              <Button variant="outline" size="sm" onClick={handleExport}>
                <Download className="h-3.5 w-3.5" /> Export CSV
              </Button>
            )}
            {can('eligibility', 'create') && (
              <Button variant="amber" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" /> Add Check Item
              </Button>
            )}
          </>
        }
      />

      {/* Completion Summary Bar */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Checklist Completion</div>
          <div className="mt-1 text-2xl font-extrabold text-navy-900 dark:text-amber-400">
            {metrics.completionPercent}%
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-navy-800">
            <div className="h-full rounded-full bg-amber-500" style={{ width: `${metrics.completionPercent}%` }} />
          </div>
          <div className="mt-1 text-[10px] text-slate-400">Internal completion only</div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Answered Yes</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-600">{metrics.answeredYes}</div>
          <div className="mt-1 text-[10px] text-slate-400">of {metrics.totalChecklist} total checks</div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Answered No (Gaps)</div>
          <div className="mt-1 text-2xl font-extrabold text-rose-600">{metrics.answeredNo}</div>
          <div className="mt-1 text-[10px] text-slate-400">Requires remediation</div>
        </Card>
        <Card className="border-amber-300 bg-amber-50/70 p-3.5 dark:border-amber-700/70 dark:bg-amber-950/30">
          <div className="flex items-center gap-1 text-[11px] font-bold text-amber-900 dark:text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5" /> Unknown / Unverified
          </div>
          <div className="mt-1 text-2xl font-extrabold text-amber-700 dark:text-amber-400">
            {metrics.answeredUnknown}
          </div>
          <div className="mt-1 text-[10px] text-amber-800/80 dark:text-amber-300/80">Highlighted for follow-up</div>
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
              placeholder="Search ref, evidence, note..."
              className="pl-8 py-1.5 text-xs"
            />
          </div>
          <Select value={tenderFilter} onChange={(e) => setTenderFilter(e.target.value)} className="w-auto py-1.5 text-xs">
            <option value="all">All Tenders</option>
            {tenders.filter((t) => !t.isArchived).map((t) => (
              <option key={t.id} value={t.id}>{t.referenceId}</option>
            ))}
          </Select>
          <Select value={answerFilter} onChange={(e) => setAnswerFilter(e.target.value)} className="w-auto py-1.5 text-xs">
            <option value="all">All Answers</option>
            <option value="yes">Yes</option>
            <option value="no">No</option>
            <option value="unknown">Unknown (Action Needed)</option>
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
              icon={<CheckSquare className="h-6 w-6" />}
              title="No eligibility items found"
              description="Link requirements to evidence records and track yes / no / unknown completion."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-navy-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">Ref ID</th>
                  <th className="px-3 py-2.5">Requirement / Tender</th>
                  <th className="px-3 py-2.5">Yes / No / Unknown</th>
                  <th className="px-3 py-2.5">Evidence Reference</th>
                  <th className="px-3 py-2.5">Expiry</th>
                  <th className="px-3 py-2.5">Responsible Staff</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((e) => {
                  const req = requirements.find((r) => r.id === e.requirementId);
                  const tender = tenders.find((t) => t.id === e.tenderId);
                  const owner = staff.find((s) => s.id === e.responsibleStaffId);
                  const am = ELIGIBILITY_ANSWER_META[e.answer];
                  const sm = ELIGIBILITY_STATUS_META[e.status];
                  return (
                    <tr
                      key={e.id}
                      className={
                        e.answer === 'unknown'
                          ? 'bg-amber-50/45 hover:bg-amber-50 dark:bg-amber-950/15 dark:hover:bg-amber-950/25'
                          : 'hover:bg-slate-50/80 dark:hover:bg-navy-800/40'
                      }
                    >
                      <td className="px-3 py-2.5 font-mono font-semibold text-navy-900 dark:text-amber-400 whitespace-nowrap">
                        {e.referenceId}
                      </td>
                      <td className="px-3 py-2.5 max-w-[230px]">
                        <div className="font-mono text-[11px] font-medium text-slate-700 dark:text-slate-200">
                          {req?.referenceId || '—'} • {tender?.referenceId || '—'}
                        </div>
                        <div className="truncate text-[11px] text-slate-500">{req?.pastedText || e.note}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        {can('eligibility', 'edit') && !e.isArchived ? (
                          <Select
                            value={e.answer}
                            onChange={(ev) => {
                              const nextAns = ev.target.value as EligibilityAnswer;
                              state.updateEligibility(e.id, {
                                answer: nextAns,
                                status: nextAns === 'no' ? 'flagged_gap' : nextAns === 'yes' ? 'evidenced' : 'pending',
                              });
                              pushToast({ title: 'Answer updated', message: `${e.referenceId} → ${nextAns.toUpperCase()}`, variant: 'info' });
                            }}
                            className="w-auto py-1 text-[11px] font-semibold"
                            aria-label={`Set eligibility answer for ${e.referenceId}`}
                          >
                            <option value="yes">Yes</option>
                            <option value="no">No</option>
                            <option value="unknown">Unknown</option>
                          </Select>
                        ) : (
                          <Badge className={am.badgeClass}>{am.label}</Badge>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-[11px] max-w-[200px] truncate">
                        {e.evidenceReference || <span className="italic text-amber-700 dark:text-amber-400">Missing evidence</span>}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-[11px]">
                        {formatDisplayDate(e.expiry, settings.dateFormat)}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-[11px]">{owner?.name || '—'}</td>
                      <td className="px-3 py-2.5">
                        <Badge className={sm.badgeClass}>{sm.label}</Badge>
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {can('eligibility', 'edit') && !e.isArchived && (
                            <button onClick={() => openEdit(e)} className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-800 cursor-pointer" title="Edit">
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {can('eligibility', 'archive') &&
                            (e.isArchived ? (
                              <button onClick={() => state.restoreEligibility(e.id)} className="rounded p-1 text-emerald-600 cursor-pointer" title="Restore">
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            ) : (
                              <button onClick={() => state.archiveEligibility(e.id)} className="rounded p-1 text-slate-400 hover:text-rose-600 cursor-pointer" title="Archive">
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
        title={editing ? `Edit Check — ${editing.referenceId}` : 'Add Eligibility Check'}
        size="lg"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="amber" size="sm" onClick={handleSave}>Save Check</Button>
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
          <FormField label="Linked Requirement" required error={formErrors.requirementId}>
            <Select value={form.requirementId} onChange={(e) => setForm((f) => ({ ...f, requirementId: e.target.value }))}>
              <option value="">Select requirement...</option>
              {requirements
                .filter((r) => !r.isArchived && (!form.tenderId || r.tenderId === form.tenderId))
                .map((r) => (
                  <option key={r.id} value={r.id}>{r.referenceId} — {r.pastedText.slice(0, 42)}</option>
                ))}
            </Select>
          </FormField>
          <FormField label="Answer (Yes / No / Unknown)" required>
            <Select value={form.answer} onChange={(e) => setForm((f) => ({ ...f, answer: e.target.value as EligibilityAnswer }))}>
              <option value="yes">Yes</option>
              <option value="no">No</option>
              <option value="unknown">Unknown</option>
            </Select>
          </FormField>
          <FormField label="Link Vault Document (Optional)">
            <Select
              value={form.linkedDocumentId}
              onChange={(e) => {
                const docId = e.target.value;
                const doc = documents.find((d) => d.id === docId);
                setForm((f) => ({
                  ...f,
                  linkedDocumentId: docId,
                  evidenceReference: doc ? `${doc.referenceId} — ${doc.documentName}` : f.evidenceReference,
                  expiry: doc?.expiry || f.expiry,
                }));
              }}
            >
              <option value="">None</option>
              {documents.filter((d) => !d.isArchived).map((d) => (
                <option key={d.id} value={d.id}>{d.referenceId} — {d.documentName}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Evidence Reference Text">
            <Input value={form.evidenceReference} onChange={(e) => setForm((f) => ({ ...f, evidenceReference: e.target.value }))} placeholder="DOC ref or external note" />
          </FormField>
          <FormField label="Expiry Date">
            <Input type="date" value={form.expiry} onChange={(e) => setForm((f) => ({ ...f, expiry: e.target.value }))} />
          </FormField>
          <FormField label="Responsible Staff" required error={formErrors.responsibleStaffId}>
            <Select value={form.responsibleStaffId} onChange={(e) => setForm((f) => ({ ...f, responsibleStaffId: e.target.value }))}>
              {staff.map((st) => (
                <option key={st.id} value={st.id}>{st.name}</option>
              ))}
            </Select>
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Note">
              <Textarea rows={3} value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} />
            </FormField>
          </div>
        </form>
      </Modal>
    </div>
  );
}
