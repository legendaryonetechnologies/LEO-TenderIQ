import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Download,
  Upload,
  CalendarDays,
  Kanban,
  List,
  Archive,
  RotateCcw,
  Copy,
  Eye,
  Edit3,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';
import {
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  format,
  addMonths,
  subMonths,
  getDay,
} from 'date-fns';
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
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { useTenderStore } from '@/store/useTenderStore';
import {
  PRIORITY_META,
  TENDER_ALLOWED_TRANSITIONS,
  TENDER_STATUS_META,
} from '@/lib/constants';
import { tenderFormSchema } from '@/lib/validation';
import {
  exportRowsToCSV,
  exportRowsToExcel,
  parseCSVText,
} from '@/lib/exports';
import {
  cn,
  daysUntil,
  formatDisplayDate,
  formatINR,
  nextReferenceId,
} from '@/lib/utils';
import type { TenderPriority, TenderRecord, TenderStatus } from '@/types/models';

type ViewMode = 'table' | 'calendar' | 'kanban';
const PAGE_SIZE = 8;

const KANBAN_COLUMNS: TenderStatus[] = [
  'draft',
  'open',
  'under_analysis',
  'in_preparation',
  'under_review',
  'ready_to_submit',
  'submitted_demo',
];

export function TendersPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const state = useTenderStore();
  const { tenders, branches, staff, settings, can, pushToast } = state;

  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>(searchParams.get('status') || 'all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [showArchived, setShowArchived] = useState(false);
  const [sortBy, setSortBy] = useState<'closingDate' | 'estimatedValue' | 'updatedAt' | 'referenceId'>('closingDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [calendarMonth, setCalendarMonth] = useState(new Date());

  // Form Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<TenderRecord | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formState, setFormState] = useState({
    referenceId: '',
    reference: '',
    authorityAlias: '',
    title: '',
    category: settings.tenderCategories[0] || 'IT & Digital Systems',
    estimatedValue: '0',
    openingDate: format(new Date(), 'yyyy-MM-dd'),
    closingDate: format(new Date(Date.now() + 14 * 86400000), 'yyyy-MM-dd'),
    status: 'open' as TenderStatus,
    priority: 'medium' as TenderPriority,
    localDocumentNote: '',
    branchId: branches[0]?.id || '',
    ownerId: staff[0]?.id || '',
    emdAmount: '0',
    submissionMode: 'Online Portal (Simulated Reference Only)',
  });

  // Archive confirm
  const [archiveTarget, setArchiveTarget] = useState<TenderRecord | null>(null);

  // CSV Import Modal
  const [importOpen, setImportOpen] = useState(false);
  const [csvPreview, setCsvPreview] = useState<{ headers: string[]; rows: string[][] } | null>(null);
  const [csvErrors, setCsvErrors] = useState<string[]>([]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = tenders.filter((t) => {
      if (settings.activeBranchFilter !== 'all' && t.branchId !== settings.activeBranchFilter) {
        return false;
      }
      if (!showArchived && t.isArchived) return false;
      if (showArchived && !t.isArchived) return false;
      if (statusFilter === 'due_soon') {
        const du = daysUntil(t.closingDate);
        if (du === null || du < 0 || du > settings.notifications.deadlineAlertDays) return false;
      } else if (statusFilter !== 'all' && t.status !== statusFilter) {
        return false;
      }
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (q) {
        return (
          t.referenceId.toLowerCase().includes(q) ||
          t.reference.toLowerCase().includes(q) ||
          t.authorityAlias.toLowerCase().includes(q) ||
          t.title.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q)
        );
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'estimatedValue') cmp = a.estimatedValue - b.estimatedValue;
      else if (sortBy === 'closingDate') cmp = a.closingDate.localeCompare(b.closingDate);
      else if (sortBy === 'referenceId') cmp = a.referenceId.localeCompare(b.referenceId);
      else cmp = a.updatedAt.localeCompare(b.updatedAt);
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [
    tenders,
    settings.activeBranchFilter,
    settings.notifications.deadlineAlertDays,
    showArchived,
    statusFilter,
    categoryFilter,
    priorityFilter,
    query,
    sortBy,
    sortDir,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openCreateModal = () => {
    setEditing(null);
    setFormErrors({});
    setFormState({
      referenceId: nextReferenceId(
        settings.referenceFormats.tenderPrefix,
        tenders.map((t) => t.referenceId)
      ),
      reference: '',
      authorityAlias: '',
      title: '',
      category: settings.tenderCategories[0] || 'IT & Digital Systems',
      estimatedValue: '5000000',
      openingDate: format(new Date(), 'yyyy-MM-dd'),
      closingDate: format(new Date(Date.now() + 14 * 86400000), 'yyyy-MM-dd'),
      status: 'open',
      priority: 'high',
      localDocumentNote: '',
      branchId: settings.activeBranchFilter !== 'all' ? settings.activeBranchFilter : branches[0]?.id || '',
      ownerId: state.activeUserId || staff[0]?.id || '',
      emdAmount: '100000',
      submissionMode: 'Online Portal (Simulated Reference Only)',
    });
    setFormOpen(true);
  };

  const openEditModal = (t: TenderRecord) => {
    setEditing(t);
    setFormErrors({});
    setFormState({
      referenceId: t.referenceId,
      reference: t.reference,
      authorityAlias: t.authorityAlias,
      title: t.title,
      category: t.category,
      estimatedValue: String(t.estimatedValue),
      openingDate: t.openingDate,
      closingDate: t.closingDate,
      status: t.status,
      priority: t.priority,
      localDocumentNote: t.localDocumentNote,
      branchId: t.branchId,
      ownerId: t.ownerId,
      emdAmount: String(t.emdAmount ?? 0),
      submissionMode: t.submissionMode || 'Online Portal (Simulated Reference Only)',
    });
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = tenderFormSchema.safeParse(formState);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        errs[String(issue.path[0])] = issue.message;
      }
      setFormErrors(errs);
      return;
    }

    const dup = tenders.find(
      (t) =>
        t.referenceId.toLowerCase() === parsed.data.referenceId.toLowerCase() &&
        t.id !== editing?.id
    );
    if (dup) {
      setFormErrors({ referenceId: `Reference ID "${parsed.data.referenceId}" already exists.` });
      return;
    }

    if (editing) {
      state.updateTender(editing.id, parsed.data);
      pushToast({ title: 'Tender updated', message: `${parsed.data.referenceId} saved.`, variant: 'success' });
    } else {
      state.createTender(parsed.data);
      pushToast({ title: 'Tender created', message: `${parsed.data.referenceId} added to registry.`, variant: 'success' });
    }
    setFormOpen(false);
  };

  const exportRows = () =>
    filtered.map((t) => ({
      'Reference ID': t.referenceId,
      'Notice Reference': t.reference,
      'Authority Alias': t.authorityAlias,
      Title: t.title,
      Category: t.category,
      'Estimated Value (INR)': t.estimatedValue,
      'Opening Date': t.openingDate,
      'Closing Date': t.closingDate,
      Status: TENDER_STATUS_META[t.status]?.label || t.status,
      Priority: PRIORITY_META[t.priority]?.label || t.priority,
      Owner: staff.find((s) => s.id === t.ownerId)?.name || '—',
      Branch: branches.find((b) => b.id === t.branchId)?.city || '—',
      Note: t.localDocumentNote,
    }));

  const handleBulkArchive = () => {
    selectedIds.forEach((id) => state.archiveTender(id));
    pushToast({ title: `Archived ${selectedIds.length} tender(s)`, variant: 'warning' });
    setSelectedIds([]);
  };

  const handleCSVUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseCSVText(String(reader.result || ''));
      const errs: string[] = [];
      if (!parsed.headers.includes('title') && !parsed.headers.includes('Title')) {
        errs.push('Expected a "title" or "Title" column header.');
      }
      setCsvErrors(errs);
      setCsvPreview(parsed);
    };
    reader.readAsText(file);
  };

  const commitCSVImport = () => {
    if (!csvPreview) return;
    const h = csvPreview.headers.map((x) => x.toLowerCase().trim());
    const idx = (names: string[]) => h.findIndex((col) => names.some((n) => col.includes(n)));

    const iRefId = idx(['reference id', 'referenceid', 'ref_id']);
    const iRef = idx(['notice', 'reference']);
    const iAuth = idx(['authority']);
    const iTitle = idx(['title']);
    const iCat = idx(['category']);
    const iVal = idx(['value', 'estimate']);
    const iOpen = idx(['opening']);
    const iClose = idx(['closing', 'due']);

    const records = csvPreview.rows
      .map((row, n) => {
        const title = iTitle >= 0 ? row[iTitle] : '';
        if (!title) return null;
        const refId =
          (iRefId >= 0 && row[iRefId]) ||
          nextReferenceId(settings.referenceFormats.tenderPrefix, [
            ...tenders.map((t) => t.referenceId),
            `TND-${new Date().getFullYear()}-${String(tenders.length + n + 10).padStart(3, '0')}`,
          ]);
        return {
          referenceId: refId,
          reference: (iRef >= 0 && row[iRef]) || `CSV/${new Date().getFullYear()}/${n + 1}`,
          authorityAlias: (iAuth >= 0 && row[iAuth]) || 'Imported Authority (Demo)',
          title,
          category: (iCat >= 0 && row[iCat]) || settings.tenderCategories[0],
          estimatedValue: Math.max(0, Number(String(iVal >= 0 ? row[iVal] : '0').replace(/[^0-9.]/g, '')) || 0),
          openingDate: (iOpen >= 0 && row[iOpen]) || format(new Date(), 'yyyy-MM-dd'),
          closingDate:
            (iClose >= 0 && row[iClose]) || format(new Date(Date.now() + 14 * 86400000), 'yyyy-MM-dd'),
          status: 'open' as TenderStatus,
          priority: 'medium' as TenderPriority,
          localDocumentNote: 'Imported from local CSV file.',
          branchId: branches[0]?.id || '',
          ownerId: state.activeUserId || staff[0]?.id || '',
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const res = state.importTendersBatch(records);
    pushToast({
      title: 'CSV Import complete',
      message: `Imported ${res.imported} tender(s), skipped ${res.skippedDuplicates} duplicate(s).`,
      variant: 'success',
    });
    setImportOpen(false);
    setCsvPreview(null);
  };

  // Calendar grid helpers
  const monthDays = useMemo(() => {
    const start = startOfMonth(calendarMonth);
    const end = endOfMonth(calendarMonth);
    return { startPad: getDay(start), days: eachDayOfInterval({ start, end }) };
  }, [calendarMonth]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Tender Registry"
        subtitle="Track manual fictional tender notices, opening/closing deadlines, and stage transitions. No external tender scraping."
        actions={
          <>
            {can('tenders', 'export') && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => exportRowsToCSV(exportRows(), 'leo-tenderiq-tenders.csv')}
                >
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => exportRowsToExcel(exportRows(), 'Tenders', 'leo-tenderiq-tenders.xlsx')}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                </Button>
              </>
            )}
            {can('tenders', 'create') && (
              <>
                <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
                  <Upload className="h-3.5 w-3.5" /> Import CSV
                </Button>
                <Button variant="amber" size="sm" onClick={openCreateModal}>
                  <Plus className="h-3.5 w-3.5" /> New Tender
                </Button>
              </>
            )}
          </>
        }
      />

      {/* Toolbar */}
      <Card className="p-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search ref, title, authority..."
                className="pl-8 py-1.5 text-xs"
              />
            </div>
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-auto py-1.5 text-xs"
              aria-label="Filter by status"
            >
              <option value="all">All Statuses</option>
              <option value="due_soon">Due Soon (≤ {settings.notifications.deadlineAlertDays}d)</option>
              {(Object.keys(TENDER_STATUS_META) as TenderStatus[])
                .filter((s) => s !== 'archived')
                .map((s) => (
                  <option key={s} value={s}>
                    {TENDER_STATUS_META[s].label}
                  </option>
                ))}
            </Select>
            <Select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="w-auto py-1.5 text-xs"
              aria-label="Filter by category"
            >
              <option value="all">All Categories</option>
              {settings.tenderCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            <Select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="w-auto py-1.5 text-xs"
              aria-label="Filter by priority"
            >
              <option value="all">All Priorities</option>
              {(Object.keys(PRIORITY_META) as TenderPriority[]).map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_META[p].label}
                </option>
              ))}
            </Select>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer ml-1">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => {
                  setShowArchived(e.target.checked);
                  setPage(1);
                }}
                className="rounded border-slate-300"
              />
              Archived
            </label>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {selectedIds.length > 0 && can('tenders', 'archive') && !showArchived && (
              <Button variant="danger" size="xs" onClick={handleBulkArchive}>
                <Archive className="h-3 w-3" /> Archive ({selectedIds.length})
              </Button>
            )}
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-navy-950">
              {([
                { id: 'table', icon: List, label: 'List' },
                { id: 'calendar', icon: CalendarDays, label: 'Calendar' },
                { id: 'kanban', icon: Kanban, label: 'Board' },
              ] as const).map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setViewMode(tab.id)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer',
                      viewMode === tab.id
                        ? 'bg-white text-navy-900 shadow-xs dark:bg-navy-800 dark:text-amber-400'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" /> {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </Card>

      {/* Content Views */}
      {viewMode === 'table' && (
        <Card className="overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<FileText className="h-6 w-6" />}
                title="No matching tenders"
                description="Try adjusting your search or filters, or create a new fictional tender record."
                action={
                  can('tenders', 'create') ? (
                    <Button variant="amber" size="sm" onClick={openCreateModal}>
                      <Plus className="h-3.5 w-3.5" /> Add Tender
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-navy-950/60 dark:text-slate-400">
                    <tr>
                      <th className="w-8 px-3 py-2.5">
                        <input
                          type="checkbox"
                          checked={paged.length > 0 && paged.every((t) => selectedIds.includes(t.id))}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedIds(paged.map((t) => t.id));
                            } else {
                              setSelectedIds([]);
                            }
                          }}
                          aria-label="Select all visible tenders"
                        />
                      </th>
                      <th className="px-3 py-2.5 cursor-pointer" onClick={() => { setSortBy('referenceId'); setSortDir((d) => (d === 'asc' ? 'desc' : 'asc')); }}>
                        Ref ID
                      </th>
                      <th className="px-3 py-2.5">Notice / Authority</th>
                      <th className="px-3 py-2.5 min-w-[200px]">Title</th>
                      <th className="px-3 py-2.5">Category</th>
                      <th className="px-3 py-2.5 text-right cursor-pointer" onClick={() => { setSortBy('estimatedValue'); setSortDir((d) => (d === 'asc' ? 'desc' : 'asc')); }}>
                        Est. Value
                      </th>
                      <th className="px-3 py-2.5 cursor-pointer" onClick={() => { setSortBy('closingDate'); setSortDir((d) => (d === 'asc' ? 'desc' : 'asc')); }}>
                        Opening / Closing
                      </th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {paged.map((t) => {
                      const sm = TENDER_STATUS_META[t.status] || TENDER_STATUS_META.draft;
                      const pm = PRIORITY_META[t.priority] || PRIORITY_META.medium;
                      const du = daysUntil(t.closingDate);
                      return (
                        <tr
                          key={t.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-navy-800/40 transition-colors"
                        >
                          <td className="px-3 py-2.5">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(t.id)}
                              onChange={(e) => {
                                setSelectedIds((ids) =>
                                  e.target.checked ? [...ids, t.id] : ids.filter((x) => x !== t.id)
                                );
                              }}
                              aria-label={`Select ${t.referenceId}`}
                            />
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-navy-900 dark:text-amber-400 whitespace-nowrap">
                            <button
                              onClick={() => navigate(`/tenders/${t.id}`)}
                              className="hover:underline cursor-pointer"
                            >
                              {t.referenceId}
                            </button>
                            <div className="mt-0.5">
                              <Badge className={cn(pm.badgeClass, 'text-[9px] px-1.5 py-0')}>
                                {pm.label}
                              </Badge>
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="font-mono text-[11px] text-slate-700 dark:text-slate-300">{t.reference}</div>
                            <div className="text-[11px] text-slate-500 truncate max-w-[180px]">{t.authorityAlias}</div>
                          </td>
                          <td className="px-3 py-2.5">
                            <button
                              onClick={() => navigate(`/tenders/${t.id}`)}
                              className="text-left font-medium text-slate-900 hover:text-amber-600 dark:text-white dark:hover:text-amber-400 cursor-pointer"
                            >
                              {t.title}
                            </button>
                            {t.localDocumentNote && (
                              <div className="truncate max-w-[240px] text-[10px] text-slate-400">
                                {t.localDocumentNote}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {t.category}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {formatINR(t.estimatedValue, true)}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <div className="text-[11px] text-slate-500">
                              Open: {formatDisplayDate(t.openingDate, settings.dateFormat)}
                            </div>
                            <div className="text-[11px] font-medium text-slate-900 dark:text-white">
                              Close: {formatDisplayDate(t.closingDate, settings.dateFormat)}
                              {du !== null && !['submitted_demo', 'awarded_demo', 'closed', 'no_bid', 'archived'].includes(t.status) && (
                                <span
                                  className={cn(
                                    'ml-1.5 rounded px-1 py-0.5 text-[9px] font-bold',
                                    du < 0
                                      ? 'bg-rose-100 text-rose-700'
                                      : du <= 5
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-slate-100 text-slate-600 dark:bg-navy-800 dark:text-slate-300'
                                  )}
                                >
                                  {du < 0 ? `${Math.abs(du)}d overdue` : `${du}d left`}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <Badge className={sm.badgeClass} dotClass={sm.dotClass}>
                              {sm.label}
                            </Badge>
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => navigate(`/tenders/${t.id}`)}
                                className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-navy-900 dark:hover:bg-navy-800 dark:hover:text-white cursor-pointer"
                                title="View detail"
                                aria-label={`View ${t.referenceId}`}
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                              {can('tenders', 'edit') && !t.isArchived && (
                                <button
                                  onClick={() => openEditModal(t)}
                                  className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-navy-900 dark:hover:bg-navy-800 dark:hover:text-white cursor-pointer"
                                  title="Edit tender"
                                  aria-label={`Edit ${t.referenceId}`}
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {can('tenders', 'create') && !t.isArchived && (
                                <button
                                  onClick={() => {
                                    const copy = state.duplicateTender(t.id);
                                    if (copy) {
                                      pushToast({ title: 'Tender duplicated', message: `Created ${copy.referenceId}`, variant: 'info' });
                                    }
                                  }}
                                  className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-navy-900 dark:hover:bg-navy-800 dark:hover:text-white cursor-pointer"
                                  title="Duplicate"
                                  aria-label={`Duplicate ${t.referenceId}`}
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {can('tenders', 'archive') &&
                                (t.isArchived ? (
                                  <button
                                    onClick={() => {
                                      state.restoreTender(t.id);
                                      pushToast({ title: 'Tender restored', message: t.referenceId, variant: 'success' });
                                    }}
                                    className="rounded p-1 text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                                    title="Restore"
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => setArchiveTarget(t)}
                                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                    title="Archive"
                                    aria-label={`Archive ${t.referenceId}`}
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

              {/* Pagination */}
              <div className="flex items-center justify-between border-t border-slate-200 px-4 py-2.5 text-xs text-slate-500 dark:border-slate-800">
                <span>
                  Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} of{' '}
                  {filtered.length} tender(s)
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="xs"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" /> Prev
                  </Button>
                  <span className="px-2 font-medium text-slate-700 dark:text-slate-300">
                    {page} / {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="xs"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </Card>
      )}

      {/* Priority Calendar View */}
      {viewMode === 'calendar' && (
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Priority Deadline Calendar — {format(calendarMonth, 'MMMM yyyy')}
            </h2>
            <div className="flex items-center gap-1.5">
              <Button variant="outline" size="xs" onClick={() => setCalendarMonth((m) => subMonths(m, 1))}>
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <Button variant="outline" size="xs" onClick={() => setCalendarMonth(new Date())}>
                Today
              </Button>
              <Button variant="outline" size="xs" onClick={() => setCalendarMonth((m) => addMonths(m, 1))}>
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-500 mb-1">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((dName) => (
              <div key={dName} className="py-1">{dName}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: monthDays.startPad }).map((_, i) => (
              <div key={`pad_${i}`} className="min-h-[82px] rounded-lg bg-slate-50/60 dark:bg-navy-950/30" />
            ))}
            {monthDays.days.map((day) => {
              const iso = format(day, 'yyyy-MM-dd');
              const isToday = iso === format(new Date(), 'yyyy-MM-dd');
              const dueHere = filtered.filter((t) => t.closingDate === iso);
              return (
                <div
                  key={iso}
                  className={cn(
                    'min-h-[82px] rounded-lg border p-1.5 text-left',
                    isToday
                      ? 'border-amber-500 bg-amber-50/40 dark:bg-amber-950/20'
                      : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-navy-950/40'
                  )}
                >
                  <div className={cn('text-[11px] font-semibold', isToday ? 'text-amber-700 dark:text-amber-400' : 'text-slate-500')}>
                    {format(day, 'd')}
                  </div>
                  <div className="mt-1 space-y-1">
                    {dueHere.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => navigate(`/tenders/${t.id}`)}
                        className={cn(
                          'block w-full truncate rounded px-1.5 py-0.5 text-left text-[10px] font-medium cursor-pointer',
                          t.priority === 'critical'
                            ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                            : t.priority === 'high'
                              ? 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300'
                              : 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                        )}
                        title={`${t.referenceId}: ${t.title}`}
                      >
                        {t.referenceId}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Kanban Board View */}
      {viewMode === 'kanban' && (
        <div className="flex gap-3 overflow-x-auto pb-2">
          {KANBAN_COLUMNS.map((col) => {
            const colItems = filtered.filter((t) => t.status === col);
            const meta = TENDER_STATUS_META[col];
            return (
              <div
                key={col}
                className="w-72 shrink-0 rounded-xl border border-slate-200 bg-slate-100/70 p-2.5 dark:border-slate-800 dark:bg-navy-950/60"
              >
                <div className="mb-2.5 flex items-center justify-between px-1">
                  <Badge className={meta.badgeClass} dotClass={meta.dotClass}>
                    {meta.label}
                  </Badge>
                  <span className="text-xs font-bold text-slate-500">{colItems.length}</span>
                </div>
                <div className="space-y-2">
                  {colItems.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-300 p-3 text-center text-[11px] text-slate-400 dark:border-slate-700">
                      No tenders
                    </div>
                  ) : (
                    colItems.map((t) => (
                      <Card key={t.id} className="p-3 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            onClick={() => navigate(`/tenders/${t.id}`)}
                            className="font-mono text-[11px] font-bold text-navy-900 hover:text-amber-600 dark:text-amber-400 cursor-pointer"
                          >
                            {t.referenceId}
                          </button>
                          <Badge className={cn(PRIORITY_META[t.priority].badgeClass, 'text-[9px]')}>
                            {PRIORITY_META[t.priority].label}
                          </Badge>
                        </div>
                        <div className="text-xs font-medium text-slate-900 dark:text-white line-clamp-2">
                          {t.title}
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span>{formatINR(t.estimatedValue, true)}</span>
                          <span>Due {formatDisplayDate(t.closingDate, settings.dateFormat)}</span>
                        </div>
                        {can('tenders', 'edit') && (
                          <Select
                            value={t.status}
                            onChange={(e) => {
                              state.changeTenderStatus(t.id, e.target.value as TenderStatus);
                              pushToast({ title: 'Stage updated', message: `${t.referenceId} → ${e.target.value}`, variant: 'success' });
                            }}
                            className="py-1 text-[11px]"
                            aria-label={`Change stage for ${t.referenceId}`}
                          >
                            <option value={t.status}>{TENDER_STATUS_META[t.status].label}</option>
                            {TENDER_ALLOWED_TRANSITIONS[t.status]
                              .filter((s) => s !== 'archived')
                              .map((next) => (
                                <option key={next} value={next}>
                                  Move → {TENDER_STATUS_META[next].label}
                                </option>
                              ))}
                          </Select>
                        )}
                      </Card>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Tender — ${editing.referenceId}` : 'New Fictional Tender'}
        subtitle="Enter tender metadata manually. No external scraping or official portal connection."
        size="xl"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button variant="amber" size="sm" onClick={handleSave}>
              {editing ? 'Save Changes' : 'Create Tender'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Reference ID (Unique)" required error={formErrors.referenceId}>
            <Input
              value={formState.referenceId}
              onChange={(e) => setFormState((s) => ({ ...s, referenceId: e.target.value }))}
              placeholder="TND-2026-013"
            />
          </FormField>
          <FormField label="Tender Notice Reference" required error={formErrors.reference}>
            <Input
              value={formState.reference}
              onChange={(e) => setFormState((s) => ({ ...s, reference: e.target.value }))}
              placeholder="TN/DEPT/2026/099"
            />
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Tender Title" required error={formErrors.title}>
              <Input
                value={formState.title}
                onChange={(e) => setFormState((s) => ({ ...s, title: e.target.value }))}
                placeholder="Enterprise Workflow Modernization Portal"
              />
            </FormField>
          </div>
          <FormField label="Authority Alias (Fictional)" required error={formErrors.authorityAlias}>
            <Input
              value={formState.authorityAlias}
              onChange={(e) => setFormState((s) => ({ ...s, authorityAlias: e.target.value }))}
              placeholder="Tamil Nadu Digital Trust (Demo)"
            />
          </FormField>
          <FormField label="Category" required error={formErrors.category}>
            <Select
              value={formState.category}
              onChange={(e) => setFormState((s) => ({ ...s, category: e.target.value }))}
            >
              {settings.tenderCategories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Estimated Value (INR)" required error={formErrors.estimatedValue}>
            <Input
              type="number"
              min="0"
              value={formState.estimatedValue}
              onChange={(e) => setFormState((s) => ({ ...s, estimatedValue: e.target.value }))}
            />
          </FormField>
          <FormField label="EMD Amount (INR, optional)" error={formErrors.emdAmount}>
            <Input
              type="number"
              min="0"
              value={formState.emdAmount}
              onChange={(e) => setFormState((s) => ({ ...s, emdAmount: e.target.value }))}
            />
          </FormField>
          <FormField label="Opening Date" required error={formErrors.openingDate}>
            <Input
              type="date"
              value={formState.openingDate}
              onChange={(e) => setFormState((s) => ({ ...s, openingDate: e.target.value }))}
            />
          </FormField>
          <FormField label="Closing Date" required error={formErrors.closingDate}>
            <Input
              type="date"
              value={formState.closingDate}
              onChange={(e) => setFormState((s) => ({ ...s, closingDate: e.target.value }))}
            />
          </FormField>
          <FormField label="Status" required>
            <Select
              value={formState.status}
              onChange={(e) => setFormState((s) => ({ ...s, status: e.target.value as TenderStatus }))}
            >
              {(Object.keys(TENDER_STATUS_META) as TenderStatus[])
                .filter((st) => st !== 'archived')
                .map((st) => (
                  <option key={st} value={st}>{TENDER_STATUS_META[st].label}</option>
                ))}
            </Select>
          </FormField>
          <FormField label="Priority" required>
            <Select
              value={formState.priority}
              onChange={(e) => setFormState((s) => ({ ...s, priority: e.target.value as TenderPriority }))}
            >
              {(Object.keys(PRIORITY_META) as TenderPriority[]).map((p) => (
                <option key={p} value={p}>{PRIORITY_META[p].label}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Branch" required>
            <Select
              value={formState.branchId}
              onChange={(e) => setFormState((s) => ({ ...s, branchId: e.target.value }))}
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name} ({b.city})</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Owner" required>
            <Select
              value={formState.ownerId}
              onChange={(e) => setFormState((s) => ({ ...s, ownerId: e.target.value }))}
            >
              {staff.map((st) => (
                <option key={st.id} value={st.id}>{st.name}</option>
              ))}
            </Select>
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Local Document Note">
              <Textarea
                rows={3}
                value={formState.localDocumentNote}
                onChange={(e) => setFormState((s) => ({ ...s, localDocumentNote: e.target.value }))}
                placeholder="Internal notes, pre-bid reminders, key clauses..."
              />
            </FormField>
          </div>
        </form>
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        open={importOpen}
        onClose={() => {
          setImportOpen(false);
          setCsvPreview(null);
        }}
        title="Import Tenders from CSV"
        subtitle="Preview rows and validate headers before importing. Duplicate Reference IDs are automatically skipped."
        size="lg"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setImportOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="amber"
              size="sm"
              disabled={!csvPreview || csvPreview.rows.length === 0 || csvErrors.length > 0}
              onClick={commitCSVImport}
            >
              Import {csvPreview?.rows.length || 0} Row(s)
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleCSVUpload(f);
            }}
            className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-navy-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-navy-800"
          />
          {csvErrors.map((err) => (
            <div key={err} className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">
              {err}
            </div>
          ))}
          {csvPreview && (
            <div className="max-h-60 overflow-auto rounded-lg border border-slate-200 dark:border-slate-700">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-slate-50 dark:bg-navy-950">
                  <tr>
                    {csvPreview.headers.map((h, i) => (
                      <th key={i} className="px-2 py-1.5 font-semibold">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {csvPreview.rows.slice(0, 8).map((r, ri) => (
                    <tr key={ri}>
                      {r.map((cell, ci) => (
                        <td key={ci} className="px-2 py-1.5 truncate max-w-[160px]">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title={`Archive ${archiveTarget?.referenceId}?`}
        message="This moves the tender to the archive view while preserving all linked requirements, documents, bid items, and audit history. You can restore it anytime."
        confirmLabel="Archive Tender"
        variant="danger"
        onCancel={() => setArchiveTarget(null)}
        onConfirm={() => {
          if (archiveTarget) {
            state.archiveTender(archiveTarget.id);
            pushToast({ title: 'Tender archived', message: archiveTarget.referenceId, variant: 'warning' });
          }
          setArchiveTarget(null);
        }}
      />
    </div>
  );
}
