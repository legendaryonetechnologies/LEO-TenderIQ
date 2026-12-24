import type {
  ApprovalDecision,
  BidStatus,
  DocumentCategory,
  DocumentStatus,
  EligibilityAnswer,
  EligibilityStatus,
  PermissionAction,
  PermissionsMatrix,
  RequirementStatus,
  RequirementType,
  ReviewStatus,
  RoleKey,
  TenderPriority,
  TenderStatus,
} from '@/types/models';

export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'leo_tenderiq_state_v1';

export const OFFICIAL_LOGO_URL = 'https://www.legendaryone.in/logo.png';
export const LOCAL_LOGO_FALLBACK_URL = '/logo.png';

export const ROLE_LABELS: Record<RoleKey, string> = {
  owner: 'Owner / Director',
  tender_manager: 'Tender Manager',
  analyst: 'Tender Analyst',
  document_coordinator: 'Document Coordinator',
  reviewer: 'Compliance Reviewer',
};

export const ROLE_DESCRIPTIONS: Record<RoleKey, string> = {
  owner: 'Full demo visibility, approvals, settings, backups, and reset controls.',
  tender_manager: 'Manages tenders, bid preparation, reviews, exports, and team assignments.',
  analyst: 'Runs simulated requirement analysis, updates eligibility checks, and prepares drafts.',
  document_coordinator: 'Uploads local demo documents, tracks expiry alerts, and links evidence.',
  reviewer: 'Approves requirements, logs review decisions, and verifies readiness before demo submission.',
};

export const TENDER_STATUS_META: Record<
  TenderStatus,
  { label: string; badgeClass: string; dotClass: string; order: number }
> = {
  draft: {
    label: 'Draft',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    dotClass: 'bg-slate-400',
    order: 0,
  },
  open: {
    label: 'Open',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
    dotClass: 'bg-sky-500',
    order: 1,
  },
  under_analysis: {
    label: 'Under Analysis',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800',
    dotClass: 'bg-indigo-500',
    order: 2,
  },
  in_preparation: {
    label: 'In Preparation',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    dotClass: 'bg-amber-500',
    order: 3,
  },
  under_review: {
    label: 'Under Review',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800',
    dotClass: 'bg-purple-500',
    order: 4,
  },
  ready_to_submit: {
    label: 'Ready (Demo Pack)',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800',
    dotClass: 'bg-teal-500',
    order: 5,
  },
  submitted_demo: {
    label: 'Submitted (Demo)',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    dotClass: 'bg-emerald-500',
    order: 6,
  },
  awarded_demo: {
    label: 'Awarded (Demo)',
    badgeClass: 'bg-green-100 text-green-800 border-green-300 dark:bg-green-950/70 dark:text-green-300 dark:border-green-800',
    dotClass: 'bg-green-600',
    order: 7,
  },
  closed: {
    label: 'Closed',
    badgeClass: 'bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
    dotClass: 'bg-zinc-500',
    order: 8,
  },
  no_bid: {
    label: 'No-Bid',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
    dotClass: 'bg-rose-500',
    order: 9,
  },
  archived: {
    label: 'Archived',
    badgeClass: 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800/60 dark:text-slate-400 dark:border-slate-700',
    dotClass: 'bg-slate-400',
    order: 10,
  },
};

export const TENDER_ALLOWED_TRANSITIONS: Record<TenderStatus, TenderStatus[]> = {
  draft: ['open', 'under_analysis', 'no_bid', 'archived'],
  open: ['under_analysis', 'in_preparation', 'no_bid', 'closed', 'archived'],
  under_analysis: ['in_preparation', 'open', 'no_bid', 'closed', 'archived'],
  in_preparation: ['under_review', 'under_analysis', 'no_bid', 'archived'],
  under_review: ['ready_to_submit', 'in_preparation', 'no_bid', 'archived'],
  ready_to_submit: ['submitted_demo', 'under_review', 'no_bid', 'archived'],
  submitted_demo: ['awarded_demo', 'closed', 'archived'],
  awarded_demo: ['closed', 'archived'],
  closed: ['open', 'archived'],
  no_bid: ['open', 'draft', 'archived'],
  archived: ['draft', 'open'],
};

