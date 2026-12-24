import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  Printer,
  CheckCircle2,
  Sparkles,
  CheckSquare,
  FolderOpen,
  Calculator,
  ClipboardCheck,
  Send,
  AlertTriangle,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  Select,
  SimulatedBadge,
} from '@/components/ui/Primitives';
import { useTenderStore } from '@/store/useTenderStore';
import { computeBidTotals, computeEligibilityReadiness } from '@/store/selectors';
import {
  APPROVAL_DECISION_META,
  BID_STATUS_META,
  DOCUMENT_STATUS_META,
  ELIGIBILITY_ANSWER_META,
  PRIORITY_META,
  REQUIREMENT_STATUS_META,
  REVIEW_STATUS_META,
  TENDER_ALLOWED_TRANSITIONS,
  TENDER_STATUS_META,
} from '@/lib/constants';
import { downloadTenderExportPackJSON, openPrintableTenderPack } from '@/lib/exports';
import { calculateBidLine, formatDateTime, formatDisplayDate, formatINR, nextReferenceId } from '@/lib/utils';
import type { TenderStatus } from '@/types/models';

export function TenderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const state = useTenderStore();
  const { settings, staff, branches, can, pushToast } = state;

  const tender = state.tenders.find((t) => t.id === id);
  const [tab, setTab] = useState<'overview' | 'requirements' | 'eligibility' | 'documents' | 'bids' | 'reviews' | 'activity'>('overview');

  const linked = useMemo(() => {
    if (!tender) return null;
    const reqs = state.requirements.filter((r) => r.tenderId === tender.id && !r.isArchived);
    const elgs = state.eligibilityItems.filter((e) => e.tenderId === tender.id && !e.isArchived);
    const docs = state.documents.filter((d) => d.linkedTenderId === tender.id && !d.isArchived);
    const bids = state.bidItems.filter((b) => b.tenderId === tender.id && !b.isArchived);
    const revs = state.reviews.filter((r) => r.tenderId === tender.id && !r.isArchived);
    const acts = state.activityLog.filter((a) => a.entityId === tender.id || a.entityRef === tender.referenceId);
    return {
      reqs,
      elgs,
      docs,
      bids,
      revs,
      acts,
      readiness: computeEligibilityReadiness(elgs),
      bidTotals: computeBidTotals(bids),
    };
  }, [tender, state.requirements, state.eligibilityItems, state.documents, state.bidItems, state.reviews, state.activityLog]);

  if (!tender || !linked) {
    return (
      <EmptyState
        icon={<AlertTriangle className="h-6 w-6" />}
        title="Tender not found"
        description="The requested tender ID does not exist in local browser storage."
        action={
          <Button variant="primary" size="sm" onClick={() => navigate('/tenders')}>
            Back to Tender Registry
          </Button>
        }
      />
    );
  }

  const branch = branches.find((b) => b.id === tender.branchId);
  const owner = staff.find((s) => s.id === tender.ownerId);
  const sm = TENDER_STATUS_META[tender.status];
  const pm = PRIORITY_META[tender.priority];

  const handleExportPack = () => {
    downloadTenderExportPackJSON({
      profile: settings.businessProfile,
      tender,
      requirements: linked.reqs,
      eligibility: linked.elgs,
      documents: linked.docs,
      bids: linked.bids,
      reviews: linked.revs,
      dateFormat: settings.dateFormat,
    });
    state.logActivity('tenders', 'export', `Generated local JSON export pack for ${tender.referenceId}.`, tender.id, tender.referenceId);
    pushToast({ title: 'Export pack downloaded (demo)', message: `${tender.referenceId}-demo-export-pack.json`, variant: 'success' });
  };

  const handlePrintPack = () => {
    openPrintableTenderPack({
      profile: settings.businessProfile,
      tender,
      requirements: linked.reqs,
      eligibility: linked.elgs,
      documents: linked.docs,
      bids: linked.bids,
      reviews: linked.revs,
      dateFormat: settings.dateFormat,
    });
    state.logActivity('tenders', 'export', `Opened printable bid pack for ${tender.referenceId}.`, tender.id, tender.referenceId);
  };

  const handleQuickSimulateSubmit = () => {
    let rev = linked.revs[0];
    if (!rev) {
      rev = state.createReview({
        referenceId: nextReferenceId(
          settings.referenceFormats.reviewPrefix,
          state.reviews.map((r) => r.referenceId)
        ),
        tenderId: tender.id,
        assignedReviewerId: state.activeUserId,
        dueDate: tender.closingDate,
        approvalDecision: 'pending',
        comment: 'Created during end-to-end demo submission workflow.',
        simulatedSubmissionRef: '',
        status: 'in_review',
      });
    }
    const simRef = state.markSimulatedSubmission(rev.id, 'Completed via Tender Detail workspace.');
    if (simRef) {
      pushToast({
        title: 'Marked Submitted (Demo Only)',
        message: `Local reference ${simRef} assigned. No external submission was sent.`,
        variant: 'success',
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="no-print">
        <button
          onClick={() => navigate('/tenders')}
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-navy-900 dark:hover:text-amber-400 cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Tender Registry
        </button>
      </div>

      <PageHeader
        title={`${tender.referenceId} — ${tender.title}`}
        subtitle={`${tender.reference} • ${tender.authorityAlias}`}
        badge={
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge className={sm.badgeClass} dotClass={sm.dotClass}>{sm.label}</Badge>
            <Badge className={pm.badgeClass}>{pm.label}</Badge>
          </div>
        }
        actions={
          <>
            {can('tenders', 'edit') && (
              <Select
                value={tender.status}
                onChange={(e) => {
                  state.changeTenderStatus(tender.id, e.target.value as TenderStatus);
                  pushToast({ title: 'Status updated', message: `${tender.referenceId} → ${e.target.value}`, variant: 'success' });
                }}
                className="w-auto py-1.5 text-xs"
                aria-label="Transition tender status"
              >
                <option value={tender.status}>{sm.label}</option>
                {TENDER_ALLOWED_TRANSITIONS[tender.status]
                  .filter((st) => st !== 'archived')
                  .map((st) => (
                    <option key={st} value={st}>Move → {TENDER_STATUS_META[st].label}</option>
                  ))}
              </Select>
            )}
            <Button variant="outline" size="sm" onClick={handleExportPack}>
              <Download className="h-3.5 w-3.5" /> Export Pack (JSON)
            </Button>
            <Button variant="outline" size="sm" onClick={handlePrintPack}>
              <Printer className="h-3.5 w-3.5" /> Print / PDF
            </Button>
            {can('reviews', 'approve') && tender.status !== 'submitted_demo' && tender.status !== 'awarded_demo' && (
              <Button variant="amber" size="sm" onClick={handleQuickSimulateSubmit}>
                <Send className="h-3.5 w-3.5" /> Mark Submitted (Demo)
              </Button>
            )}
          </>
        }
      />

      {/* Workflow Progress Strip */}
      <Card className="p-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
            End-to-End Tender Preparation Journey
          </span>
          <SimulatedBadge label="Local demo workflow" />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: '1. Tender Entered', done: true, count: tender.referenceId },
            { label: '2. Requirements', done: linked.reqs.length > 0, count: `${linked.reqs.length} clause(s)` },
            { label: '3. Eligibility', done: linked.readiness.completionPercent > 0, count: `${linked.readiness.completionPercent}% complete` },
            { label: '4. Documents', done: linked.docs.length > 0, count: `${linked.docs.length} file(s)` },
            { label: '5. Bid Pack', done: linked.bids.length > 0, count: formatINR(linked.bidTotals.grandTotal, true) },
            { label: '6. Demo Submit', done: tender.status === 'submitted_demo' || tender.status === 'awarded_demo', count: tender.status === 'submitted_demo' ? 'Submitted (Demo)' : 'Pending' },
          ].map((step) => (
            <div
              key={step.label}
              className={`rounded-lg border p-2.5 text-xs ${
                step.done
                  ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30'
                  : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-navy-950/40'
              }`}
            >
              <div className="flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-100">
                <CheckCircle2 className={`h-3.5 w-3.5 ${step.done ? 'text-emerald-600' : 'text-slate-400'}`} />
                <span className="truncate">{step.label}</span>
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{step.count}</div>
            </div>
          ))}
        </div>
      </Card>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-800 no-print">
        {([
          { id: 'overview', label: 'Overview' },
          { id: 'requirements', label: `Requirements (${linked.reqs.length})` },
          { id: 'eligibility', label: `Eligibility (${linked.elgs.length})` },
          { id: 'documents', label: `Documents (${linked.docs.length})` },
          { id: 'bids', label: `Bid Prep (${linked.bids.length})` },
          { id: 'reviews', label: `Reviews (${linked.revs.length})` },
          { id: 'activity', label: `Activity (${linked.acts.length})` },
        ] as const).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`border-b-2 px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === t.id
                ? 'border-amber-500 text-navy-900 dark:text-amber-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card className="p-4 lg:col-span-2 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Tender Summary</h3>
            <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div><dt className="text-slate-500">Category</dt><dd className="font-semibold">{tender.category}</dd></div>
              <div><dt className="text-slate-500">Estimated Value</dt><dd className="font-mono font-semibold">{formatINR(tender.estimatedValue)}</dd></div>
              <div><dt className="text-slate-500">Opening Date</dt><dd className="font-medium">{formatDisplayDate(tender.openingDate, settings.dateFormat)}</dd></div>
              <div><dt className="text-slate-500">Closing Date</dt><dd className="font-medium">{formatDisplayDate(tender.closingDate, settings.dateFormat)}</dd></div>
              <div><dt className="text-slate-500">EMD Amount (Demo)</dt><dd className="font-mono">{formatINR(tender.emdAmount || 0)}</dd></div>
              <div><dt className="text-slate-500">Submission Mode</dt><dd>{tender.submissionMode || '—'}</dd></div>
              <div><dt className="text-slate-500">Branch</dt><dd>{branch ? `${branch.name} (${branch.city})` : '—'}</dd></div>
              <div><dt className="text-slate-500">Owner</dt><dd>{owner?.name || '—'}</dd></div>
            </dl>
            <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
              <div className="text-xs text-slate-500 mb-1">Local Document Note</div>
              <p className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                {tender.localDocumentNote || 'No internal note recorded.'}
              </p>
            </div>
          </Card>

          <Card className="p-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Readiness Snapshot</h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Checklist Completion</span>
                <span className="font-bold">{linked.readiness.completionPercent}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-navy-800">
                <div className="h-full rounded-full bg-amber-500" style={{ width: `${linked.readiness.completionPercent}%` }} />
              </div>
              <p className="text-[11px] text-slate-500">
                {linked.readiness.answeredYes} Yes • {linked.readiness.answeredNo} No •{' '}
                <strong className="text-amber-700 dark:text-amber-400">{linked.readiness.answeredUnknown} Unknown</strong>
              </p>
              <p className="text-[10px] italic text-slate-400">
                Completion reflects internal tracking only — not legal or official eligibility.
              </p>
              <div className="border-t border-slate-200 pt-2 dark:border-slate-800 flex justify-between">
                <span className="text-slate-500">Estimated Bid Total (incl. tax)</span>
                <span className="font-mono font-bold text-navy-900 dark:text-amber-400">
                  {formatINR(linked.bidTotals.grandTotal)}
                </span>
              </div>
            </div>
          </Card>
        </div>
      )}

      {tab === 'requirements' && (
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-500" />
              <h3 className="text-sm font-bold">Linked Requirements</h3>
              <SimulatedBadge />
            </div>
            <Button variant="outline" size="xs" onClick={() => navigate('/requirements')}>
              Open Requirement Analyzer
            </Button>
          </div>
          {linked.reqs.length === 0 ? (
            <p className="text-xs text-slate-500">No requirements linked yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {linked.reqs.map((r) => (
                <div key={r.id} className="py-2.5 text-xs space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-navy-900 dark:text-amber-400">{r.referenceId}</span>
                    <Badge className={REQUIREMENT_STATUS_META[r.status].badgeClass}>
                      {REQUIREMENT_STATUS_META[r.status].label}
                    </Badge>
                  </div>
                  <p className="text-slate-700 dark:text-slate-200">{r.pastedText}</p>
                  <p className="text-[11px] text-slate-500">Suggested Clause: {r.ruleSuggestedClause} • Confidence: {r.simulationConfidence}% (rule match)</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === 'eligibility' && (
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckSquare className="h-4 w-4 text-amber-500" />
              <h3 className="text-sm font-bold">Eligibility Checklist</h3>
            </div>
            <Button variant="outline" size="xs" onClick={() => navigate('/eligibility')}>
              Manage Checklist
            </Button>
          </div>
          {linked.elgs.length === 0 ? (
            <p className="text-xs text-slate-500">No eligibility checks linked yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-[11px] text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr><th className="py-2">Ref</th><th className="py-2">Answer</th><th className="py-2">Evidence</th><th className="py-2">Expiry</th><th className="py-2">Note</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {linked.elgs.map((e) => (
                    <tr key={e.id}>
                      <td className="py-2 font-mono font-semibold">{e.referenceId}</td>
                      <td className="py-2"><Badge className={ELIGIBILITY_ANSWER_META[e.answer].badgeClass}>{ELIGIBILITY_ANSWER_META[e.answer].label}</Badge></td>
                      <td className="py-2">{e.evidenceReference || '—'}</td>
                      <td className="py-2">{formatDisplayDate(e.expiry, settings.dateFormat)}</td>
                      <td className="py-2 text-slate-500">{e.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === 'documents' && (
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FolderOpen className="h-4 w-4 text-amber-500" />
              <h3 className="text-sm font-bold">Linked Documents</h3>
            </div>
            <Button variant="outline" size="xs" onClick={() => navigate('/documents')}>
              Open Document Vault
            </Button>
          </div>
          {linked.docs.length === 0 ? (
            <p className="text-xs text-slate-500">No documents linked yet.</p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {linked.docs.map((d) => (
                <div key={d.id} className="rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800">
                  <div className="flex justify-between gap-2">
                    <span className="font-mono font-semibold text-navy-900 dark:text-amber-400">{d.referenceId}</span>
                    <Badge className={DOCUMENT_STATUS_META[d.status].badgeClass}>{DOCUMENT_STATUS_META[d.status].label}</Badge>
                  </div>
                  <div className="mt-1 font-semibold text-slate-900 dark:text-white">{d.documentName}</div>
                  <div className="text-[11px] text-slate-500">{d.fileName} • {d.version} • Exp: {formatDisplayDate(d.expiry, settings.dateFormat)}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === 'bids' && (
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-amber-500" />
              <h3 className="text-sm font-bold">Bid Preparation Schedule</h3>
            </div>
            <Button variant="outline" size="xs" onClick={() => navigate('/bids')}>
              Open Bid Preparation
            </Button>
          </div>
          {linked.bids.length === 0 ? (
            <p className="text-xs text-slate-500">No bid items added yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                  <tr><th className="py-2">Ref</th><th className="py-2">Technical Item</th><th className="py-2 text-right">Qty</th><th className="py-2 text-right">Unit Cost</th><th className="py-2 text-right">Total (incl. GST)</th><th className="py-2">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {linked.bids.map((b) => {
                    const calc = calculateBidLine(b.qty, b.cost, b.discountPercent, b.taxPercent);
                    return (
                      <tr key={b.id}>
                        <td className="py-2 font-mono font-semibold">{b.referenceId}</td>
                        <td className="py-2">{b.technicalItem}</td>
                        <td className="py-2 text-right">{b.qty}</td>
                        <td className="py-2 text-right font-mono">{formatINR(b.cost)}</td>
                        <td className="py-2 text-right font-mono font-semibold">{formatINR(calc.lineTotal)}</td>
                        <td className="py-2"><Badge className={BID_STATUS_META[b.status].badgeClass}>{BID_STATUS_META[b.status].label}</Badge></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="mt-3 flex justify-end text-sm font-bold text-navy-900 dark:text-amber-400">
                Pack Total: {formatINR(linked.bidTotals.grandTotal)}
              </div>
            </div>
          )}
        </Card>
      )}

      {tab === 'reviews' && (
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-amber-500" />
              <h3 className="text-sm font-bold">Reviews & Simulated Submissions</h3>
            </div>
            <Button variant="outline" size="xs" onClick={() => navigate('/reviews')}>
              Open Reviews & Deadlines
            </Button>
          </div>
          {linked.revs.length === 0 ? (
            <p className="text-xs text-slate-500">No review tasks linked yet.</p>
          ) : (
            <div className="space-y-2">
              {linked.revs.map((r) => (
                <div key={r.id} className="rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold">{r.referenceId}</span>
                    <div className="flex gap-1.5">
                      <Badge className={APPROVAL_DECISION_META[r.approvalDecision].badgeClass}>{APPROVAL_DECISION_META[r.approvalDecision].label}</Badge>
                      <Badge className={REVIEW_STATUS_META[r.status].badgeClass}>{REVIEW_STATUS_META[r.status].label}</Badge>
                    </div>
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">{r.comment}</p>
                  <div className="mt-1 text-[11px] text-slate-500">
                    Due: {formatDisplayDate(r.dueDate, settings.dateFormat)}
                    {r.simulatedSubmissionRef && (
                      <span className="ml-2 font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                        Simulated Ref: {r.simulatedSubmissionRef}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === 'activity' && (
        <Card className="p-4 space-y-2">
          <h3 className="text-sm font-bold">Activity History</h3>
          {linked.acts.length === 0 ? (
            <p className="text-xs text-slate-500">No activity recorded for this tender yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {linked.acts.map((a) => (
                <div key={a.id} className="py-2 text-xs">
                  <div className="font-medium text-slate-900 dark:text-white">{a.summary}</div>
                  <div className="text-[11px] text-slate-500">
                    {a.actorName} • {formatDateTime(a.timestamp)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
