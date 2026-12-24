export type RoleKey =
  | 'owner'
  | 'tender_manager'
  | 'analyst'
  | 'document_coordinator'
  | 'reviewer';

export type PermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'approve'
  | 'archive'
  | 'export';

export type ModuleKey =
  | 'dashboard'
  | 'tenders'
  | 'requirements'
  | 'eligibility'
  | 'documents'
  | 'bids'
  | 'reviews'
  | 'reports'
  | 'settings';

export type PermissionsMatrix = Record<RoleKey, Record<ModuleKey, Record<PermissionAction, boolean>>>;

export type TenderStatus =
  | 'draft'
  | 'open'
  | 'under_analysis'
  | 'in_preparation'
  | 'under_review'
  | 'ready_to_submit'
  | 'submitted_demo'
  | 'awarded_demo'
  | 'closed'
  | 'no_bid'
  | 'archived';

export type TenderPriority = 'critical' | 'high' | 'medium' | 'low';

export type RequirementType =
  | 'eligibility'
  | 'technical'
  | 'financial'
  | 'compliance'
  | 'experience'
  | 'delivery'
  | 'commercial'
  | 'legal';

export type RequirementStatus =
  | 'pending_review'
  | 'approved'
  | 'needs_clarification'
  | 'rejected'
  | 'archived';

export type EligibilityAnswer = 'yes' | 'no' | 'unknown';

export type EligibilityStatus =
  | 'pending'
  | 'evidenced'
  | 'flagged_gap'
  | 'verified_demo'
  | 'archived';

export type DocumentCategory =
  | 'incorporation'
  | 'financial_audit'
  | 'tax_gst'
  | 'experience_cert'
  | 'iso_quality'
  | 'technical_spec'
  | 'emd_guarantee'
  | 'affidavit_decl'
  | 'other';

export type DocumentStatus =
  | 'active'
  | 'expiring_soon'
  | 'expired'
  | 'draft'
  | 'archived';

export type BidStatus =
  | 'draft'
  | 'costed'
  | 'priced'
  | 'internal_review'
  | 'approved_for_pack'
  | 'archived';

export type ApprovalDecision =
  | 'pending'
  | 'approved'
  | 'changes_requested'
  | 'rejected'
  | 'hold';

export type ReviewStatus =
  | 'scheduled'
  | 'in_review'
  | 'decision_logged'
  | 'submitted_demo'
  | 'overdue'
  | 'archived';

export interface BaseEntity {
  id: string;
  referenceId: string;
  createdAt: string;
  updatedAt: string;
  isArchived: boolean;
}

export interface Branch {
  id: string;
  code: string;
  name: string;
  city: string;
  state: string;
  address: string;
  phone: string;
  email: string;
}

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: RoleKey;
  title: string;
  branchId: string;
  avatarInitials: string;
  active: boolean;
}

export interface TenderRecord extends BaseEntity {
  reference: string;
  authorityAlias: string;
  title: string;
  category: string;
  estimatedValue: number;
  openingDate: string;
  closingDate: string;
  status: TenderStatus;
  priority: TenderPriority;
  localDocumentNote: string;
  branchId: string;
  ownerId: string;
  emdAmount?: number;
  submissionMode?: string;
}

export interface RequirementRecord extends BaseEntity {
  tenderId: string;
  pastedText: string;
  requirementType: RequirementType;
  ruleSuggestedClause: string;
  evidenceNeeded: string;
  reviewerId: string;
  status: RequirementStatus;
  matchedKeywords: string[];
  simulationConfidence: number;
  simulationExplanation: string;
  humanApprovedBy?: string;
  humanApprovedAt?: string;
}

export interface EligibilityRecord extends BaseEntity {
  tenderId: string;
  requirementId: string;
  answer: EligibilityAnswer;
  evidenceReference: string;
  linkedDocumentId?: string;
  expiry: string;
  responsibleStaffId: string;
  note: string;
  status: EligibilityStatus;
}

export interface DocumentRecord extends BaseEntity {
  documentName: string;
  category: DocumentCategory;
  fileName: string;
  fileType: string;
  fileSizeBytes: number;
  localPreviewContent?: string;
  version: string;
  expiry: string;
  linkedTenderId: string;
  status: DocumentStatus;
  uploadedById: string;
}

export interface BidItemRecord extends BaseEntity {
  tenderId: string;
  technicalItem: string;
  commercialItem: string;
  qty: number;
  cost: number; // unit cost in INR
  discountPercent: number;
  taxPercent: number;
  quote: string;
  assumptions: string;
  status: BidStatus;
  ownerId: string;
}

export interface ReviewRecord extends BaseEntity {
  tenderId: string;
  assignedReviewerId: string;
  dueDate: string;
  approvalDecision: ApprovalDecision;
  comment: string;
  simulatedSubmissionRef: string;
  status: ReviewStatus;
  submittedAt?: string;
}

export type ActivityActionType =
  | 'create'
  | 'update'
  | 'status_change'
  | 'approve'
  | 'reject'
  | 'archive'
  | 'restore'
  | 'duplicate'
  | 'simulate_submit'
  | 'export'
  | 'import'
  | 'backup'
  | 'restore_backup'
  | 'reset'
  | 'settings';

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: RoleKey;
  module: ModuleKey;
  entityId?: string;
  entityRef?: string;
  action: ActivityActionType;
  summary: string;
  details?: string;
}

export interface AnalyzerRule {
  id: string;
  name: string;
  requirementType: RequirementType;
  keywords: string[];
  suggestedClause: string;
  defaultEvidence: string;
  weight: number;
  enabled: boolean;
}

export interface BusinessProfile {
  companyName: string;
  productName: string;
  tagline: string;
  website: string;
  logoUrl: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  gstinDemo: string;
  panDemo: string;
}

export interface ReferenceFormats {
  tenderPrefix: string;
  requirementPrefix: string;
  eligibilityPrefix: string;
  documentPrefix: string;
  bidPrefix: string;
  reviewPrefix: string;
  simulatedSubmissionPrefix: string;
}

export interface HolidayEntry {
  id: string;
  date: string;
  name: string;
}

export interface NotificationPrefs {
  expiryAlertDays: number;
  deadlineAlertDays: number;
  showSimulatedBadges: boolean;
  desktopToasts: boolean;
}

export interface AppSettings {
  businessProfile: BusinessProfile;
  referenceFormats: ReferenceFormats;
  tenderCategories: string[];
  defaultTaxPercent: number;
  defaultDiscountPercent: number;
  defaultCurrency: 'INR';
  dateFormat: 'DD MMM YYYY' | 'DD/MM/YYYY' | 'YYYY-MM-DD';
  theme: 'light' | 'dark';
  language: 'en-IN';
  operatingHours: string;
  holidays: HolidayEntry[];
  notifications: NotificationPrefs;
  analyzerRules: AnalyzerRule[];
  permissions: PermissionsMatrix;
  activeBranchFilter: string; // 'all' or branchId
}

export interface TenderIQStateData {
  schemaVersion: number;
  tenders: TenderRecord[];
  requirements: RequirementRecord[];
  eligibilityItems: EligibilityRecord[];
  documents: DocumentRecord[];
  bidItems: BidItemRecord[];
  reviews: ReviewRecord[];
  branches: Branch[];
  staff: StaffMember[];
  activityLog: ActivityLogEntry[];
  settings: AppSettings;
  activeRole: RoleKey;
  activeUserId: string;
  lastSavedAt: string;
}
