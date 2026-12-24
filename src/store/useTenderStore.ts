import { create } from 'zustand';
import { createSeedState } from '@/data/seedData';
import { runSimulatedRequirementAnalysis } from '@/lib/analyzerEngine';
import { SCHEMA_VERSION, STORAGE_KEY } from '@/lib/constants';
import { generateId, nextReferenceId } from '@/lib/utils';
import { backupEnvelopeSchema } from '@/lib/validation';
import type {
  ActivityActionType,
  ActivityLogEntry,
  AnalyzerRule,
  AppSettings,
  BidItemRecord,
  Branch,
  DocumentRecord,
  EligibilityRecord,
  ModuleKey,
  PermissionAction,
  RequirementRecord,
  ReviewRecord,
  RoleKey,
  StaffMember,
  TenderIQStateData,
  TenderRecord,
  TenderStatus,
} from '@/types/models';

export interface ToastItem {
  id: string;
  title: string;
  message?: string;
  variant: 'success' | 'error' | 'warning' | 'info';
}

interface TenderStore extends TenderIQStateData {
  toasts: ToastItem[];
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Permission helper (frontend demo control only)
  can: (module: ModuleKey, action: PermissionAction) => boolean;

  // Role & branch switching
  setActiveRole: (role: RoleKey) => void;
  setActiveBranchFilter: (branchId: string) => void;
  setTheme: (theme: 'light' | 'dark') => void;

  // Tenders
  createTender: (input: Omit<TenderRecord, 'id' | 'createdAt' | 'updatedAt' | 'isArchived'>) => TenderRecord;
  updateTender: (id: string, patch: Partial<TenderRecord>) => void;
  changeTenderStatus: (id: string, nextStatus: TenderStatus, note?: string) => void;
  archiveTender: (id: string) => void;
  restoreTender: (id: string) => void;
  duplicateTender: (id: string) => TenderRecord | null;

  // Requirements
  createRequirement: (
    input: Omit<
      RequirementRecord,
      'id' | 'createdAt' | 'updatedAt' | 'isArchived' | 'matchedKeywords' | 'simulationConfidence' | 'simulationExplanation'
    > & { runSimulation?: boolean }
  ) => RequirementRecord;
  updateRequirement: (id: string, patch: Partial<RequirementRecord>) => void;
  approveRequirement: (id: string) => void;
  rejectRequirement: (id: string, reason?: string) => void;
  archiveRequirement: (id: string) => void;
  restoreRequirement: (id: string) => void;

  // Eligibility
  createEligibility: (
    input: Omit<EligibilityRecord, 'id' | 'createdAt' | 'updatedAt' | 'isArchived'>
  ) => EligibilityRecord;
  updateEligibility: (id: string, patch: Partial<EligibilityRecord>) => void;
  archiveEligibility: (id: string) => void;
  restoreEligibility: (id: string) => void;

  // Documents
  createDocument: (
    input: Omit<DocumentRecord, 'id' | 'createdAt' | 'updatedAt' | 'isArchived'>
  ) => DocumentRecord;
  updateDocument: (id: string, patch: Partial<DocumentRecord>) => void;
  archiveDocument: (id: string) => void;
  restoreDocument: (id: string) => void;

  // Bid Items
  createBidItem: (
    input: Omit<BidItemRecord, 'id' | 'createdAt' | 'updatedAt' | 'isArchived'>
  ) => BidItemRecord;
  updateBidItem: (id: string, patch: Partial<BidItemRecord>) => void;
  duplicateBidItem: (id: string) => BidItemRecord | null;
  archiveBidItem: (id: string) => void;
  restoreBidItem: (id: string) => void;

  // Reviews
  createReview: (
    input: Omit<ReviewRecord, 'id' | 'createdAt' | 'updatedAt' | 'isArchived'>
  ) => ReviewRecord;
  updateReview: (id: string, patch: Partial<ReviewRecord>) => void;
  markSimulatedSubmission: (reviewId: string, comment?: string) => string | null;
  archiveReview: (id: string) => void;
  restoreReview: (id: string) => void;

