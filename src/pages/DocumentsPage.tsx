import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  FolderOpen,
  Eye,
  Edit3,
  Archive,
  RotateCcw,
  Download,
  AlertTriangle,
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
import { DOCUMENT_CATEGORY_LABELS, DOCUMENT_STATUS_META } from '@/lib/constants';
import { documentFormSchema } from '@/lib/validation';
import { exportRowsToCSV } from '@/lib/exports';
import { daysUntil, formatDisplayDate, formatFileSize, nextReferenceId } from '@/lib/utils';
import type { DocumentCategory, DocumentRecord, DocumentStatus } from '@/types/models';

export function DocumentsPage() {
  const state = useTenderStore();
  const { documents, tenders, staff, settings, can, pushToast } = state;

  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showArchived, setShowArchived] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<DocumentRecord | null>(null);
  const [previewDoc, setPreviewDoc] = useState<DocumentRecord | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    referenceId: '',
    documentName: '',
    category: 'incorporation' as DocumentCategory,
    fileName: '',
    fileType: 'text/plain',
    fileSizeBytes: '1024',
    localPreviewContent: '',
    version: 'v1.0',
    expiry: '',
    linkedTenderId: '',
    status: 'active' as DocumentStatus,
    uploadedById: '',
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return documents.filter((d) => {
      if (!showArchived && d.isArchived) return false;
      if (showArchived && !d.isArchived) return false;
      if (categoryFilter !== 'all' && d.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (q) {
        return (
          d.referenceId.toLowerCase().includes(q) ||
          d.documentName.toLowerCase().includes(q) ||
          d.fileName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [documents, showArchived, categoryFilter, statusFilter, query]);

  const expiredCount = documents.filter((d) => !d.isArchived && d.status === 'expired').length;
  const expiringCount = documents.filter((d) => !d.isArchived && d.status === 'expiring_soon').length;

  const openCreate = () => {
    setEditing(null);
    setFormErrors({});
    setForm({
      referenceId: nextReferenceId(
        settings.referenceFormats.documentPrefix,
        documents.map((d) => d.referenceId)
      ),
      documentName: '',
      category: 'technical_spec',
      fileName: 'local_demo_file.txt',
      fileType: 'text/plain',
      fileSizeBytes: '1240',
      localPreviewContent: '',
      version: 'v1.0',
      expiry: '',
      linkedTenderId: tenders.find((t) => !t.isArchived)?.id || '',
      status: 'active',
      uploadedById: state.activeUserId || staff[0]?.id || '',
    });
    setFormOpen(true);
  };

  const openEdit = (d: DocumentRecord) => {
    setEditing(d);
    setFormErrors({});
    setForm({
      referenceId: d.referenceId,
      documentName: d.documentName,
      category: d.category,
      fileName: d.fileName,
      fileType: d.fileType,
      fileSizeBytes: String(d.fileSizeBytes),
      localPreviewContent: d.localPreviewContent || '',
      version: d.version,
      expiry: d.expiry,
      linkedTenderId: d.linkedTenderId,
      status: d.status,
      uploadedById: d.uploadedById,
    });
    setFormOpen(true);
  };

  const handleLocalFilePick = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result.slice(0, 8000) : '';
      setForm((f) => ({
        ...f,
        fileName: file.name,
        fileType: file.type || 'text/plain',
        fileSizeBytes: String(file.size),
        documentName: f.documentName || file.name.replace(/\.[^.]+$/, ''),
        localPreviewContent: content,
      }));
    };
    if (file.type.startsWith('text/') || /\.(txt|csv|json|md)$/i.test(file.name)) {
      reader.readAsText(file);
    } else if (file.type.startsWith('image/')) {
      reader.readAsDataURL(file);
    } else {
      setForm((f) => ({
        ...f,
        fileName: file.name,
        fileType: file.type || 'application/octet-stream',
        fileSizeBytes: String(file.size),
        documentName: f.documentName || file.name,
        localPreviewContent: `Binary file metadata stored locally: ${file.name} (${formatFileSize(file.size)}). Preview is supported for text, CSV, JSON, and image files.`,
      }));
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = documentFormSchema.safeParse(form);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) errs[String(issue.path[0])] = issue.message;
      setFormErrors(errs);
      return;
    }
    if (editing) {
      state.updateDocument(editing.id, parsed.data);
      pushToast({ title: 'Document updated', message: parsed.data.referenceId, variant: 'success' });
    } else {
      state.createDocument(parsed.data);
      pushToast({ title: 'Document added to local vault', message: parsed.data.referenceId, variant: 'success' });
    }
    setFormOpen(false);
  };

  const handleExport = () => {
    const rows = filtered.map((d) => ({
      'Reference ID': d.referenceId,
      'Document Name': d.documentName,
      Category: DOCUMENT_CATEGORY_LABELS[d.category],
      'File Name': d.fileName,
      'Size (Bytes)': d.fileSizeBytes,
      Version: d.version,
      Expiry: d.expiry,
      'Linked Tender': tenders.find((t) => t.id === d.linkedTenderId)?.referenceId || '—',
      Status: DOCUMENT_STATUS_META[d.status].label,
    }));
    exportRowsToCSV(rows, 'leo-tenderiq-document-vault.csv');
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Document Vault"
        subtitle="Preview supported local demo documents and monitor expiration alerts. Files stay in your browser only."
        actions={
          <>
            {can('documents', 'export') && (
              <Button variant="outline" size="sm" onClick={handleExport}>
                <Download className="h-3.5 w-3.5" /> Export CSV
              </Button>
            )}
            {can('documents', 'create') && (
              <Button variant="amber" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" /> Add Document
              </Button>
            )}
          </>
        }
      />

      {(expiredCount > 0 || expiringCount > 0) && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 text-amber-600" />
          <span>
            <strong>Expiry Alert:</strong> {expiredCount} expired document(s) and {expiringCount} expiring within {settings.notifications.expiryAlertDays} days.
          </span>
        </div>
      )}

      <Card className="p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search document name, file..."
              className="pl-8 py-1.5 text-xs"
            />
          </div>
          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="w-auto py-1.5 text-xs">
            <option value="all">All Categories</option>
            {(Object.keys(DOCUMENT_CATEGORY_LABELS) as DocumentCategory[]).map((c) => (
              <option key={c} value={c}>{DOCUMENT_CATEGORY_LABELS[c]}</option>
            ))}
          </Select>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-auto py-1.5 text-xs">
            <option value="all">All Statuses</option>
            {(Object.keys(DOCUMENT_STATUS_META) as DocumentStatus[])
              .filter((st) => st !== 'archived')
              .map((st) => (
                <option key={st} value={st}>{DOCUMENT_STATUS_META[st].label}</option>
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
              icon={<FolderOpen className="h-6 w-6" />}
              title="No documents found"
              description="Upload a local text, CSV, JSON, or image file or add metadata to track expiries."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-navy-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">Ref ID</th>
                  <th className="px-3 py-2.5">Document Name</th>
                  <th className="px-3 py-2.5">Category</th>
                  <th className="px-3 py-2.5">Local File Metadata</th>
                  <th className="px-3 py-2.5">Version</th>
                  <th className="px-3 py-2.5">Expiry</th>
                  <th className="px-3 py-2.5">Linked Tender</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((d) => {
                  const tender = tenders.find((t) => t.id === d.linkedTenderId);
                  const du = daysUntil(d.expiry);
                  const sm = DOCUMENT_STATUS_META[d.status];
                  return (
                    <tr key={d.id} className="hover:bg-slate-50/80 dark:hover:bg-navy-800/40">
                      <td className="px-3 py-2.5 font-mono font-semibold text-navy-900 dark:text-amber-400 whitespace-nowrap">
                        {d.referenceId}
                      </td>
                      <td className="px-3 py-2.5 font-medium text-slate-900 dark:text-white max-w-[230px]">
                        {d.documentName}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-[11px]">
                        {DOCUMENT_CATEGORY_LABELS[d.category]}
                      </td>
                      <td className="px-3 py-2.5 text-[11px] text-slate-500">
                        <div className="font-mono">{d.fileName}</div>
                        <div>{formatFileSize(d.fileSizeBytes)}</div>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px]">{d.version}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-[11px]">
                        <div>{formatDisplayDate(d.expiry, settings.dateFormat)}</div>
                        {du !== null && du <= 30 && (
                          <div className={`text-[10px] font-bold ${du < 0 ? 'text-rose-600' : 'text-amber-600'}`}>
                            {du < 0 ? `Expired ${Math.abs(du)}d ago` : `${du}d left`}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px]">{tender?.referenceId || '—'}</td>
                      <td className="px-3 py-2.5">
                        <Badge className={sm.badgeClass}>{sm.label}</Badge>
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button onClick={() => setPreviewDoc(d)} className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-800 cursor-pointer" title="Preview local document">
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          {can('documents', 'edit') && !d.isArchived && (
                            <button onClick={() => openEdit(d)} className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-800 cursor-pointer" title="Edit">
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {can('documents', 'archive') &&
                            (d.isArchived ? (
                              <button onClick={() => state.restoreDocument(d.id)} className="rounded p-1 text-emerald-600 cursor-pointer" title="Restore">
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            ) : (
                              <button onClick={() => state.archiveDocument(d.id)} className="rounded p-1 text-slate-400 hover:text-rose-600 cursor-pointer" title="Archive">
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

      {/* Add / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Document — ${editing.referenceId}` : 'Add Local Demo Document'}
        subtitle="Files are parsed locally in browser memory only and never uploaded to a server."
        size="lg"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="amber" size="sm" onClick={handleSave}>Save Document</Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <FormField label="Pick Local File (optional preview)" hint="Supports .txt, .csv, .json, .md, and images for inline browser preview.">
              <input
                type="file"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleLocalFilePick(f);
                }}
                className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-navy-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
              />
            </FormField>
          </div>
          <FormField label="Reference ID" required error={formErrors.referenceId}>
            <Input value={form.referenceId} onChange={(e) => setForm((f) => ({ ...f, referenceId: e.target.value }))} />
          </FormField>
          <FormField label="Document Name" required error={formErrors.documentName}>
            <Input value={form.documentName} onChange={(e) => setForm((f) => ({ ...f, documentName: e.target.value }))} />
          </FormField>
          <FormField label="Category" required>
            <Select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as DocumentCategory }))}>
              {(Object.keys(DOCUMENT_CATEGORY_LABELS) as DocumentCategory[]).map((c) => (
                <option key={c} value={c}>{DOCUMENT_CATEGORY_LABELS[c]}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Linked Tender" required error={formErrors.linkedTenderId}>
            <Select value={form.linkedTenderId} onChange={(e) => setForm((f) => ({ ...f, linkedTenderId: e.target.value }))}>
              <option value="">Select tender...</option>
              {tenders.filter((t) => !t.isArchived).map((t) => (
                <option key={t.id} value={t.id}>{t.referenceId} — {t.title.slice(0, 32)}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="File Name / Metadata" required error={formErrors.fileName}>
            <Input value={form.fileName} onChange={(e) => setForm((f) => ({ ...f, fileName: e.target.value }))} />
          </FormField>
          <FormField label="Version" required error={formErrors.version}>
            <Input value={form.version} onChange={(e) => setForm((f) => ({ ...f, version: e.target.value }))} />
          </FormField>
          <FormField label="Expiry Date">
            <Input type="date" value={form.expiry} onChange={(e) => setForm((f) => ({ ...f, expiry: e.target.value }))} />
          </FormField>
          <FormField label="Status" required>
            <Select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as DocumentStatus }))}>
              {(Object.keys(DOCUMENT_STATUS_META) as DocumentStatus[])
                .filter((st) => st !== 'archived')
                .map((st) => (
                  <option key={st} value={st}>{DOCUMENT_STATUS_META[st].label}</option>
                ))}
            </Select>
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Local Preview Text (editable)">
              <Textarea rows={4} value={form.localPreviewContent} onChange={(e) => setForm((f) => ({ ...f, localPreviewContent: e.target.value }))} />
            </FormField>
          </div>
        </form>
      </Modal>

      {/* Preview Modal */}
      <Modal
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.documentName || 'Document Preview'}
        subtitle={previewDoc ? `${previewDoc.referenceId} • ${previewDoc.fileName} • ${previewDoc.version}` : ''}
        size="lg"
        footer={<Button variant="outline" size="sm" onClick={() => setPreviewDoc(null)}>Close</Button>}
      >
        {previewDoc && (
          <div className="space-y-3">
            {previewDoc.localPreviewContent?.startsWith('data:image/') ? (
              <img src={previewDoc.localPreviewContent} alt={previewDoc.documentName} className="max-h-96 rounded-lg border border-slate-200 object-contain mx-auto" />
            ) : (
              <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs text-slate-800 dark:border-slate-700 dark:bg-navy-950 dark:text-slate-200">
                {previewDoc.localPreviewContent || 'No local preview content stored for this demo record.'}
              </pre>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
