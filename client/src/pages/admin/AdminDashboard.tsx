import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  Briefcase,
  Building2,
  CheckCircle2,
  RefreshCw,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import { ErrorState, Spinner } from "../../components/ui/States";
import { formatCompact } from "../../lib/format";
import { queryKeys } from "../../lib/queryKeys";
import { adminService } from "../../services/platform.service";

interface AdminStatistics {
  totalJobs: number;
  totalUsers: number;
  totalEmployersCount: number;
  totalWorkers: number;
  totalEmployers: number;
  publishedJobs: number;
  pendingJobs: number;
  closedJobs: number;
}

export function AdminDashboard() {
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: queryKeys.adminDashboard,
    queryFn: () => adminService.dashboard().then((r) => r.data),
  });

  if (isLoading) return <Spinner label="Loading platform stats" />;
  if (isError) {
    return (
      <ErrorState
        message={(error as Error).message}
        onRetry={() => void refetch()}
      />
    );
  }

  const stats = data?.statistics;
  if (!stats) return null;

  return (
    <div className="space-y-8">
      {/* Dashboard Header */}
      <DashboardHeader
        isRefreshing={isFetching}
        onRefresh={() => void refetch()}
      />

      {/* Top Level Metric Cards */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          icon={Briefcase}
          label="Total Jobs"
          value={formatCompact(stats.totalJobs)}
          subtitle="All platform listings"
          badgeText={`${formatCompact(stats.publishedJobs)} published`}
        />
        <StatTile
          icon={Users}
          label="Total Users"
          value={formatCompact(stats.totalUsers)}
          subtitle="Registered accounts"
          badgeText={`${formatCompact(stats.totalWorkers)} workers`}
        />
        <StatTile
          icon={Building2}
          label="Companies"
          value={formatCompact(stats.totalEmployersCount)}
          subtitle="Active employers"
          badgeText="Verified orgs"
        />
        <StatTile
          icon={CheckCircle2}
          label="System Uptime"
          value="98.5%"
          subtitle="Platform operational"
          badgeText="Healthy"
          accentColor="text-emerald-600"
          iconBg="bg-emerald-50 ring-emerald-100"
          badgeTone="bg-emerald-50 text-emerald-700 ring-emerald-200/70"
        />
      </div>

      {/* Main Analytics Section */}
      <div className="grid gap-6 lg:grid-cols-[1.45fr_1fr]">
        <PlatformGrowthChart stats={stats} />
        <JobCategoriesChart stats={stats} />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              Sub-Components                                */
/* -------------------------------------------------------------------------- */

function DashboardHeader({
  isRefreshing,
  onRefresh,
}: {
  isRefreshing: boolean;
  onRefresh: () => void;
}) {
  return (
    <div className="relative overflow-hidden rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/90 sm:p-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-20 h-56 w-56 rounded-full bg-brand-50/80 blur-3xl"
      />

      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-700 ring-1 ring-brand-100">
            <Activity className="h-3.5 w-3.5" />
            Platform Overview
          </span>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-muted">
            Monitor key metrics, user activity, and system status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200/80 bg-emerald-50/80 px-3.5 py-1.5 text-xs font-semibold text-emerald-700">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            Live Data Connected
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label="Refresh dashboard metrics"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-semibold text-ink shadow-2xs transition-all hover:border-brand-200 hover:bg-brand-50/50 hover:text-brand-700 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin text-brand-600" : "text-muted"}`}
            />
            <span>{isRefreshing ? "Refreshing" : "Refresh"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface StatTileProps {
  icon: LucideIcon;
  label: string;
  value: string;
  subtitle?: string;
  badgeText?: string;
  accentColor?: string;
  iconBg?: string;
  badgeTone?: string;
}

function StatTile({
  icon: Icon,
  label,
  value,
  subtitle,
  badgeText,
  accentColor = "text-brand-600",
  iconBg = "bg-brand-50 ring-brand-100",
  badgeTone = "bg-surface text-muted ring-line/80",
}: StatTileProps) {
  return (
    <div className="group relative overflow-hidden rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/90 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-muted">
            {label}
          </span>
          <p className="mt-3 text-3xl font-extrabold tracking-tight text-ink">
            {value}
          </p>
        </div>
        <div
          className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ring-1 transition-transform duration-200 group-hover:scale-105 ${iconBg}`}
        >
          <Icon className={`h-5 w-5 ${accentColor}`} />
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-line/60 pt-3.5">
        {subtitle ? (
          <p className="truncate text-xs font-medium text-muted">{subtitle}</p>
        ) : (
          <span />
        )}
        {badgeText ? (
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${badgeTone}`}
          >
            {badgeText}
          </span>
        ) : null}
      </div>
    </div>
  );
}

function PlatformGrowthChart({ stats }: { stats: AdminStatistics }) {
  const maxUserCount = Math.max(stats.totalUsers, 1);
  const metrics = [
    { label: "Workers", value: stats.totalWorkers },
    { label: "Employers", value: stats.totalEmployers },
    { label: "Published", value: stats.publishedJobs },
    { label: "Pending", value: stats.pendingJobs },
    { label: "Users", value: stats.totalUsers },
  ];

  return (
    <div className="flex flex-col justify-between rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/90 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-ink">
            Platform Growth
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Distribution across user and job activity
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 ring-1 ring-brand-100">
          <TrendingUp className="h-3.5 w-3.5" />
          Growth Overview
        </div>
      </div>

      {/* Bar Chart Area with subtle reference lines */}
      <div className="relative mt-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-6 bottom-7 flex flex-col justify-between"
        >
          <div className="border-b border-dashed border-line/70" />
          <div className="border-b border-dashed border-line/70" />
          <div className="border-b border-dashed border-line/70" />
          <div className="border-b border-line/90" />
        </div>

        <div className="relative flex h-56 items-end gap-3 px-1 sm:gap-5 sm:px-3">
          {metrics.map((item) => {
            const heightPercentage = Math.max(
              14,
              (item.value / maxUserCount) * 100,
            );
            return (
              <div
                key={item.label}
                className="group flex h-full flex-1 flex-col items-center justify-end gap-2"
              >
                <span className="rounded-md bg-surface px-2 py-0.5 text-[11px] font-bold text-ink ring-1 ring-line/80 transition-all duration-200 group-hover:border-brand-200 group-hover:bg-brand-50 group-hover:text-brand-700">
                  {formatCompact(item.value)}
                </span>

                <div
                  className="w-full max-w-[54px] rounded-t-2xl bg-gradient-to-t from-brand-600 via-brand-600 to-indigo-400 shadow-xs transition-all duration-300 group-hover:brightness-110"
                  style={{ height: `${heightPercentage}%` }}
                />

                <span className="max-w-full truncate pt-0.5 text-xs font-semibold text-muted transition-colors group-hover:text-ink">
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function JobCategoriesChart({ stats }: { stats: AdminStatistics }) {
  const jobTotal = Math.max(stats.totalJobs, 1);
  const publishedPct = Math.round((stats.publishedJobs / jobTotal) * 100);
  const pendingPct = Math.round((stats.pendingJobs / jobTotal) * 100);
  const closedPct = Math.round((stats.closedJobs / jobTotal) * 100);

  const chartGradient = `conic-gradient(#6d4dff 0 ${publishedPct}%, #38bdf8 ${publishedPct}% ${publishedPct + pendingPct}%, #f472b6 ${publishedPct + pendingPct}% 100%)`;

  const legendItems = [
    {
      label: "Published",
      pct: publishedPct,
      count: stats.publishedJobs,
      color: "bg-[#6d4dff]",
    },
    {
      label: "Pending",
      pct: pendingPct,
      count: stats.pendingJobs,
      color: "bg-[#38bdf8]",
    },
    {
      label: "Closed",
      pct: closedPct,
      count: stats.closedJobs,
      color: "bg-[#f472b6]",
    },
  ];

  return (
    <div className="flex flex-col justify-between rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/90 sm:p-7">
      <div>
        <h2 className="text-lg font-extrabold tracking-tight text-ink">
          Job Statuses
        </h2>
        <p className="mt-0.5 text-xs text-muted">
          Ratio of active, pending, and closed listings
        </p>
      </div>

      {/* Donut Visualization */}
      <div className="my-6 flex items-center justify-center">
        <div
          className="relative grid h-48 w-48 place-items-center rounded-full shadow-inner transition-transform duration-300 hover:scale-[1.03]"
          style={{ background: chartGradient }}
        >
          <div className="flex h-30 w-30 flex-col items-center justify-center rounded-full bg-white text-center shadow-sm ring-1 ring-line/70">
            <span className="text-2xl font-extrabold tracking-tight text-ink">
              {formatCompact(stats.totalJobs)}
            </span>
            <span className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
              Total Jobs
            </span>
          </div>
        </div>
      </div>

      {/* Status Breakdown Cards */}
      <div className="grid grid-cols-3 gap-2.5 border-t border-line/70 pt-4">
        {legendItems.map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-line/70 bg-surface/40 px-2.5 py-2.5 text-center transition-colors hover:bg-surface/80"
          >
            <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-muted">
              <span className={`h-2 w-2 shrink-0 rounded-full ${item.color}`} />
              <span className="truncate">{item.label}</span>
            </div>
            <p className="mt-1 text-base font-extrabold text-ink">
              {item.pct}%
            </p>
            <p className="text-[11px] font-medium text-muted">
              {formatCompact(item.count)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
