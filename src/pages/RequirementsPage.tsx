import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Sparkles,
  CheckCircle2,
  XCircle,
  Download,
  Edit3,
  Archive,
  RotateCcw,
  Eye,
  Info,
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
import { REQUIREMENT_STATUS_META, REQUIREMENT_TYPE_LABELS } from '@/lib/constants';
import { runSimulatedRequirementAnalysis } from '@/lib/analyzerEngine';
import { requirementFormSchema } from '@/lib/validation';
import { exportRowsToCSV } from '@/lib/exports';
import { formatDisplayDate, nextReferenceId } from '@/lib/utils';
import type { RequirementRecord, RequirementStatus, RequirementType } from '@/types/models';

export function RequirementsPage() {
  const state = useTenderStore();
  const { requirements, tenders, staff, settings, can, pushToast } = state;

  const [query, setQuery] = useState('');
  const [tenderFilter, setTenderFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [showArchived, setShowArchived] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<RequirementRecord | null>(null);
  const [detailTarget, setDetailTarget] = useState<RequirementRecord | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [previewExplanation, setPreviewExplanation] = useState('');
  const [previewConfidence, setPreviewConfidence] = useState<number | null>(null);

  const [form, setForm] = useState({
    referenceId: '',
    tenderId: '',
    pastedText: '',
    requirementType: 'eligibility' as RequirementType,
    ruleSuggestedClause: '',
    evidenceNeeded: '',
    reviewerId: '',
    status: 'pending_review' as RequirementStatus,
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return requirements.filter((r) => {
      if (!showArchived && r.isArchived) return false;
      if (showArchived && !r.isArchived) return false;
      if (tenderFilter !== 'all' && r.tenderId !== tenderFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (typeFilter !== 'all' && r.requirementType !== typeFilter) return false;
      if (q) {
        return (
          r.referenceId.toLowerCase().includes(q) ||
          r.pastedText.toLowerCase().includes(q) ||
          r.ruleSuggestedClause.toLowerCase().includes(q) ||
          r.evidenceNeeded.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [requirements, showArchived, tenderFilter, statusFilter, typeFilter, query]);

  const openCreate = () => {
    setEditing(null);
    setFormErrors({});
    setPreviewExplanation('');
    setPreviewConfidence(null);
    setForm({
      referenceId: nextReferenceId(
        settings.referenceFormats.requirementPrefix,
        requirements.map((r) => r.referenceId)
      ),
      tenderId: tenders.find((t) => !t.isArchived)?.id || '',
      pastedText: '',
      requirementType: 'eligibility',
      ruleSuggestedClause: '',
      evidenceNeeded: '',
      reviewerId: staff.find((s) => s.role === 'reviewer')?.id || staff[0]?.id || '',
      status: 'pending_review',
    });
    setFormOpen(true);
  };

  const openEdit = (r: RequirementRecord) => {
    setEditing(r);
    setFormErrors({});
    setPreviewExplanation(r.simulationExplanation);
    setPreviewConfidence(r.simulationConfidence);
    setForm({
      referenceId: r.referenceId,
      tenderId: r.tenderId,
      pastedText: r.pastedText,
      requirementType: r.requirementType,
      ruleSuggestedClause: r.ruleSuggestedClause,
      evidenceNeeded: r.evidenceNeeded,
      reviewerId: r.reviewerId,
      status: r.status,
    });
    setFormOpen(true);
  };

  const runLocalRuleMatch = () => {
    const res = runSimulatedRequirementAnalysis(form.pastedText, settings.analyzerRules);
    setForm((f) => ({
      ...f,
      requirementType: res.requirementType,
      ruleSuggestedClause: res.ruleSuggestedClause,
      evidenceNeeded: res.evidenceNeeded,
    }));
    setPreviewExplanation(res.simulationExplanation);
    setPreviewConfidence(res.simulationConfidence);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = requirementFormSchema.safeParse(form);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) errs[String(issue.path[0])] = issue.message;
      setFormErrors(errs);
      return;
    }
    if (editing) {
      state.updateRequirement(editing.id, parsed.data);
      pushToast({ title: 'Requirement updated', message: parsed.data.referenceId, variant: 'success' });
    } else {
      state.createRequirement(parsed.data);
      pushToast({
        title: 'Requirement analyzed (Simulated / local demo)',
        message: `${parsed.data.referenceId} queued for human approval.`,
        variant: 'success',
      });
    }
    setFormOpen(false);
  };

  const handleExport = () => {
    const rows = filtered.map((r) => ({
      'Reference ID': r.referenceId,
      Tender: tenders.find((t) => t.id === r.tenderId)?.referenceId || r.tenderId,
      'Pasted Text': r.pastedText,
      Type: REQUIREMENT_TYPE_LABELS[r.requirementType],
      'Rule-Suggested Clause': r.ruleSuggestedClause,
      'Evidence Needed': r.evidenceNeeded,
      'Sim Confidence (%)': r.simulationConfidence,
      'Human Status': REQUIREMENT_STATUS_META[r.status].label,
      Reviewer: staff.find((s) => s.id === r.reviewerId)?.name || '—',
      'Simulation Note': 'Local deterministic keyword match only',
    }));
    exportRowsToCSV(rows, 'leo-tenderiq-requirements.csv');
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Requirement Analyzer"
        subtitle="Deterministic local keyword categorisation. Every suggestion requires human review and approval."
        badge={<SimulatedBadge label="Simulated / local demo — Not generative AI" />}
        actions={
          <>
            {can('requirements', 'export') && (
              <Button variant="outline" size="sm" onClick={handleExport}>
                <Download className="h-3.5 w-3.5" /> Export CSV
              </Button>
            )}
            {can('requirements', 'create') && (
              <Button variant="amber" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" /> Analyze Requirement
              </Button>
            )}
          </>
        }
      />

      {/* Transparent Disclaimer Banner */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/30 dark:text-amber-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <div>
          <strong>How this simulation works:</strong> Pasted text is scanned locally against configurable keyword rules in{' '}
          <span className="font-semibold">Settings → Analyzer Rules</span>. No text leaves your browser and no AI model is called.
          Confidence score = <code className="rounded bg-amber-100 px-1 font-mono text-[11px] dark:bg-amber-900/50">min(95, 35 base + matches×15 + rule weight)</code>.
        </div>
      </div>

      {/* Filters */}
      <Card className="p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search text, clause, evidence..."
              className="pl-8 py-1.5 text-xs"
            />
          </div>
          <Select value={tenderFilter} onChange={(e) => setTenderFilter(e.target.value)} className="w-auto py-1.5 text-xs">
            <option value="all">All Tenders</option>
            {tenders.filter((t) => !t.isArchived).map((t) => (
              <option key={t.id} value={t.id}>{t.referenceId}</option>
            ))}
          </Select>
          <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="w-auto py-1.5 text-xs">
            <option value="all">All Types</option>
            {(Object.keys(REQUIREMENT_TYPE_LABELS) as RequirementType[]).map((ty) => (
              <option key={ty} value={ty}>{REQUIREMENT_TYPE_LABELS[ty]}</option>
            ))}
          </Select>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-auto py-1.5 text-xs">
            <option value="all">All Review Statuses</option>
            {(Object.keys(REQUIREMENT_STATUS_META) as RequirementStatus[])
              .filter((st) => st !== 'archived')
              .map((st) => (
                <option key={st} value={st}>{REQUIREMENT_STATUS_META[st].label}</option>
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
              icon={<Sparkles className="h-6 w-6" />}
              title="No requirements found"
              description="Paste a tender clause to run deterministic local keyword categorisation."
              action={can('requirements', 'create') ? <Button variant="amber" size="sm" onClick={openCreate}>Analyze First Clause</Button> : undefined}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-navy-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">Ref ID</th>
                  <th className="px-3 py-2.5">Tender</th>
                  <th className="px-3 py-2.5 min-w-[220px]">Pasted Requirement Text</th>
                  <th className="px-3 py-2.5">Type & Sim Match</th>
                  <th className="px-3 py-2.5">Rule-Suggested Clause</th>
                  <th className="px-3 py-2.5">Reviewer</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((r) => {
                  const tender = tenders.find((t) => t.id === r.tenderId);
                  const reviewer = staff.find((s) => s.id === r.reviewerId);
                  const sm = REQUIREMENT_STATUS_META[r.status];
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/80 dark:hover:bg-navy-800/40">
                      <td className="px-3 py-2.5 font-mono font-semibold text-navy-900 dark:text-amber-400 whitespace-nowrap">
                        {r.referenceId}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] whitespace-nowrap">
                        {tender?.referenceId || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700 dark:text-slate-200 max-w-[280px]">
                        <p className="line-clamp-2">{r.pastedText}</p>
                        {r.matchedKeywords.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {r.matchedKeywords.slice(0, 4).map((kw) => (
                              <span key={kw} className="rounded bg-amber-100/80 px-1 py-0.5 text-[9px] font-medium text-amber-900 dark:bg-amber-900/40 dark:text-amber-300">
                                {kw}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="font-semibold">{REQUIREMENT_TYPE_LABELS[r.requirementType]}</div>
                        <div className="text-[10px] text-slate-500">
                          {r.simulationConfidence}% rule match <span className="text-amber-600">(sim)</span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-[11px] text-slate-600 dark:text-slate-300 max-w-[190px]">
                        <div className="line-clamp-2">{r.ruleSuggestedClause}</div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-[11px]">{reviewer?.name || '—'}</td>
                      <td className="px-3 py-2.5">
                        <Badge className={sm.badgeClass}>{sm.label}</Badge>
                        {r.humanApprovedBy && (
                          <div className="mt-0.5 text-[10px] text-emerald-700 dark:text-emerald-400">
                            by {r.humanApprovedBy.split(' ')[0]}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => setDetailTarget(r)}
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-800 cursor-pointer"
                            title="Inspect simulation details"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          {can('requirements', 'approve') && !r.isArchived && r.status !== 'approved' && (
                            <button
                              onClick={() => {
                                state.approveRequirement(r.id);
                                pushToast({ title: 'Requirement approved', message: `${r.referenceId} marked human-approved.`, variant: 'success' });
                              }}
                              className="rounded p-1 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950 cursor-pointer"
                              title="Human approve"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {can('requirements', 'approve') && !r.isArchived && r.status === 'pending_review' && (
                            <button
                              onClick={() => {
                                state.rejectRequirement(r.id, 'Rejected during human review.');
                                pushToast({ title: 'Requirement rejected', message: r.referenceId, variant: 'warning' });
                              }}
                              className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950 cursor-pointer"
                              title="Reject"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {can('requirements', 'edit') && !r.isArchived && (
                            <button
                              onClick={() => openEdit(r)}
                              className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-800 cursor-pointer"
                              title="Edit"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {can('requirements', 'archive') &&
                            (r.isArchived ? (
                              <button
                                onClick={() => state.restoreRequirement(r.id)}
                                className="rounded p-1 text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                                title="Restore"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            ) : (
                              <button
                                onClick={() => state.archiveRequirement(r.id)}
                                className="rounded p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                                title="Archive"
                              >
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

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Requirement — ${editing.referenceId}` : 'Analyze Tender Requirement'}
        subtitle="Local keyword matching only — human reviewer must approve every requirement."
        size="lg"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="amber" size="sm" onClick={handleSave}>
              {editing ? 'Save Changes' : 'Save Requirement'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Reference ID" required error={formErrors.referenceId}>
              <Input value={form.referenceId} onChange={(e) => setForm((f) => ({ ...f, referenceId: e.target.value }))} />
            </FormField>
            <FormField label="Linked Tender" required error={formErrors.tenderId}>
              <Select value={form.tenderId} onChange={(e) => setForm((f) => ({ ...f, tenderId: e.target.value }))}>
                <option value="">Select tender...</option>
                {tenders.filter((t) => !t.isArchived).map((t) => (
                  <option key={t.id} value={t.id}>{t.referenceId} — {t.title.slice(0, 42)}</option>
                ))}
              </Select>
            </FormField>
          </div>
          <FormField label="Pasted Requirement Text" required error={formErrors.pastedText}>
            <Textarea
              rows={4}
              value={form.pastedText}
              onChange={(e) => setForm((f) => ({ ...f, pastedText: e.target.value }))}
              placeholder="Paste clause e.g. 'Bidder must have minimum turnover of INR 5 Crore and valid ISO 27001 certification...'"
            />
          </FormField>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 dark:border-amber-800/60 dark:bg-amber-950/30">
            <div className="text-[11px] text-amber-900 dark:text-amber-200">
              <SimulatedBadge label="Local keyword engine" />
              <span className="ml-2">Click to auto-fill type, clause & evidence suggestions.</span>
            </div>
            <Button type="button" variant="primary" size="xs" onClick={runLocalRuleMatch}>
              <Sparkles className="h-3 w-3" /> Run Rule Match
            </Button>
          </div>
          {previewExplanation && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-700 dark:border-slate-700 dark:bg-navy-950 dark:text-slate-300">
              {previewConfidence !== null && (
                <div className="mb-1 font-semibold text-navy-900 dark:text-amber-400">
                  Simulated Confidence: {previewConfidence}%
                </div>
              )}
              {previewExplanation}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Requirement Type" required error={formErrors.requirementType}>
              <Select value={form.requirementType} onChange={(e) => setForm((f) => ({ ...f, requirementType: e.target.value as RequirementType }))}>
                {(Object.keys(REQUIREMENT_TYPE_LABELS) as RequirementType[]).map((ty) => (
                  <option key={ty} value={ty}>{REQUIREMENT_TYPE_LABELS[ty]}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Assigned Reviewer" required error={formErrors.reviewerId}>
              <Select value={form.reviewerId} onChange={(e) => setForm((f) => ({ ...f, reviewerId: e.target.value }))}>
                {staff.map((st) => (
                  <option key={st.id} value={st.id}>{st.name}</option>
                ))}
              </Select>
            </FormField>
          </div>
          <FormField label="Rule-Suggested Clause" required error={formErrors.ruleSuggestedClause}>
            <Input value={form.ruleSuggestedClause} onChange={(e) => setForm((f) => ({ ...f, ruleSuggestedClause: e.target.value }))} />
          </FormField>
          <FormField label="Evidence Needed" required error={formErrors.evidenceNeeded}>
            <Input value={form.evidenceNeeded} onChange={(e) => setForm((f) => ({ ...f, evidenceNeeded: e.target.value }))} />
          </FormField>
        </form>
      </Modal>

      {/* Detail Modal */}
      <Modal
        open={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title={`Requirement Detail — ${detailTarget?.referenceId || ''}`}
        size="md"
        footer={<Button variant="outline" size="sm" onClick={() => setDetailTarget(null)}>Close</Button>}
      >
        {detailTarget && (
          <div className="space-y-3 text-xs">
            <SimulatedBadge label="Simulated / local demo analysis" />
            <div>
              <div className="text-slate-500 font-semibold">Requirement Text</div>
              <p className="mt-0.5 text-slate-900 dark:text-white">{detailTarget.pastedText}</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-navy-950">
              <div className="font-semibold text-navy-900 dark:text-amber-400">
                Explanation ({detailTarget.simulationConfidence}% rule match)
              </div>
              <p className="mt-1 text-slate-600 dark:text-slate-300">{detailTarget.simulationExplanation}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><span className="text-slate-500">Suggested Clause:</span><div className="font-medium">{detailTarget.ruleSuggestedClause}</div></div>
              <div><span className="text-slate-500">Evidence Needed:</span><div className="font-medium">{detailTarget.evidenceNeeded}</div></div>
              <div><span className="text-slate-500">Human Status:</span><div>{REQUIREMENT_STATUS_META[detailTarget.status].label}</div></div>
              <div><span className="text-slate-500">Approved At:</span><div>{formatDisplayDate(detailTarget.humanApprovedAt, settings.dateFormat)}</div></div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
