import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import {
  AlertTriangle,
  ArrowUpRight,
  Briefcase,
  Building2,
  FileText,
  Info,
  OctagonAlert,
  RefreshCw,
  Users,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Select } from "../../components/ui/Input";
import { ErrorState, Spinner } from "../../components/ui/States";
import { superAdminNav } from "../../config/superAdminNav";
import { cn } from "../../lib/cn";
import { formatCompact, timeAgo, titleCase } from "../../lib/format";
import { superAdminKeys, superAdminService } from "../../services/superAdmin.service";
import { useAuthStore } from "../../store/authStore";
import type { OverviewInsight, SeriesPoint, Trend } from "../../types/superAdmin";

const RANGES = [
  { days: 7, label: "Last 7 days" },
  { days: 30, label: "Last 30 days" },
  { days: 90, label: "Last 90 days" },
];

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
};

const pct = ({ current, previous }: Trend) => {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
};

const dayLabel = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

const levelStyle: Record<OverviewInsight["level"], { icon: typeof Info; box: string }> = {
  critical: { icon: OctagonAlert, box: "bg-rose-50 text-rose-700" },
  warning: { icon: AlertTriangle, box: "bg-amber-50 text-amber-700" },
  info: { icon: Info, box: "bg-brand-50 text-brand-700" },
};

