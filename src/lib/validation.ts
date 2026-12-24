import { z } from 'zod';

export const tenderFormSchema = z
  .object({
    referenceId: z.string().trim().min(3, 'Reference ID is required'),
    reference: z.string().trim().min(2, 'Tender notice reference is required'),
    authorityAlias: z.string().trim().min(2, 'Authority alias is required'),
    title: z.string().trim().min(4, 'Tender title must be at least 4 characters'),
    category: z.string().trim().min(2, 'Category is required'),
    estimatedValue: z.coerce
      .number({ invalid_type_error: 'Estimated value must be a number' })
      .min(0, 'Estimated value cannot be negative'),
    openingDate: z.string().trim().min(1, 'Opening date is required'),
    closingDate: z.string().trim().min(1, 'Closing date is required'),
    status: z.enum([
      'draft',
      'open',
      'under_analysis',
      'in_preparation',
      'under_review',
      'ready_to_submit',
      'submitted_demo',
      'awarded_demo',
      'closed',
      'no_bid',
      'archived',
    ]),
    priority: z.enum(['critical', 'high', 'medium', 'low']),
    localDocumentNote: z.string().trim().default(''),
    branchId: z.string().trim().min(1, 'Branch is required'),
    ownerId: z.string().trim().min(1, 'Owner is required'),
    emdAmount: z.coerce.number().min(0, 'EMD cannot be negative').optional(),
    submissionMode: z.string().trim().optional(),
  })
  .refine(
    (data) => !data.openingDate || !data.closingDate || data.closingDate >= data.openingDate,
    {
      message: 'Closing date must be on or after opening date',
      path: ['closingDate'],
    }
  );

export const requirementFormSchema = z.object({
  referenceId: z.string().trim().min(3, 'Reference ID is required'),
  tenderId: z.string().trim().min(1, 'Select a linked tender'),
  pastedText: z.string().trim().min(8, 'Paste or enter at least 8 characters of requirement text'),
  requirementType: z.enum([
    'eligibility',
    'technical',
    'financial',
    'compliance',
    'experience',
    'delivery',
    'commercial',
    'legal',
  ]),
  ruleSuggestedClause: z.string().trim().min(2, 'Clause reference is required'),
  evidenceNeeded: z.string().trim().min(2, 'Specify evidence needed'),
  reviewerId: z.string().trim().min(1, 'Assign a reviewer'),
  status: z.enum(['pending_review', 'approved', 'needs_clarification', 'rejected', 'archived']),
});

export const eligibilityFormSchema = z.object({
  referenceId: z.string().trim().min(3, 'Reference ID is required'),
  tenderId: z.string().trim().min(1, 'Select a linked tender'),
  requirementId: z.string().trim().min(1, 'Select a linked requirement'),
  answer: z.enum(['yes', 'no', 'unknown']),
  evidenceReference: z.string().trim().default(''),
  linkedDocumentId: z.string().trim().optional(),
  expiry: z.string().trim().default(''),
  responsibleStaffId: z.string().trim().min(1, 'Assign responsible staff'),
  note: z.string().trim().default(''),
  status: z.enum(['pending', 'evidenced', 'flagged_gap', 'verified_demo', 'archived']),
});

export const documentFormSchema = z.object({
  referenceId: z.string().trim().min(3, 'Reference ID is required'),
  documentName: z.string().trim().min(3, 'Document name is required'),
  category: z.enum([
    'incorporation',
    'financial_audit',
    'tax_gst',
    'experience_cert',
    'iso_quality',
    'technical_spec',
    'emd_guarantee',
    'affidavit_decl',
    'other',
  ]),
  fileName: z.string().trim().min(1, 'File name or metadata is required'),
  fileType: z.string().trim().default('text/plain'),
  fileSizeBytes: z.coerce.number().min(0).default(0),
  localPreviewContent: z.string().optional(),
  version: z.string().trim().min(1, 'Version is required'),
  expiry: z.string().trim().default(''),
  linkedTenderId: z.string().trim().min(1, 'Select a linked tender'),
  status: z.enum(['active', 'expiring_soon', 'expired', 'draft', 'archived']),
  uploadedById: z.string().trim().min(1, 'Uploader is required'),
});

export const bidFormSchema = z.object({
  referenceId: z.string().trim().min(3, 'Reference ID is required'),
  tenderId: z.string().trim().min(1, 'Select a linked tender'),
  technicalItem: z.string().trim().min(2, 'Technical item is required'),
  commercialItem: z.string().trim().min(2, 'Commercial item is required'),
  qty: z.coerce.number().min(0, 'Quantity cannot be negative'),
  cost: z.coerce.number().min(0, 'Unit cost cannot be negative'),
  discountPercent: z.coerce.number().min(0).max(100, 'Discount must be 0–100%'),
  taxPercent: z.coerce.number().min(0).max(100, 'Tax must be 0–100%'),
  quote: z.string().trim().min(1, 'Quote reference is required'),
  assumptions: z.string().trim().default(''),
  status: z.enum(['draft', 'costed', 'priced', 'internal_review', 'approved_for_pack', 'archived']),
  ownerId: z.string().trim().min(1, 'Owner is required'),
});

export const reviewFormSchema = z.object({
  referenceId: z.string().trim().min(3, 'Reference ID is required'),
  tenderId: z.string().trim().min(1, 'Select a linked tender'),
  assignedReviewerId: z.string().trim().min(1, 'Assign a reviewer'),
  dueDate: z.string().trim().min(1, 'Due date is required'),
  approvalDecision: z.enum(['pending', 'approved', 'changes_requested', 'rejected', 'hold']),
  comment: z.string().trim().default(''),
  simulatedSubmissionRef: z.string().trim().default(''),
  status: z.enum(['scheduled', 'in_review', 'decision_logged', 'submitted_demo', 'overdue', 'archived']),
});

export const backupEnvelopeSchema = z.object({
  schemaVersion: z.number().int().min(1),
  tenders: z.array(z.any()),
  requirements: z.array(z.any()),
  eligibilityItems: z.array(z.any()),
  documents: z.array(z.any()),
  bidItems: z.array(z.any()),
  reviews: z.array(z.any()),
  branches: z.array(z.any()),
  staff: z.array(z.any()),
  activityLog: z.array(z.any()),
  settings: z.record(z.any()),
  activeRole: z.string(),
  activeUserId: z.string(),
});
