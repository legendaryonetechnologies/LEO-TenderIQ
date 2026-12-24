import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  CalendarClock,
  CheckSquare,
  FolderOpen,
  ClipboardCheck,
  ArrowRight,
  Plus,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from 'recharts';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  SimulatedBadge,
} from '@/components/ui/Primitives';
import { useTenderStore } from '@/store/useTenderStore';
import { computeDashboardKPIs, getActiveTenders } from '@/store/selectors';
import {
  PRIORITY_META,
  ROLE_LABELS,
  TENDER_STATUS_META,
} from '@/lib/constants';
import { daysUntil, formatDateTime, formatDisplayDate, formatINR } from '@/lib/utils';

const PIE_COLORS = ['#10b981', '#f43f5e', '#f59e0b'];

export function DashboardPage() {
  const navigate = useNavigate();
  const state = useTenderStore();
  const { settings, activeRole, activityLog } = state;

  const kpis = useMemo(() => computeDashboardKPIs(state), [state]);
  const activeTenders = useMemo(() => getActiveTenders(state), [state]);

  const stageChartData = useMemo(() => {
    const counts = new Map<string, { stage: string; count: number; valueCr: number }>();
    for (const t of activeTenders) {
      const label = TENDER_STATUS_META[t.status]?.label || t.status;
      const cur = counts.get(label) || { stage: label, count: 0, valueCr: 0 };
      cur.count += 1;
      cur.valueCr = Number((cur.valueCr + t.estimatedValue / 1e7).toFixed(2));
      counts.set(label, cur);
    }
    return Array.from(counts.values());
  }, [activeTenders]);

  const eligibilityPieData = useMemo(
    () => [
      { name: 'Yes', value: kpis.readiness.answeredYes },
      { name: 'No (Gap)', value: kpis.readiness.answeredNo },
      { name: 'Unknown', value: kpis.readiness.answeredUnknown },
    ],
    [kpis.readiness]
  );

  const upcomingDeadlines = useMemo(() => {
    return activeTenders
      .filter((t) => !['submitted_demo', 'awarded_demo', 'closed', 'no_bid'].includes(t.status))
      .sort((a, b) => a.closingDate.localeCompare(b.closingDate))
      .slice(0, 6);
  }, [activeTenders]);

  const statCards = [
    {
      label: 'Open Tenders',
      value: kpis.openTendersCount,
      sub: `Pipeline: ${formatINR(kpis.pipelineValue, true)}`,
      icon: FileText,
      accent: 'text-sky-600 bg-sky-50 dark:bg-sky-950/60 dark:text-sky-400',
      onClick: () => navigate('/tenders?status=open'),
    },
    {
      label: `Due Dates (≤ ${settings.notifications.deadlineAlertDays}d)`,
      value: kpis.dueSoonCount,
      sub: kpis.overdueCount > 0 ? `${kpis.overdueCount} overdue tender(s)` : 'No overdue open tenders',
      icon: CalendarClock,
      accent: 'text-amber-600 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-400',
      onClick: () => navigate('/tenders?status=due_soon'),
    },
    {
      label: 'Readiness Score',
      value: `${kpis.readiness.completionPercent}%`,
      sub: `${kpis.readiness.answeredUnknown} unknown check(s) flagged`,
      icon: CheckSquare,
      accent: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400',
      onClick: () => navigate('/eligibility'),
    },
    {
      label: 'Missing / Flagged Docs',
      value: kpis.missingDocsCount,
      sub: `${kpis.expiringDocsCount} expiring within ${settings.notifications.expiryAlertDays}d`,
      icon: FolderOpen,
      accent: 'text-rose-600 bg-rose-50 dark:bg-rose-950/60 dark:text-rose-400',
      onClick: () => navigate('/documents'),
    },
    {
      label: 'Reviewed Bids',
      value: kpis.reviewedBidsCount,
      sub: `${kpis.pendingReviewsCount} pending review(s)`,
      icon: ClipboardCheck,
      accent: 'text-purple-600 bg-purple-50 dark:bg-purple-950/60 dark:text-purple-400',
      onClick: () => navigate('/reviews'),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tender Command Dashboard"
        subtitle={`Welcome to ${settings.businessProfile.productName} • Viewing as ${ROLE_LABELS[activeRole]} (${settings.activeBranchFilter === 'all' ? 'All Tamil Nadu Branches' : 'Filtered Branch'})`}
        badge={<SimulatedBadge label="Local browser demo" />}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => navigate('/requirements')}>
              <Sparkles className="h-3.5 w-3.5 text-amber-500" /> Analyze Clause
            </Button>
            <Button variant="amber" size="sm" onClick={() => navigate('/tenders')}>
              <Plus className="h-3.5 w-3.5" /> New Tender
            </Button>
          </>
        }
      />

      {/* KPI Row — All clickable & computed live from store */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {statCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              onClick={kpi.onClick}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-left shadow-xs transition-all hover:border-amber-400 hover:shadow-md dark:border-slate-800 dark:bg-navy-900 dark:hover:border-amber-500/70 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {kpi.label}
                </span>
                <span className={`rounded-lg p-1.5 ${kpi.accent}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {kpi.value}
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span className="truncate">{kpi.sub}</span>
                <ArrowRight className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 text-amber-500" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-4 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Tender Pipeline by Stage
              </h2>
              <p className="text-[11px] text-slate-500">Live count from stored Tender Registry records</p>
            </div>
            <Button variant="ghost" size="xs" onClick={() => navigate('/reports')}>
              Full Reports <ArrowRight className="h-3 w-3" />
            </Button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stageChartData} margin={{ top: 8, right: 8, left: -16, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                <XAxis dataKey="stage" tick={{ fontSize: 10, fill: '#64748b' }} angle={-18} textAnchor="end" interval={0} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0a1628',
                    borderColor: '#1f4070',
                    color: '#fff',
                    fontSize: '12px',
                    borderRadius: '8px',
                  }}
                />
                <Bar dataKey="count" name="Tenders" fill="#f59e0b" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4 flex flex-col">
          <div className="mb-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Eligibility Breakdown
            </h2>
            <p className="text-[11px] text-slate-500">Completion tracking only (not legal opinion)</p>
          </div>
          <div className="h-48 w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={eligibilityPieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={72}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {eligibilityPieData.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0a1628',
                    borderColor: '#1f4070',
                    color: '#fff',
                    fontSize: '12px',
                    borderRadius: '8px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-lg bg-emerald-50 py-1.5 dark:bg-emerald-950/40">
              <div className="font-bold text-emerald-700 dark:text-emerald-400">{kpis.readiness.answeredYes}</div>
              <div className="text-[10px] text-slate-500">Yes</div>
            </div>
            <div className="rounded-lg bg-rose-50 py-1.5 dark:bg-rose-950/40">
              <div className="font-bold text-rose-700 dark:text-rose-400">{kpis.readiness.answeredNo}</div>
              <div className="text-[10px] text-slate-500">No</div>
            </div>
            <div className="rounded-lg bg-amber-50 py-1.5 dark:bg-amber-950/40">
              <div className="font-bold text-amber-700 dark:text-amber-400">{kpis.readiness.answeredUnknown}</div>
              <div className="text-[10px] text-slate-500">Unknown</div>
            </div>
          </div>
        </Card>
      </div>

      {/* Upcoming Deadlines + Recent Activity */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-4 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Upcoming Closing Deadlines
            </h2>
            <Button variant="ghost" size="xs" onClick={() => navigate('/tenders')}>
              View All <ArrowRight className="h-3 w-3" />
            </Button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {upcomingDeadlines.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">No open tender deadlines match current filter.</p>
            ) : (
              upcomingDeadlines.map((t) => {
                const du = daysUntil(t.closingDate);
                const pm = PRIORITY_META[t.priority];
                return (
                  <button
                    key={t.id}
                    onClick={() => navigate(`/tenders/${t.id}`)}
                    className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:bg-slate-50/80 dark:hover:bg-navy-800/40 px-1 rounded-lg transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-navy-900 dark:text-amber-400">
                          {t.referenceId}
                        </span>
                        <Badge className={cnBadge(pm.badgeClass)}>{pm.label}</Badge>
                      </div>
                      <div className="truncate text-xs font-medium text-slate-800 dark:text-slate-200 mt-0.5">
                        {t.title}
                      </div>
                      <div className="text-[11px] text-slate-500">{t.authorityAlias} • {formatINR(t.estimatedValue, true)}</div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        {formatDisplayDate(t.closingDate, settings.dateFormat)}
                      </div>
                      <div
                        className={`text-[10px] font-bold ${
                          du !== null && du < 0
                            ? 'text-rose-600'
                            : du !== null && du <= 5
                              ? 'text-amber-600'
                              : 'text-slate-400'
                        }`}
                      >
                        {du !== null ? (du < 0 ? `${Math.abs(du)}d overdue` : `${du}d remaining`) : '—'}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </Card>

        <Card className="p-4 flex flex-col">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Recent Activity</h2>
            <span className="text-[10px] text-slate-400">Append-only audit</span>
          </div>
          <div className="space-y-3 overflow-y-auto max-h-72 pr-1">
            {activityLog.slice(0, 8).map((a) => (
              <div key={a.id} className="border-l-2 border-amber-500/60 pl-2.5 text-xs">
                <div className="font-medium text-slate-800 dark:text-slate-200 leading-snug">
                  {a.summary}
                </div>
                <div className="mt-0.5 text-[10px] text-slate-400">
                  {a.actorName} • {formatDateTime(a.timestamp)}
                </div>
              </div>
            ))}
          </div>
          {kpis.pendingRequirementsCount > 0 && (
            <button
              onClick={() => navigate('/requirements')}
              className="mt-auto pt-3 flex items-center gap-2 text-left text-[11px] font-semibold text-amber-700 hover:text-amber-600 dark:text-amber-400 cursor-pointer"
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {kpis.pendingRequirementsCount} requirement(s) await human approval
            </button>
          )}
        </Card>
      </div>
    </div>
  );
}

function cnBadge(base: string) {
  return `${base} text-[9px] px-1.5 py-0`;
}