export const PRIORITY_META: Record<TenderPriority, { label: string; badgeClass: string }> = {
  critical: {
    label: 'Critical',
    badgeClass: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800',
  },
  high: {
    label: 'High',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  },
  medium: {
    label: 'Medium',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
  },
  low: {
    label: 'Low',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
};

export const REQUIREMENT_TYPE_LABELS: Record<RequirementType, string> = {
  eligibility: 'Eligibility',
  technical: 'Technical',
  financial: 'Financial',
  compliance: 'Compliance',
  experience: 'Past Experience',
  delivery: 'Delivery / SLA',
  commercial: 'Commercial',
  legal: 'Legal / Affidavit',
};

export const REQUIREMENT_STATUS_META: Record<RequirementStatus, { label: string; badgeClass: string }> = {
  pending_review: {
    label: 'Pending Human Review',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  },
  approved: {
    label: 'Human Approved',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  },
  needs_clarification: {
    label: 'Needs Clarification',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800',
  },
  rejected: {
    label: 'Rejected',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  },
  archived: {
    label: 'Archived',
    badgeClass: 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
  },
};

export const ELIGIBILITY_ANSWER_META: Record<EligibilityAnswer, { label: string; badgeClass: string }> = {
  yes: {
    label: 'Yes',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  },
  no: {
    label: 'No',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  },
  unknown: {
    label: 'Unknown',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/80 dark:text-amber-200 dark:border-amber-700',
  },
};

export const ELIGIBILITY_STATUS_META: Record<EligibilityStatus, { label: string; badgeClass: string }> = {
  pending: {
    label: 'Pending',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
  evidenced: {
    label: 'Evidenced',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
  },
  flagged_gap: {
    label: 'Flagged Gap',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  },
  verified_demo: {
    label: 'Verified (Demo)',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  },
  archived: {
    label: 'Archived',
    badgeClass: 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
  },
};

export const DOCUMENT_CATEGORY_LABELS: Record<DocumentCategory, string> = {
  incorporation: 'Incorporation / Reg.',
  financial_audit: 'Audited Financials',
  tax_gst: 'GST / PAN / Tax',
  experience_cert: 'Experience Cert.',
  iso_quality: 'ISO / Quality Cert.',
  technical_spec: 'Technical Spec.',
  emd_guarantee: 'EMD / Bank Guarantee',
  affidavit_decl: 'Affidavit / Declaration',
  other: 'Other Supporting Doc',
};

export const DOCUMENT_STATUS_META: Record<DocumentStatus, { label: string; badgeClass: string }> = {
  active: {
    label: 'Active',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  },
  expiring_soon: {
    label: 'Expiring Soon',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  },
  expired: {
    label: 'Expired',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  },
  draft: {
    label: 'Draft',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
  archived: {
    label: 'Archived',
    badgeClass: 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
  },
};

export const BID_STATUS_META: Record<BidStatus, { label: string; badgeClass: string }> = {
  draft: {
    label: 'Draft',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
  costed: {
    label: 'Costed',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
  },
  priced: {
    label: 'Priced',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800',
  },
  internal_review: {
    label: 'Internal Review',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  },
  approved_for_pack: {
    label: 'Approved for Pack',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  },
  archived: {
    label: 'Archived',
    badgeClass: 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
  },
};

export const APPROVAL_DECISION_META: Record<ApprovalDecision, { label: string; badgeClass: string }> = {
  pending: {
    label: 'Pending Decision',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
  approved: {
    label: 'Approved',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  },
  changes_requested: {
    label: 'Changes Requested',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  },
  rejected: {
    label: 'Rejected',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  },
  hold: {
    label: 'On Hold',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800',
  },
};

export const REVIEW_STATUS_META: Record<ReviewStatus, { label: string; badgeClass: string }> = {
  scheduled: {
    label: 'Scheduled',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
  },
  in_review: {
    label: 'In Review',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800',
  },
  decision_logged: {
    label: 'Decision Logged',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800',
  },
  submitted_demo: {
    label: 'Submitted (Demo Only)',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  },
  overdue: {
    label: 'Overdue',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  },
  archived: {
    label: 'Archived',
    badgeClass: 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
  },
};

function makeModulePerm(
  view: boolean,
  create: boolean,
  edit: boolean,
  approve: boolean,
  archive: boolean,
  exp: boolean
): Record<PermissionAction, boolean> {
  return { view, create, edit, approve, archive, export: exp };
}

export const DEFAULT_PERMISSIONS: PermissionsMatrix = {
  owner: {
    dashboard: makeModulePerm(true, true, true, true, true, true),
    tenders: makeModulePerm(true, true, true, true, true, true),
    requirements: makeModulePerm(true, true, true, true, true, true),
    eligibility: makeModulePerm(true, true, true, true, true, true),
    documents: makeModulePerm(true, true, true, true, true, true),
    bids: makeModulePerm(true, true, true, true, true, true),
    reviews: makeModulePerm(true, true, true, true, true, true),
    reports: makeModulePerm(true, false, false, false, false, true),
    settings: makeModulePerm(true, true, true, true, true, true),
  },
  tender_manager: {
    dashboard: makeModulePerm(true, true, true, true, false, true),
    tenders: makeModulePerm(true, true, true, true, true, true),
    requirements: makeModulePerm(true, true, true, true, true, true),
    eligibility: makeModulePerm(true, true, true, true, true, true),
    documents: makeModulePerm(true, true, true, false, true, true),
    bids: makeModulePerm(true, true, true, true, true, true),
    reviews: makeModulePerm(true, true, true, true, false, true),
    reports: makeModulePerm(true, false, false, false, false, true),
    settings: makeModulePerm(true, false, true, false, false, true),
  },
  analyst: {
    dashboard: makeModulePerm(true, false, false, false, false, true),
    tenders: makeModulePerm(true, true, true, false, false, true),
    requirements: makeModulePerm(true, true, true, false, false, true),
    eligibility: makeModulePerm(true, true, true, false, false, true),
    documents: makeModulePerm(true, false, false, false, false, false),
    bids: makeModulePerm(true, true, true, false, false, true),
    reviews: makeModulePerm(true, false, false, false, false, false),
    reports: makeModulePerm(true, false, false, false, false, true),
    settings: makeModulePerm(true, false, false, false, false, false),
  },
  document_coordinator: {
    dashboard: makeModulePerm(true, false, false, false, false, false),
    tenders: makeModulePerm(true, false, false, false, false, true),
    requirements: makeModulePerm(true, false, false, false, false, false),
    eligibility: makeModulePerm(true, false, true, false, false, true),
    documents: makeModulePerm(true, true, true, false, true, true),
    bids: makeModulePerm(true, false, false, false, false, false),
    reviews: makeModulePerm(true, false, false, false, false, false),
    reports: makeModulePerm(true, false, false, false, false, false),
    settings: makeModulePerm(true, false, false, false, false, false),
  },
  reviewer: {
    dashboard: makeModulePerm(true, false, false, false, false, true),
    tenders: makeModulePerm(true, false, false, true, false, true),
    requirements: makeModulePerm(true, false, true, true, false, true),
    eligibility: makeModulePerm(true, false, true, true, false, true),
    documents: makeModulePerm(true, false, false, false, false, true),
    bids: makeModulePerm(true, false, false, true, false, true),
    reviews: makeModulePerm(true, true, true, true, false, true),
    reports: makeModulePerm(true, false, false, false, false, true),
    settings: makeModulePerm(true, false, false, false, false, false),
  },
};