  // Settings & master data
  updateSettings: (patch: Partial<AppSettings>) => void;
  updateAnalyzerRule: (id: string, patch: Partial<AnalyzerRule>) => void;
  addAnalyzerRule: (rule: Omit<AnalyzerRule, 'id'>) => void;
  deleteAnalyzerRule: (id: string) => void;
  addBranch: (branch: Omit<Branch, 'id'>) => void;
  addStaff: (staff: Omit<StaffMember, 'id'>) => void;
  logActivity: (
    module: ModuleKey,
    action: ActivityActionType,
    summary: string,
    entityId?: string,
    entityRef?: string,
    details?: string
  ) => void;

  // Backup / restore / reset / bulk import
  importTendersBatch: (
    records: Omit<TenderRecord, 'id' | 'createdAt' | 'updatedAt' | 'isArchived'>[]
  ) => { imported: number; skippedDuplicates: number };
  restoreFromBackupJSON: (rawJson: string) => { ok: boolean; error?: string };
  resetDemoData: () => void;
}

function loadInitialState(): TenderIQStateData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as Partial<TenderIQStateData>;
    if (!parsed || parsed.schemaVersion !== SCHEMA_VERSION || !Array.isArray(parsed.tenders)) {
      return createSeedState();
    }
    const seed = createSeedState();
    return {
      ...seed,
      ...parsed,
      settings: {
        ...seed.settings,
        ...(parsed.settings || {}),
        businessProfile: {
          ...seed.settings.businessProfile,
          ...(parsed.settings?.businessProfile || {}),
        },
        referenceFormats: {
          ...seed.settings.referenceFormats,
          ...(parsed.settings?.referenceFormats || {}),
        },
        notifications: {
          ...seed.settings.notifications,
          ...(parsed.settings?.notifications || {}),
        },
      },
    };
  } catch {
    return createSeedState();
  }
}