export function SuperAdminOverview() {
  const me = useAuthStore((s) => s.user);
  const [days, setDays] = useState(30);

  const overview = useQuery({
    queryKey: superAdminKeys.overview(days),
    queryFn: () => superAdminService.overview(days).then((r) => r.data),
    refetchInterval: 30_000,
    placeholderData: keepPreviousData,
  });

  if (overview.isLoading) return <Spinner label="Loading platform analytics" />;
  if (overview.isError || !overview.data) {
    return (
      <ErrorState
        message={(overview.error as Error | null)?.message ?? "Unable to load analytics."}
        onRetry={() => void overview.refetch()}
      />
    );
  }

  const data = overview.data;
  const { totals, breakdowns } = data;
  const today = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const roleRows = [
    { label: "Workers", count: breakdowns.usersByRole.worker ?? 0, color: "bg-brand-500" },
    { label: "Employers", count: breakdowns.usersByRole.employer ?? 0, color: "bg-sky-400" },
    { label: "Admins", count: breakdowns.usersByRole.admin ?? 0, color: "bg-pink-400" },
    { label: "Super admins", count: breakdowns.usersByRole.superAdmin ?? 0, color: "bg-amber-400" },
  ];
  const employerRows = (["verified", "pending", "suspended", "rejected"] as const).map((status, i) => ({
    label: titleCase(status),
    count: breakdowns.employersByVerification[status] ?? 0,
    color: ["bg-emerald-500", "bg-amber-400", "bg-rose-400", "bg-slate-400"][i],
  }));
  const jobRows = (["published", "pending", "draft", "closed", "expired", "rejected"] as const).map(
    (status, i) => ({
      label: titleCase(status),
      count: breakdowns.jobsByStatus[status] ?? 0,
      color: ["bg-emerald-500", "bg-amber-400", "bg-slate-400", "bg-sky-400", "bg-orange-400", "bg-rose-400"][i],
    }),
  );
  const categoryRows = breakdowns.topCategories.map((c) => ({
    label: c.name,
    count: c.count,
    color: "bg-brand-500",
  }));

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {/* Clean Flat Header */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-ink">
            {greeting()}, {me?.fullName?.split(" ")[0] ?? "Super Admin"}
          </h1>
          <p className="mt-0.5 text-sm text-muted">Full control. A safer and stronger platform.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <p className="hidden text-sm text-muted sm:block">{today}</p>
          <Select
            className="w-40 px-3 py-1.5"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            aria-label="Time range"
          >
            {RANGES.map((range) => (
              <option key={range.days} value={range.days}>
                {range.label}
              </option>
            ))}
          </Select>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void overview.refetch()}
            disabled={overview.isFetching}
            aria-label="Refresh data"
          >
            <RefreshCw className={cn("h-4 w-4", overview.isFetching && "animate-spin")} />
          </Button>
        </div>
      </header>

      {/* Card 1: Unified KPI Strip */}
      <section className="grid gap-px overflow-hidden rounded-3xl bg-line/80 shadow-sm ring-1 ring-line/90 sm:grid-cols-2 xl:grid-cols-4">
        <Tile
          icon={Users}
          label="Total Users"
          value={formatCompact(totals.users)}
          trend={data.trends.users}
          days={days}
        />
        <Tile
          icon={Building2}
          label="Employers"
          value={formatCompact(totals.employers)}
          hint={`${breakdowns.employersByVerification.pending ?? 0} pending verification`}
        />
        <Tile
          icon={Briefcase}
          label="Published Jobs"
          value={formatCompact(totals.publishedJobs)}
          trend={data.trends.jobs}
          days={days}
        />
        <Tile
          icon={FileText}
          label="Applications"
          value={formatCompact(totals.applications)}
          trend={data.trends.applications}
          days={days}
        />
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-[1.6fr_1fr]">
        {/* Card 2: Unified Analytics Panel (Activity Chart + 2x2 Breakdowns) */}
        <section className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-line/90">
          <div className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-bold text-ink">Platform Activity</h2>
              <div className="flex flex-wrap gap-5 text-xs text-muted">
                <Legend color="#6d4dff" label="New users" />
                <Legend color="#38bdf8" label="New jobs" />
                <Legend color="#f472b6" label="Applications" />
              </div>
            </div>
            <LineChart
              series={[
                { name: "New users", color: "#6d4dff", points: data.series.users },
                { name: "New jobs", color: "#38bdf8", points: data.series.jobs },
                { name: "Applications", color: "#f472b6", points: data.series.applications },
              ]}
            />
            <p className="mt-2 text-xs text-muted">
              Daily creation counts (UTC). Updated {timeAgo(data.generatedAt)}, refreshes every 30 seconds.
            </p>
          </div>

          <div className="grid gap-px border-t border-line/80 bg-line/80 md:grid-cols-2">
            <BarSection title="Users by role" rows={roleRows} />
            <BarSection title="Employer verification" rows={employerRows} />
            <BarSection title="Jobs by status" rows={jobRows} />
            <BarSection
              title="Top categories (published jobs)"
              rows={categoryRows}
              empty="No published jobs yet."
            />
          </div>
        </section>

        {/* Card 3: Unified Operations Sidebar */}
        <aside className="divide-y divide-line/80 overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-line/90">
          <section className="p-5 sm:p-6">
            <h2 className="font-bold text-ink">Needs attention</h2>
            <ul className="mt-3 space-y-1">
              {data.insights.map((insight) => {
                const style = levelStyle[insight.level];
                return (
                  <li key={insight.id}>
                    <Link
                      to={insight.to}
                      className="-mx-2 flex items-start gap-3 rounded-xl px-2.5 py-2.5 transition hover:bg-brand-50/60"
                    >
                      <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl", style.box)}>
                        <style.icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-ink">{insight.title}</span>
                        <span className="block text-xs text-muted">{insight.detail}</span>
                      </span>
                      <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-muted" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-ink">Recent activity</h2>
              <Link
                to="/super-admin/audit-logs"
                className="text-xs font-semibold text-brand-700 hover:underline"
              >
                View all
              </Link>
            </div>
            {data.recentActivity.length === 0 ? (
              <p className="mt-4 text-sm text-muted">No administrative actions recorded yet.</p>
            ) : (
              <ul className="mt-4 space-y-3.5">
                {data.recentActivity.map((log) => (
                  <li key={log._id} className="flex gap-3">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500" />
                    <div className="min-w-0">
                      <p className="text-sm">
                        <span className="font-semibold text-ink">{log.actorName}</span>{" "}
                        <span className="text-muted">{log.summary}</span>
                      </p>
                      <p className="text-xs text-muted">{timeAgo(log.createdAt)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="p-5 sm:p-6">
            <h2 className="font-bold text-ink">Quick Actions</h2>
            <div className="mt-3 space-y-1">
              {superAdminNav
                .filter((item) => item.key !== "overview")
                .map((item) => (
                  <Link
                    key={item.key}
                    to={item.to}
                    className="-mx-2 flex items-center gap-3 rounded-xl px-2.5 py-2.5 transition hover:bg-brand-50/60"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                      <item.icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-ink">{item.label}</span>
                      <span className="block truncate text-xs text-muted">{item.description}</span>
                    </span>
                    {item.ready ? (
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-muted" />
                    ) : (
                      <Badge tone="amber">In Progress</Badge>
                    )}
                  </Link>
                ))}
            </div>
          </section>
        </aside>
      </div>
    </motion.div>
  );
}

function Tile({
  icon: Icon,
  label,
  value,
  trend,
  days,
  hint,
}: {
  icon: typeof Users;
  label: string;
  value: string;
  trend?: Trend;
  days?: number;
  hint?: string;
}) {
  const delta = trend ? pct(trend) : undefined;
  return (
    <div className="bg-white p-5 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted">{label}</p>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-3 text-3xl font-extrabold tracking-tight text-ink">{value}</p>
      {delta !== undefined && trend ? (
        <p className={cn("mt-1 text-xs font-semibold", delta >= 0 ? "text-emerald-600" : "text-rose-500")}>
          {delta >= 0 ? "+" : ""}
          {delta}% · {trend.current} new vs {trend.previous} in previous {days} days
        </p>
      ) : (
        <p className="mt-1 text-xs font-semibold text-muted">{hint}</p>
      )}
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-2">
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}

function BarSection({
  title,
  rows,
  empty = "No data yet.",
}: {
  title: string;
  rows: { label: string; count: number; color: string }[];
  empty?: string;
}) {
  const max = Math.max(1, ...rows.map((row) => row.count));
  const hasData = rows.some((row) => row.count > 0);

  return (
    <div className="bg-white p-5 sm:p-6">
      <h2 className="font-bold text-ink">{title}</h2>
      {!hasData ? (
        <p className="mt-4 text-sm text-muted">{empty}</p>
      ) : (
        <div className="mt-4 space-y-3">
          {rows.map((row) => (
            <div key={row.label}>
              <div className="flex justify-between gap-3 text-sm">
                <span className="truncate text-muted">{row.label}</span>
                <span className="font-semibold tabular-nums text-ink">{row.count}</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface">
                <div
                  className={cn("h-full rounded-full", row.color)}
                  style={{ width: `${row.count ? Math.max(3, (row.count / max) * 100) : 0}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface ChartSeries {
  name: string;
  color: string;
  points: SeriesPoint[];
}

function LineChart({ series }: { series: ChartSeries[] }) {
  const W = 600;
  const H = 220;
  const pad = { l: 30, r: 12, t: 12, b: 28 };
  const count = series[0]?.points.length ?? 0;
  const max = Math.max(4, ...series.flatMap((s) => s.points.map((p) => p.value)));
  const x = (i: number) => pad.l + (count <= 1 ? 0 : (i / (count - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(max * t));
  const step = Math.max(1, Math.ceil(count / 6));
  const line = (points: SeriesPoint[]) =>
    points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(p.value)}`).join(" ");

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="mt-3 w-full"
      role="img"
      aria-label={`${series.map((s) => s.name).join(", ")} over time`}
    >
      {ticks.map((tick, i) => (
        <g key={i}>
          <line x1={pad.l} x2={W - pad.r} y1={y(tick)} y2={y(tick)} stroke="#ece8f8" />
          <text x={pad.l - 6} y={y(tick) + 3} textAnchor="end" fontSize="10" fill="#6b6785">
            {tick}
          </text>
        </g>
      ))}
      {series.map((s) => (
        <g key={s.name}>
          <path d={line(s.points)} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" />
          {count <= 31
            ? s.points.map((p, i) => (
                <circle key={i} cx={x(i)} cy={y(p.value)} r="3" fill="#fff" stroke={s.color} strokeWidth="2">
                  <title>{`${s.name}: ${p.value} (${dayLabel(p.date)})`}</title>
                </circle>
              ))
            : null}
        </g>
      ))}
      {series[0]?.points.map((p, i) =>
        i % step === 0 ? (
          <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="#6b6785">
            {dayLabel(p.date)}
          </text>
        ) : null,
      )}
    </svg>
  );
}
