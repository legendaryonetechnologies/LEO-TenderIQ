import { useState } from 'react';
import {
  Save,
  Download,
  Upload,
  RotateCcw,
  Plus,
  Trash2,
  ShieldAlert,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  FormField,
  Input,
  PageHeader,
  Select,
  SimulatedBadge,
} from '@/components/ui/Primitives';
import { ConfirmDialog } from '@/components/ui/Modal';
import { useTenderStore } from '@/store/useTenderStore';
import { exportStateBackupJSON } from '@/lib/exports';
import { ROLE_DESCRIPTIONS, ROLE_LABELS, REQUIREMENT_TYPE_LABELS } from '@/lib/constants';
import type { ModuleKey, PermissionAction, RequirementType, RoleKey } from '@/types/models';

export function SettingsPage() {
  const state = useTenderStore();
  const { settings, branches, staff, activeRole, pushToast } = state;

  const [tab, setTab] = useState<'profile' | 'rules' | 'roles' | 'branches' | 'backup'>('profile');
  const [resetOpen, setResetOpen] = useState(false);

  const [profile, setProfile] = useState(settings.businessProfile);
  const [refs, setRefs] = useState(settings.referenceFormats);
  const [defaultTax, setDefaultTax] = useState(String(settings.defaultTaxPercent));
  const [dateFormat, setDateFormat] = useState(settings.dateFormat);
  const [expiryDays, setExpiryDays] = useState(String(settings.notifications.expiryAlertDays));
  const [deadlineDays, setDeadlineDays] = useState(String(settings.notifications.deadlineAlertDays));

  // New Analyzer Rule draft
  const [newRuleName, setNewRuleName] = useState('');
  const [newRuleKeywords, setNewRuleKeywords] = useState('');
  const [newRuleClause, setNewRuleClause] = useState('');
  const [newRuleType, setNewRuleType] = useState<RequirementType>('technical');

  // New Branch draft
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchCity, setNewBranchCity] = useState('');
  const [newBranchCode, setNewBranchCode] = useState('');

  const handleSaveProfile = () => {
    state.updateSettings({
      businessProfile: profile,
      referenceFormats: refs,
      defaultTaxPercent: Math.min(100, Math.max(0, Number(defaultTax) || 0)),
      dateFormat,
      notifications: {
        ...settings.notifications,
        expiryAlertDays: Math.max(1, Number(expiryDays) || 30),
        deadlineAlertDays: Math.max(1, Number(deadlineDays) || 7),
      },
    });
    pushToast({ title: 'Settings saved locally', message: 'Changes apply immediately to printouts and alerts.', variant: 'success' });
  };

  const handleBackupUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = state.restoreFromBackupJSON(String(reader.result || ''));
      if (res.ok) {
        pushToast({ title: 'Backup restored', message: 'Workspace data reloaded from JSON file.', variant: 'success' });
      } else {
        pushToast({ title: 'Restore failed', message: res.error, variant: 'error' });
      }
    };
    reader.readAsText(file);
  };

  const ACTIONS: PermissionAction[] = ['view', 'create', 'edit', 'approve', 'archive', 'export'];
  const MODULES: ModuleKey[] = ['tenders', 'requirements', 'eligibility', 'documents', 'bids', 'reviews', 'reports', 'settings'];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Settings & Governance"
        subtitle="Configure business profile, reference prefixes, GST demo rates, keyword analyzer rules, roles, and local backups."
        badge={<SimulatedBadge label="Frontend demo settings" />}
      />

      <div className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-800">
        {([
          { id: 'profile', label: 'Business & Defaults' },
          { id: 'rules', label: 'Analyzer Rules (Sim)' },
          { id: 'roles', label: 'Roles & Permissions' },
          { id: 'branches', label: 'Branches & Team' },
          { id: 'backup', label: 'Backup & Reset' },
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

      {tab === 'profile' && (
        <Card className="p-5 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <FormField label="Company Name">
              <Input value={profile.companyName} onChange={(e) => setProfile((p) => ({ ...p, companyName: e.target.value }))} />
            </FormField>
            <FormField label="Product Name">
              <Input value={profile.productName} onChange={(e) => setProfile((p) => ({ ...p, productName: e.target.value }))} />
            </FormField>
            <FormField label="Tagline">
              <Input value={profile.tagline} onChange={(e) => setProfile((p) => ({ ...p, tagline: e.target.value }))} />
            </FormField>
            <FormField label="City / State">
              <Input value={profile.city} onChange={(e) => setProfile((p) => ({ ...p, city: e.target.value }))} />
            </FormField>
            <FormField label="GSTIN (Demo Only)">
              <Input value={profile.gstinDemo} onChange={(e) => setProfile((p) => ({ ...p, gstinDemo: e.target.value }))} />
            </FormField>
            <FormField label="Default GST Tax % (Demo)">
              <Input type="number" min="0" max="100" value={defaultTax} onChange={(e) => setDefaultTax(e.target.value)} />
            </FormField>
            <FormField label="Date Display Format">
              <Select value={dateFormat} onChange={(e) => setDateFormat(e.target.value as typeof dateFormat)}>
                <option value="DD MMM YYYY">DD MMM YYYY (24 Dec 2026)</option>
                <option value="DD/MM/YYYY">DD/MM/YYYY (24/12/2026)</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD (2026-12-24)</option>
              </Select>
            </FormField>
            <FormField label="Document Expiry Alert (days)">
              <Input type="number" min="1" value={expiryDays} onChange={(e) => setExpiryDays(e.target.value)} />
            </FormField>
            <FormField label="Tender Deadline Alert (days)">
              <Input type="number" min="1" value={deadlineDays} onChange={(e) => setDeadlineDays(e.target.value)} />
            </FormField>
          </div>

          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">Reference Number Prefixes</h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <FormField label="Tender Prefix"><Input value={refs.tenderPrefix} onChange={(e) => setRefs((r) => ({ ...r, tenderPrefix: e.target.value.toUpperCase() }))} /></FormField>
              <FormField label="Requirement Prefix"><Input value={refs.requirementPrefix} onChange={(e) => setRefs((r) => ({ ...r, requirementPrefix: e.target.value.toUpperCase() }))} /></FormField>
              <FormField label="Eligibility Prefix"><Input value={refs.eligibilityPrefix} onChange={(e) => setRefs((r) => ({ ...r, eligibilityPrefix: e.target.value.toUpperCase() }))} /></FormField>
              <FormField label="Document Prefix"><Input value={refs.documentPrefix} onChange={(e) => setRefs((r) => ({ ...r, documentPrefix: e.target.value.toUpperCase() }))} /></FormField>
            </div>
          </div>

          <div className="flex justify-end">
            <Button variant="amber" size="sm" onClick={handleSaveProfile}>
              <Save className="h-3.5 w-3.5" /> Save Settings
            </Button>
          </div>
        </Card>
      )}

      {tab === 'rules' && (
        <div className="space-y-4">
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Configured Keyword Rules (Local Simulation)</h3>
              <SimulatedBadge />
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {settings.analyzerRules.map((rule) => (
                <div key={rule.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold">{rule.name}</span>
                      <Badge className="bg-slate-100 text-slate-700 border-slate-200 dark:bg-navy-800 dark:text-slate-300 dark:border-slate-700">
                        {REQUIREMENT_TYPE_LABELS[rule.requirementType]}
                      </Badge>
                    </div>
                    <div className="text-[11px] text-slate-500">Keywords: {rule.keywords.join(', ')}</div>
                    <div className="text-[11px] text-slate-400">Clause: {rule.suggestedClause}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <label className="text-[11px] inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rule.enabled}
                        onChange={(e) => state.updateAnalyzerRule(rule.id, { enabled: e.target.checked })}
                      />
                      Enabled
                    </label>
                    <button
                      onClick={() => state.deleteAnalyzerRule(rule.id)}
                      className="rounded p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      title="Delete rule"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-4 space-y-3">
            <h3 className="text-sm font-bold">Add Custom Keyword Rule</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Rule Name"><Input value={newRuleName} onChange={(e) => setNewRuleName(e.target.value)} placeholder="e.g. Data Residency" /></FormField>
              <FormField label="Requirement Type">
                <Select value={newRuleType} onChange={(e) => setNewRuleType(e.target.value as RequirementType)}>
                  {(Object.keys(REQUIREMENT_TYPE_LABELS) as RequirementType[]).map((t) => (
                    <option key={t} value={t}>{REQUIREMENT_TYPE_LABELS[t]}</option>
                  ))}
                </Select>
              </FormField>
              <FormField label="Keywords (comma-separated)"><Input value={newRuleKeywords} onChange={(e) => setNewRuleKeywords(e.target.value)} placeholder="india, residency, localization, server" /></FormField>
              <FormField label="Suggested Clause"><Input value={newRuleClause} onChange={(e) => setNewRuleClause(e.target.value)} placeholder="Sec. 4.8 — Data Localization" /></FormField>
            </div>
            <Button
              variant="amber"
              size="sm"
              onClick={() => {
                if (!newRuleName.trim() || !newRuleKeywords.trim()) return;
                state.addAnalyzerRule({
                  name: newRuleName.trim(),
                  requirementType: newRuleType,
                  keywords: newRuleKeywords.split(',').map((k) => k.trim()).filter(Boolean),
                  suggestedClause: newRuleClause.trim() || 'Custom Clause',
                  defaultEvidence: 'Manual verification evidence',
                  weight: 10,
                  enabled: true,
                });
                setNewRuleName('');
                setNewRuleKeywords('');
                setNewRuleClause('');
                pushToast({ title: 'Rule added', variant: 'success' });
              }}
            >
              <Plus className="h-3.5 w-3.5" /> Add Rule
            </Button>
          </Card>
        </div>
      )}

      {tab === 'roles' && (
        <Card className="p-4 space-y-4">
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
            <span>
              <strong>Frontend Demo Permissions Matrix:</strong> Role switching simulates UI access restrictions locally in your browser. It is <em>not</em> production authentication or server-side security.
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {(Object.keys(ROLE_LABELS) as RoleKey[]).map((role) => (
              <button
                key={role}
                onClick={() => {
                  state.setActiveRole(role);
                  pushToast({ title: `Switched role to ${ROLE_LABELS[role]}`, variant: 'info' });
                }}
                className={`rounded-lg border p-3 text-left text-xs cursor-pointer ${
                  activeRole === role
                    ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40'
                    : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-navy-800'
                }`}
              >
                <div className="font-bold">{ROLE_LABELS[role]}</div>
                <div className="mt-1 text-[10px] text-slate-500">{ROLE_DESCRIPTIONS[role]}</div>
              </button>
            ))}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Module ({ROLE_LABELS[activeRole]})</th>
                  {ACTIONS.map((a) => (
                    <th key={a} className="px-2 py-2 text-center capitalize">{a}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {MODULES.map((mod) => (
                  <tr key={mod}>
                    <td className="py-2 pr-3 font-medium capitalize">{mod}</td>
                    {ACTIONS.map((act) => (
                      <td key={act} className="px-2 py-2 text-center">
                        {settings.permissions[activeRole]?.[mod]?.[act] ? (
                          <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500" title="Allowed" />
                        ) : (
                          <span className="inline-block h-2.5 w-2.5 rounded-full bg-slate-200 dark:bg-slate-700" title="Restricted" />
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'branches' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="p-4 space-y-3">
            <h3 className="text-sm font-bold">Branches (Tamil Nadu)</h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {branches.map((b) => (
                <div key={b.id} className="py-2.5">
                  <div className="font-bold">{b.name} <span className="font-mono text-amber-600">({b.code})</span></div>
                  <div className="text-slate-500">{b.address} • {b.phone}</div>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <Input value={newBranchCode} onChange={(e) => setNewBranchCode(e.target.value)} placeholder="SLM-BD" className="text-xs" />
              <Input value={newBranchCity} onChange={(e) => setNewBranchCity(e.target.value)} placeholder="Salem" className="text-xs" />
              <Input value={newBranchName} onChange={(e) => setNewBranchName(e.target.value)} placeholder="Salem Desk" className="text-xs" />
            </div>
            <Button
              variant="outline"
              size="xs"
              onClick={() => {
                if (!newBranchName.trim() || !newBranchCity.trim()) return;
                state.addBranch({
                  code: newBranchCode.trim() || newBranchCity.slice(0, 3).toUpperCase(),
                  name: newBranchName.trim(),
                  city: newBranchCity.trim(),
                  state: 'Tamil Nadu',
                  address: `${newBranchCity.trim()}, Tamil Nadu`,
                  phone: '+91 44 2900 0000',
                  email: 'demo@legendaryone-demo.in',
                });
                setNewBranchCode('');
                setNewBranchCity('');
                setNewBranchName('');
                pushToast({ title: 'Branch added', variant: 'success' });
              }}
            >
              <Plus className="h-3 w-3" /> Add Branch
            </Button>
          </Card>

          <Card className="p-4 space-y-3">
            <h3 className="text-sm font-bold">Team Directory ({staff.length})</h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {staff.map((st) => (
                <div key={st.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <div className="font-bold">{st.name}</div>
                    <div className="text-slate-500">{st.title} • {st.email}</div>
                  </div>
                  <Badge className="bg-slate-100 text-slate-700 border-slate-200 dark:bg-navy-800 dark:text-slate-300 dark:border-slate-700">
                    {ROLE_LABELS[st.role]}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'backup' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-bold">JSON Backup & Restore</h3>
            <p className="text-xs text-slate-500">
              Export all local browser data (tenders, requirements, checklists, documents, bid lines, reviews, settings, and activity log) to a portable JSON file.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" size="sm" onClick={() => exportStateBackupJSON(state)}>
                <Download className="h-3.5 w-3.5" /> Export Backup JSON
              </Button>
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-navy-900 dark:text-slate-200">
                <Upload className="h-3.5 w-3.5" /> Restore Backup JSON
                <input
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleBackupUpload(f);
                  }}
                />
              </label>
            </div>
          </Card>

          <Card className="border-rose-200 p-5 space-y-3 dark:border-rose-900/60">
            <h3 className="text-sm font-bold text-rose-700 dark:text-rose-400">Reset Demo Workspace</h3>
            <p className="text-xs text-slate-500">
              Restores the initial realistic Tamil Nadu seed data for all modules. Any local edits will be replaced.
            </p>
            <Button variant="danger" size="sm" onClick={() => setResetOpen(true)}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
            </Button>
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={resetOpen}
        title="Reset all demo data?"
        message="This replaces your current browser storage with the original LEO TenderIQ seed dataset. This cannot be undone unless you downloaded a JSON backup first."
        confirmLabel="Reset Workspace"
        variant="danger"
        onCancel={() => setResetOpen(false)}
        onConfirm={() => {
          state.resetDemoData();
          pushToast({ title: 'Demo data restored', message: 'Workspace reset to initial seed state.', variant: 'info' });
          setResetOpen(false);
        }}
      />
    </div>
  );
}