function persistState(state: TenderStore): void {
  try {
    const data: TenderIQStateData = {
      schemaVersion: state.schemaVersion,
      tenders: state.tenders,
      requirements: state.requirements,
      eligibilityItems: state.eligibilityItems,
      documents: state.documents,
      bidItems: state.bidItems,
      reviews: state.reviews,
      branches: state.branches,
      staff: state.staff,
      activityLog: state.activityLog.slice(0, 300),
      settings: state.settings,
      activeRole: state.activeRole,
      activeUserId: state.activeUserId,
      lastSavedAt: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors in restricted sandboxes
  }
}

function makeActivity(
  state: TenderStore,
  module: ModuleKey,
  action: ActivityActionType,
  summary: string,
  entityId?: string,
  entityRef?: string,
  details?: string
): ActivityLogEntry {
  const actor = state.staff.find((s) => s.id === state.activeUserId) || state.staff[0];
  return {
    id: generateId('act'),
    timestamp: new Date().toISOString(),
    actorId: actor?.id || 'demo_user',
    actorName: actor?.name || 'Demo Admin',
    actorRole: state.activeRole,
    module,
    entityId,
    entityRef,
    action,
    summary,
    details,
  };
}

const initial = loadInitialState();

// Sync initial theme class on <html>
if (typeof document !== 'undefined') {
  document.documentElement.classList.toggle('dark', initial.settings.theme === 'dark');
}

export const useTenderStore = create<TenderStore>((set, get) => ({
  ...initial,
  toasts: [],

  pushToast: (toast) => {
    const id = generateId('toast');
    set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }));
    setTimeout(() => {
      get().dismissToast(id);
    }, 4200);
  },

  dismissToast: (id) => {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },

  can: (module, action) => {
    const rolePerms = get().settings.permissions[get().activeRole];
    return Boolean(rolePerms?.[module]?.[action]);
  },

  setActiveRole: (role) => {
    const matchingUser = get().staff.find((st) => st.role === role);
    set((s) => {
      const next: TenderStore = {
        ...s,
        activeRole: role,
        activeUserId: matchingUser ? matchingUser.id : s.activeUserId,
      };
      next.activityLog = [
        makeActivity(next, 'settings', 'settings', `Switched demo role view to ${role}.`),
        ...s.activityLog,
      ];
      persistState(next);
      return next;
    });
  },

  setActiveBranchFilter: (branchId) => {
    set((s) => {
      const next: TenderStore = {
        ...s,
        settings: { ...s.settings, activeBranchFilter: branchId },
      };
      persistState(next);
      return next;
    });
  },

  setTheme: (theme) => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', theme === 'dark');
    }
    set((s) => {
      const next: TenderStore = {
        ...s,
        settings: { ...s.settings, theme },
      };
      persistState(next);
      return next;
    });
  },

  // --- TENDERS ---
  createTender: (input) => {
    const now = new Date().toISOString();
    const record: TenderRecord = {
      ...input,
      id: generateId('tnd'),
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    };
    set((s) => {
      const entry = makeActivity(
        s,
        'tenders',
        'create',
        `Created tender ${record.referenceId} — ${record.title}.`,
        record.id,
        record.referenceId
      );
      const next = { ...s, tenders: [record, ...s.tenders], activityLog: [entry, ...s.activityLog] };
      persistState(next);
      return next;
    });
    return record;
  },

  updateTender: (id, patch) => {
    const now = new Date().toISOString();
    set((s) => {
      const existing = s.tenders.find((t) => t.id === id);
      if (!existing) return s;
      const updated: TenderRecord = { ...existing, ...patch, updatedAt: now };
      const entry = makeActivity(
        s,
        'tenders',
        'update',
        `Updated tender ${updated.referenceId} (${updated.title}).`,
        id,
        updated.referenceId
      );
      const next = {
        ...s,
        tenders: s.tenders.map((t) => (t.id === id ? updated : t)),
        activityLog: [entry, ...s.activityLog],
      };
      persistState(next);
      return next;
    });
  },

  changeTenderStatus: (id, nextStatus, note) => {
    const now = new Date().toISOString();
    set((s) => {
      const existing = s.tenders.find((t) => t.id === id);
      if (!existing) return s;
      const updated: TenderRecord = {
        ...existing,
        status: nextStatus,
        isArchived: nextStatus === 'archived' ? true : existing.isArchived,
        updatedAt: now,
      };
      const entry = makeActivity(
        s,
        'tenders',
        'status_change',
        `Status of ${updated.referenceId} changed from ${existing.status} to ${nextStatus}.`,
        id,
        updated.referenceId,
        note
      );
      const next = {
        ...s,
        tenders: s.tenders.map((t) => (t.id === id ? updated : t)),
        activityLog: [entry, ...s.activityLog],
      };
      persistState(next);
      return next;
    });
  },

  archiveTender: (id) => {
    get().changeTenderStatus(id, 'archived', 'Archived via user action (reversible).');
  },

  restoreTender: (id) => {
    const now = new Date().toISOString();
    set((s) => {
      const existing = s.tenders.find((t) => t.id === id);
      if (!existing) return s;
      const updated: TenderRecord = {
        ...existing,
        isArchived: false,
        status: existing.status === 'archived' ? 'open' : existing.status,
        updatedAt: now,
      };
      const entry = makeActivity(
        s,
        'tenders',
        'restore',
        `Restored tender ${updated.referenceId}.`,
        id,
        updated.referenceId
      );
      const next = {
        ...s,
        tenders: s.tenders.map((t) => (t.id === id ? updated : t)),
        activityLog: [entry, ...s.activityLog],
      };
      persistState(next);
      return next;
    });
  },

  duplicateTender: (id) => {
    const s = get();
    const existing = s.tenders.find((t) => t.id === id);
    if (!existing) return null;
    const newRefId = nextReferenceId(
      s.settings.referenceFormats.tenderPrefix,
      s.tenders.map((t) => t.referenceId)
    );
    return get().createTender({
      ...existing,
      referenceId: newRefId,
      reference: `${existing.reference}-COPY`,
      title: `${existing.title} (Copy)`,
      status: 'draft',
    });
  },

  // --- REQUIREMENTS ---
  createRequirement: (input) => {
    const now = new Date().toISOString();
    const s = get();
    const analysis = runSimulatedRequirementAnalysis(input.pastedText, s.settings.analyzerRules);
    const { runSimulation: _rs, ...rest } = input;
    const record: RequirementRecord = {
      ...rest,
      id: generateId('req'),
      matchedKeywords: analysis.matchedKeywords,
      simulationConfidence: analysis.simulationConfidence,
      simulationExplanation: analysis.simulationExplanation,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    };
    set((state) => {
      const entry = makeActivity(
        state,
        'requirements',
        'create',
        `Added requirement ${record.referenceId} (${analysis.simulationConfidence}% simulated rule match).`,
        record.id,
        record.referenceId
      );
      const next = {
        ...state,
        requirements: [record, ...state.requirements],
        activityLog: [entry, ...state.activityLog],
      };
      persistState(next);
      return next;
    });
    return record;
  },

  updateRequirement: (id, patch) => {
    const now = new Date().toISOString();
    set((s) => {
      const existing = s.requirements.find((r) => r.id === id);
      if (!existing) return s;
      const merged = { ...existing, ...patch, updatedAt: now };
      if (patch.pastedText && patch.pastedText !== existing.pastedText) {
        const analysis = runSimulatedRequirementAnalysis(patch.pastedText, s.settings.analyzerRules);
        merged.matchedKeywords = analysis.matchedKeywords;
        merged.simulationConfidence = analysis.simulationConfidence;
        merged.simulationExplanation = analysis.simulationExplanation;
      }
      const entry = makeActivity(
        s,
        'requirements',
        'update',
        `Updated requirement ${merged.referenceId}.`,
        id,
        merged.referenceId
      );
      const next = {
        ...s,
        requirements: s.requirements.map((r) => (r.id === id ? merged : r)),
        activityLog: [entry, ...s.activityLog],
      };
      persistState(next);
      return next;
    });
  },

  approveRequirement: (id) => {
    const now = new Date().toISOString();
    set((s) => {
      const existing = s.requirements.find((r) => r.id === id);
      if (!existing) return s;
      const actor = s.staff.find((u) => u.id === s.activeUserId) || s.staff[0];
      const updated: RequirementRecord = {
        ...existing,
        status: 'approved',
        humanApprovedBy: actor?.name || 'Demo Reviewer',
        humanApprovedAt: now,
        updatedAt: now,
      };
      const entry = makeActivity(
        s,
        'requirements',
        'approve',
        `Human-approved requirement ${updated.referenceId}.`,
        id,
        updated.referenceId
      );
      const next = {
        ...s,
        requirements: s.requirements.map((r) => (r.id === id ? updated : r)),
        activityLog: [entry, ...s.activityLog],
      };
      persistState(next);
      return next;
    });
  },

  rejectRequirement: (id, reason) => {
    const now = new Date().toISOString();
    set((s) => {
      const existing = s.requirements.find((r) => r.id === id);
      if (!existing) return s;
      const updated: RequirementRecord = { ...existing, status: 'rejected', updatedAt: now };
      const entry = makeActivity(
        s,
        'requirements',
        'reject',
        `Rejected requirement ${updated.referenceId}.`,
        id,
        updated.referenceId,
        reason
      );
      const next = {
        ...s,
        requirements: s.requirements.map((r) => (r.id === id ? updated : r)),
        activityLog: [entry, ...s.activityLog],
      };
      persistState(next);
      return next;
    });
  },

  archiveRequirement: (id) => {
    set((s) => {
      const existing = s.requirements.find((r) => r.id === id);
      if (!existing) return s;
      const updated: RequirementRecord = {
        ...existing,
        isArchived: true,
        status: 'archived',
        updatedAt: new Date().toISOString(),
      };
      const entry = makeActivity(s, 'requirements', 'archive', `Archived requirement ${updated.referenceId}.`, id, updated.referenceId);
      const next = {
        ...s,
        requirements: s.requirements.map((r) => (r.id === id ? updated : r)),
        activityLog: [entry, ...s.activityLog],
      };
      persistState(next);
      return next;
    });
  },

  restoreRequirement: (id) => {
    set((s) => {
      const existing = s.requirements.find((r) => r.id === id);
      if (!existing) return s;
      const updated: RequirementRecord = {
        ...existing,
        isArchived: false,
        status: 'pending_review',
        updatedAt: new Date().toISOString(),
      };
      const entry = makeActivity(s, 'requirements', 'restore', `Restored requirement ${updated.referenceId}.`, id, updated.referenceId);
      const next = {
        ...s,
        requirements: s.requirements.map((r) => (r.id === id ? updated : r)),
        activityLog: [entry, ...s.activityLog],
      };
      persistState(next);
      return next;
    });
  },

  // --- ELIGIBILITY ---
  createEligibility: (input) => {
    const now = new Date().toISOString();
    const record: EligibilityRecord = {
      ...input,
      id: generateId('elg'),
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    };
    set((s) => {
      const entry = makeActivity(
        s,
        'eligibility',
        'create',
        `Added eligibility check ${record.referenceId} (${record.answer.toUpperCase()}).`,
        record.id,
        record.referenceId
      );
      const next = {
        ...s,
        eligibilityItems: [record, ...s.eligibilityItems],
        activityLog: [entry, ...s.activityLog],
      };
      persistState(next);
      return next;
    });
    return record;
  },

  updateEligibility: (id, patch) => {
    const now = new Date().toISOString();
    set((s) => {
      const existing = s.eligibilityItems.find((e) => e.id === id);
      if (!existing) return s;
      const updated: EligibilityRecord = { ...existing, ...patch, updatedAt: now };
      const entry = makeActivity(
        s,
        'eligibility',
        'update',
        `Updated eligibility check ${updated.referenceId} (${updated.answer.toUpperCase()}).`,
        id,
        updated.referenceId
      );
      const next = {
        ...s,
        eligibilityItems: s.eligibilityItems.map((e) => (e.id === id ? updated : e)),
        activityLog: [entry, ...s.activityLog],
      };
      persistState(next);
      return next;
    });
  },

  archiveEligibility: (id) => {
    set((s) => {
      const existing = s.eligibilityItems.find((e) => e.id === id);
      if (!existing) return s;
      const updated: EligibilityRecord = { ...existing, isArchived: true, status: 'archived', updatedAt: new Date().toISOString() };
      const entry = makeActivity(s, 'eligibility', 'archive', `Archived eligibility item ${updated.referenceId}.`, id, updated.referenceId);
      const next = {
        ...s,
        eligibilityItems: s.eligibilityItems.map((e) => (e.id === id ? updated : e)),
        activityLog: [entry, ...s.activityLog],
      };
      persistState(next);
      return next;
    });
  },

  restoreEligibility: (id) => {
    set((s) => {
      const existing = s.eligibilityItems.find((e) => e.id === id);
      if (!existing) return s;
      const updated: EligibilityRecord = { ...existing, isArchived: false, status: 'pending', updatedAt: new Date().toISOString() };
      const entry = makeActivity(s, 'eligibility', 'restore', `Restored eligibility item ${updated.referenceId}.`, id, updated.referenceId);
      const next = {
        ...s,
        eligibilityItems: s.eligibilityItems.map((e) => (e.id === id ? updated : e)),
        activityLog: [entry, ...s.activityLog],
      };
      persistState(next);
      return next;
    });
  },

  // --- DOCUMENTS ---
  createDocument: (input) => {
    const now = new Date().toISOString();
    const record: DocumentRecord = {
      ...input,
      id: generateId('doc'),
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    };
    set((s) => {
      const entry = makeActivity(
        s,
        'documents',
        'create',
        `Added local demo document ${record.referenceId} — ${record.documentName}.`,
        record.id,
        record.referenceId
      );
      const next = {
        ...s,
        documents: [record, ...s.documents],
        activityLog: [entry, ...s.activityLog],
      };
      persistState(next);
      return next;
    });
    return record;
  },

  updateDocument: (id, patch) => {
    const now = new Date().toISOString();
    set((s) => {
      const existing = s.documents.find((d) => d.id === id);
      if (!existing) return s;
      const updated: DocumentRecord = { ...existing, ...patch, updatedAt: now };
      const entry = makeActivity(
        s,
        'documents',
        'update',
        `Updated document ${updated.referenceId} (${updated.version}).`,
        id,
        updated.referenceId
      );
      const next = {
        ...s,
        documents: s.documents.map((d) => (d.id === id ? updated : d)),
        activityLog: [entry, ...s.activityLog],
      };
      persistState(next);
      return next;
    });
  },

  archiveDocument: (id) => {
    set((s) => {
      const existing = s.documents.find((d) => d.id === id);
      if (!existing) return s;
      const updated: DocumentRecord = { ...existing, isArchived: true, status: 'archived', updatedAt: new Date().toISOString() };
      const entry = makeActivity(s, 'documents', 'archive', `Archived document ${updated.referenceId}.`, id, updated.referenceId);
      const next = {
        ...s,
        documents: s.documents.map((d) => (d.id === id ? updated : d)),
        activityLog: [entry, ...s.activityLog],
      };
      persistState(next);
      return next;
    });
  },

  restoreDocument: (id) => {
    set((s) => {
      const existing = s.documents.find((d) => d.id === id);
      if (!existing) return s;
      const updated: DocumentRecord = { ...existing, isArchived: false, status: 'active', updatedAt: new Date().toISOString() };
      const entry = makeActivity(s, 'documents', 'restore', `Restored document ${updated.referenceId}.`, id, updated.referenceId);
      const next = {
        ...s,
        documents: s.documents.map((d) => (d.id === id ? updated : d)),
        activityLog: [entry, ...s.activityLog],
      };
      persistState(next);
      return next;
    });
  },

  // --- BID ITEMS ---
  createBidItem: (input) => {
    const now = new Date().toISOString();
    const record: BidItemRecord = {
      ...input,
      id: generateId('bid'),
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    };
    set((s) => {
      const entry = makeActivity(
        s,
        'bids',
        'create',
        `Added bid line ${record.referenceId} — ${record.technicalItem}.`,
        record.id,
        record.referenceId
      );
      const next = {
        ...s,
        bidItems: [record, ...s.bidItems],
        activityLog: [entry, ...s.activityLog],
      };
      persistState(next);
      return next;
    });
    return record;
  },

  updateBidItem: (id, patch) => {
    const now = new Date().toISOString();
    set((s) => {
      const existing = s.bidItems.find((b) => b.id === id);
      if (!existing) return s;
      const updated: BidItemRecord = { ...existing, ...patch, updatedAt: now };
      const entry = makeActivity(
        s,
        'bids',
        'update',
        `Updated bid line ${updated.referenceId}.`,
        id,
        updated.referenceId
      );
      const next = {
        ...s,
        bidItems: s.bidItems.map((b) => (b.id === id ? updated : b)),
        activityLog: [entry, ...s.activityLog],
      };
      persistState(next);
      return next;
    });
  },

  duplicateBidItem: (id) => {
    const s = get();
    const existing = s.bidItems.find((b) => b.id === id);
    if (!existing) return null;
    const newRef = nextReferenceId(
      s.settings.referenceFormats.bidPrefix,
      s.bidItems.map((b) => b.referenceId)
    );
    return get().createBidItem({
      ...existing,
      referenceId: newRef,
      technicalItem: `${existing.technicalItem} (Copy)`,
      status: 'draft',
    });
  },

  archiveBidItem: (id) => {
    set((s) => {
      const existing = s.bidItems.find((b) => b.id === id);
      if (!existing) return s;
      const updated: BidItemRecord = { ...existing, isArchived: true, status: 'archived', updatedAt: new Date().toISOString() };
      const entry = makeActivity(s, 'bids', 'archive', `Archived bid line ${updated.referenceId}.`, id, updated.referenceId);
      const next = {
        ...s,
        bidItems: s.bidItems.map((b) => (b.id === id ? updated : b)),
        activityLog: [entry, ...s.activityLog],
      };
      persistState(next);
      return next;
    });
  },

  restoreBidItem: (id) => {
    set((s) => {
      const existing = s.bidItems.find((b) => b.id === id);
      if (!existing) return s;
      const updated: BidItemRecord = { ...existing, isArchived: false, status: 'draft', updatedAt: new Date().toISOString() };
      const entry = makeActivity(s, 'bids', 'restore', `Restored bid line ${updated.referenceId}.`, id, updated.referenceId);
      const next = {
        ...s,
        bidItems: s.bidItems.map((b) => (b.id === id ? updated : b)),
        activityLog: [entry, ...s.activityLog],
      };
      persistState(next);
      return next;
    });
  },

  // --- REVIEWS ---
  createReview: (input) => {
    const now = new Date().toISOString();
    const record: ReviewRecord = {
      ...input,
      id: generateId('rev'),
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    };
    set((s) => {
      const entry = makeActivity(
        s,
        'reviews',
        'create',
        `Scheduled review ${record.referenceId} due ${record.dueDate}.`,
        record.id,
        record.referenceId
      );
      const next = {
        ...s,
        reviews: [record, ...s.reviews],
        activityLog: [entry, ...s.activityLog],
      };
      persistState(next);
      return next;
    });
    return record;
  },

  updateReview: (id, patch) => {
    const now = new Date().toISOString();
    set((s) => {
      const existing = s.reviews.find((r) => r.id === id);
      if (!existing) return s;
      const updated: ReviewRecord = { ...existing, ...patch, updatedAt: now };
      const entry = makeActivity(
        s,
        'reviews',
        'update',
        `Updated review ${updated.referenceId} (decision: ${updated.approvalDecision}).`,
        id,
        updated.referenceId
      );
      const next = {
        ...s,
        reviews: s.reviews.map((r) => (r.id === id ? updated : r)),
        activityLog: [entry, ...s.activityLog],
      };
      persistState(next);
      return next;
    });
  },

  markSimulatedSubmission: (reviewId, comment) => {
    const s = get();
    const review = s.reviews.find((r) => r.id === reviewId);
    if (!review) return null;
    const simRef =
      review.simulatedSubmissionRef ||
      nextReferenceId(
        s.settings.referenceFormats.simulatedSubmissionPrefix,
        s.reviews.map((r) => r.simulatedSubmissionRef).filter(Boolean)
      );
    const now = new Date().toISOString();
    set((state) => {
      const updatedReview: ReviewRecord = {
        ...review,
        approvalDecision: 'approved',
        status: 'submitted_demo',
        simulatedSubmissionRef: simRef,
        submittedAt: now,
        comment: comment ? `${comment} [SIMULATED / LOCAL DEMO ONLY]` : review.comment,
        updatedAt: now,
      };
      const updatedTenders = state.tenders.map((t) =>
        t.id === review.tenderId
          ? { ...t, status: 'submitted_demo' as TenderStatus, updatedAt: now }
          : t
      );
      const entry = makeActivity(
        state,
        'reviews',
        'simulate_submit',
        `Marked review ${review.referenceId} submitted (Simulated / local demo only — ${simRef}). Linked tender updated to Submitted (Demo).`,
        review.id,
        simRef
      );
      const next = {
        ...state,
        reviews: state.reviews.map((r) => (r.id === reviewId ? updatedReview : r)),
        tenders: updatedTenders,
        activityLog: [entry, ...state.activityLog],
      };
      persistState(next);
      return next;
    });
    return simRef;
  },

  archiveReview: (id) => {
    set((s) => {
      const existing = s.reviews.find((r) => r.id === id);
      if (!existing) return s;
      const updated: ReviewRecord = { ...existing, isArchived: true, status: 'archived', updatedAt: new Date().toISOString() };
      const entry = makeActivity(s, 'reviews', 'archive', `Archived review ${updated.referenceId}.`, id, updated.referenceId);
      const next = {
        ...s,
        reviews: s.reviews.map((r) => (r.id === id ? updated : r)),
        activityLog: [entry, ...s.activityLog],
      };
      persistState(next);
      return next;
    });
  },

  restoreReview: (id) => {
    set((s) => {
      const existing = s.reviews.find((r) => r.id === id);
      if (!existing) return s;
      const updated: ReviewRecord = { ...existing, isArchived: false, status: 'scheduled', updatedAt: new Date().toISOString() };
      const entry = makeActivity(s, 'reviews', 'restore', `Restored review ${updated.referenceId}.`, id, updated.referenceId);
      const next = {
        ...s,
        reviews: s.reviews.map((r) => (r.id === id ? updated : r)),
        activityLog: [entry, ...s.activityLog],
      };
      persistState(next);
      return next;
    });
  },

  // --- SETTINGS & MASTER DATA ---
  updateSettings: (patch) => {
    set((s) => {
      const nextSettings: AppSettings = {
        ...s.settings,
        ...patch,
        businessProfile: {
          ...s.settings.businessProfile,
          ...(patch.businessProfile || {}),
        },
        referenceFormats: {
          ...s.settings.referenceFormats,
          ...(patch.referenceFormats || {}),
        },
        notifications: {
          ...s.settings.notifications,
          ...(patch.notifications || {}),
        },
      };
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', nextSettings.theme === 'dark');
      }
      const entry = makeActivity(s, 'settings', 'settings', 'Updated workspace settings.');
      const next = { ...s, settings: nextSettings, activityLog: [entry, ...s.activityLog] };
      persistState(next);
      return next;
    });
  },

  updateAnalyzerRule: (id, patch) => {
    set((s) => {
      const rules = s.settings.analyzerRules.map((r) => (r.id === id ? { ...r, ...patch } : r));
      const next = { ...s, settings: { ...s.settings, analyzerRules: rules } };
      persistState(next);
      return next;
    });
  },

  addAnalyzerRule: (rule) => {
    set((s) => {
      const rules = [...s.settings.analyzerRules, { ...rule, id: generateId('rule') }];
      const next = { ...s, settings: { ...s.settings, analyzerRules: rules } };
      persistState(next);
      return next;
    });
  },

  deleteAnalyzerRule: (id) => {
    set((s) => {
      const rules = s.settings.analyzerRules.filter((r) => r.id !== id);
      const next = { ...s, settings: { ...s.settings, analyzerRules: rules } };
      persistState(next);
      return next;
    });
  },

  addBranch: (branch) => {
    set((s) => {
      const next = { ...s, branches: [...s.branches, { ...branch, id: generateId('br') }] };
      persistState(next);
      return next;
    });
  },

  addStaff: (staff) => {
    set((s) => {
      const next = { ...s, staff: [...s.staff, { ...staff, id: generateId('st') }] };
      persistState(next);
      return next;
    });
  },

  logActivity: (module, action, summary, entityId, entityRef, details) => {
    set((s) => {
      const entry = makeActivity(s, module, action, summary, entityId, entityRef, details);
      const next = { ...s, activityLog: [entry, ...s.activityLog] };
      persistState(next);
      return next;
    });
  },

  importTendersBatch: (records) => {
    const now = new Date().toISOString();
    const existingRefs = new Set(get().tenders.map((t) => t.referenceId.toLowerCase()));
    const toInsert: TenderRecord[] = [];
    let skippedDuplicates = 0;

    for (const r of records) {
      if (existingRefs.has(r.referenceId.toLowerCase())) {
        skippedDuplicates++;
        continue;
      }
      existingRefs.add(r.referenceId.toLowerCase());
      toInsert.push({
        ...r,
        id: generateId('tnd'),
        isArchived: false,
        createdAt: now,
        updatedAt: now,
      });
    }

    if (toInsert.length > 0) {
      set((s) => {
        const entry = makeActivity(
          s,
          'tenders',
          'import',
          `Imported ${toInsert.length} tender(s) from CSV (${skippedDuplicates} duplicate(s) skipped).`
        );
        const next = {
          ...s,
          tenders: [...toInsert, ...s.tenders],
          activityLog: [entry, ...s.activityLog],
        };
        persistState(next);
        return next;
      });
    }

    return { imported: toInsert.length, skippedDuplicates };
  },

  restoreFromBackupJSON: (rawJson) => {
    try {
      const parsed = JSON.parse(rawJson);
      const check = backupEnvelopeSchema.safeParse(parsed);
      if (!check.success) {
        return { ok: false, error: 'Invalid backup schema. Ensure file was exported from LEO TenderIQ.' };
      }
      const seed = createSeedState();
      const restored: TenderIQStateData = {
        ...seed,
        schemaVersion: SCHEMA_VERSION,
        tenders: parsed.tenders,
        requirements: parsed.requirements,
        eligibilityItems: parsed.eligibilityItems,
        documents: parsed.documents,
        bidItems: parsed.bidItems,
        reviews: parsed.reviews,
        branches: parsed.branches,
        staff: parsed.staff,
        activityLog: [
          {
            id: generateId('act'),
            timestamp: new Date().toISOString(),
            actorId: seed.activeUserId,
            actorName: 'Demo Admin',
            actorRole: 'owner',
            module: 'settings',
            action: 'restore_backup',
            summary: 'Restored workspace data from validated JSON backup.',
          },
          ...parsed.activityLog,
        ],
        settings: {
          ...seed.settings,
          ...(parsed.settings || {}),
        },
        activeRole: (parsed.activeRole as RoleKey) || 'owner',
        activeUserId: parsed.activeUserId || seed.activeUserId,
        lastSavedAt: new Date().toISOString(),
      };
      set((s) => ({ ...s, ...restored }));
      persistState(get());
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', restored.settings.theme === 'dark');
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not parse JSON backup file.' };
    }
  },

  resetDemoData: () => {
    const fresh = createSeedState();
    fresh.activityLog = [
      {
        id: generateId('act'),
        timestamp: new Date().toISOString(),
        actorId: fresh.activeUserId,
        actorName: 'Demo Admin',
        actorRole: 'owner',
        module: 'settings',
        action: 'reset',
        summary: 'Reset demo workspace back to initial realistic Tamil Nadu seed data.',
      },
      ...fresh.activityLog,
    ];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', fresh.settings.theme === 'dark');
    }
    set((s) => ({ ...s, ...fresh }));
  },
}));
