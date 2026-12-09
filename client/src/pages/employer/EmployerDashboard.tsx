import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowUpRight,
  Briefcase,
  Building2,
  Clock,
  Eye,
  FileText,
  Globe,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { EmptyState, Spinner } from "../../components/ui/States";
import { findMyEmployer } from "../../lib/employer";
import { formatDate, titleCase } from "../../lib/format";
import { queryKeys } from "../../lib/queryKeys";
import { catalogService, jobsService } from "../../services/jobs.service";
import { useAuthStore } from "../../store/authStore";
import type { Job } from "../../types/models";

export function EmployerDashboard() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [error, setError] = useState("");

  const employers = useQuery({
    queryKey: queryKeys.employers,
    queryFn: () => catalogService.employers().then((r) => r.data ?? []),
  });

  const company = findMyEmployer(employers.data ?? [], user?._id);
  const verified = company?.verificationStatus === "verified";

  const jobs = useQuery({
    queryKey: queryKeys.employerJobs(company?._id ?? "none"),
    enabled: Boolean(company?._id),
    queryFn: () =>
      jobsService.byCompany(company!._id).then((r) => r.data ?? []),
  });

  const changeStatus = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: "published" | "closed";
    }) => jobsService.updateStatus(id, status),
    onSuccess: () => {
      setError("");
      void queryClient.invalidateQueries({ queryKey: ["job"] });
      return queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: (err: Error) => setError(err.message),
  });

  const list = jobs.data ?? [];
  const active = list.filter((job) => job.status === "published").length;
  const drafts = list.filter((j) => j.status === "draft").length;
  const views = list.reduce((sum, job) => sum + (job.viewCount ?? 0), 0);

  const postButton = verified ? (
    <Link to="/employer/jobs/new">
      <Button className="group gap-2 shadow-sm transition-all duration-150">
        <Plus className="h-4 w-4 transition-transform duration-150 group-hover:rotate-90" />
        Post a Job
      </Button>
    </Link>
  ) : (
    <Button
      disabled
      title="Your employer account must be verified first"
      className="gap-2"
    >
      <Plus className="h-4 w-4" />
      Post a Job
    </Button>
  );

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Header Card */}
      <header className="relative overflow-hidden rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/90 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-60 w-60 rounded-full bg-brand-50/80 blur-3xl"
        />

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-700 ring-1 ring-brand-100">
                <Building2 className="h-3.5 w-3.5" />
                Employer Workspace
              </span>

              {company ? (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${
                    verified
                      ? "border-emerald-200/80 bg-emerald-50/80 text-emerald-700 ring-emerald-200/70"
                      : "border-amber-200/80 bg-amber-50/80 text-amber-800 ring-amber-200/70"
                  }`}
                >
                  {verified ? (
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Clock className="h-3.5 w-3.5 text-amber-600" />
                  )}
                  {titleCase(company.verificationStatus)}
                </span>
              ) : null}
            </div>

            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Welcome back, {user?.fullName?.split(" ")[0] ?? "Employer"}!
            </h1>
            <p className="mt-1 text-sm text-muted">
              {company
                ? `${company.name} · Manage your active roles, drafts, and candidate pipeline.`
                : "Here’s your company performance overview."}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-3">{postButton}</div>
        </div>
      </header>

      {/* Verification Warning Alert */}
      {!employers.isLoading && !verified ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-amber-200/90 bg-amber-50/90 p-4 text-sm leading-relaxed text-amber-950 shadow-2xs"
        >
          <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700">
            <ShieldAlert className="h-4 w-4" />
          </div>
          <div>
            <p className="font-bold">Account Pending Verification</p>
            <p className="mt-0.5 text-xs leading-relaxed text-amber-900">
              Employers must be verified by an admin before they can post, edit,
              or publish job listings.
            </p>
          </div>
        </div>
      ) : null}

      {/* Error Alert */}
      {error ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-700"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
            className="rounded-lg p-1 text-rose-500 transition-colors hover:bg-rose-100 hover:text-rose-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {/* Metrics Grid */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          icon={Briefcase}
          label="Active Jobs"
          value={active}
          subtitle="Published & receiving candidates"
          badgeText="Live"
          accentColor="text-emerald-600"
          iconBg="bg-emerald-50 ring-emerald-100"
          badgeTone="bg-emerald-50 text-emerald-700 ring-emerald-200/70"
        />
        <Metric
          icon={FileText}
          label="Total Listings"
          value={list.length}
          subtitle="All created job posts"
          badgeText="All time"
        />
        <Metric
          icon={Users}
          label="Draft Listings"
          value={drafts}
          subtitle="Saved & awaiting publish"
          badgeText="Unpublished"
        />
        <Metric
          icon={Eye}
          label="Total Job Views"
          value={views}
          subtitle="Candidate listing impressions"
          badgeText="Reach"
        />
      </div>

      {/* Recent Job Listings Section */}
      <section className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-line/90">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line/80 bg-surface/35 px-6 py-5 sm:px-8">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-extrabold tracking-tight text-ink">
                Recent Job Listings
              </h2>
              <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-700 ring-1 ring-brand-100">
                {list.length}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-muted">
              Manage and monitor your organization&apos;s open positions
            </p>
          </div>

          <Link
            to="/employer/applicants"
            className="group inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-bold text-brand-700 shadow-2xs transition-all hover:border-brand-200 hover:bg-brand-50"
          >
            <span>View all applicants</span>
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </div>

        {jobs.isLoading ? (
          <div className="py-14">
            <Spinner label="Loading listings..." />
          </div>
        ) : list.length === 0 ? (
          <div className="px-6 py-12 sm:px-8">
            <EmptyState
              title="No jobs posted yet"
              description="Create your first listing to start receiving qualified candidate applications."
              action={postButton}
            />
          </div>
        ) : (
          <>
            <div className="divide-y divide-line/70">
              {list.slice(0, 6).map((job) => (
                <JobRow
                  key={job._id}
                  job={job}
                  canManage={verified}
                  busy={changeStatus.isPending}
                  isUpdating={
                    changeStatus.isPending &&
                    changeStatus.variables?.id === job._id
                  }
                  onStatus={(status) =>
                    changeStatus.mutate({ id: job._id, status })
                  }
                />
              ))}
            </div>

            {list.length > 6 ? (
              <div className="flex items-center justify-between border-t border-line/70 bg-surface/35 px-6 py-3.5 text-xs text-muted sm:px-8">
                <span>
                  Showing <span className="font-bold text-ink">6</span> most
                  recent of{" "}
                  <span className="font-bold text-ink">{list.length}</span>{" "}
                  listings
                </span>
                <Link
                  to="/employer/applicants"
                  className="font-bold text-brand-700 hover:underline"
                >
                  Review applicants →
                </Link>
              </div>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                         Metric Card Component                              */
/* -------------------------------------------------------------------------- */

function Metric({
  icon: Icon,
  label,
  value,
  subtitle,
  badgeText,
  accentColor = "text-brand-700",
  iconBg = "bg-brand-50 ring-brand-100",
  badgeTone = "bg-surface text-muted ring-line/80",
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  subtitle?: string;
  badgeText?: string;
  accentColor?: string;
  iconBg?: string;
  badgeTone?: string;
}) {
  return (
    <div className="group relative overflow-hidden rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/90 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-muted">
            {label}
          </p>
          <p className="mt-3 text-3xl font-extrabold tracking-tight text-ink">
            {value.toLocaleString()}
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

/* -------------------------------------------------------------------------- */
/*                         Job Row Component                                  */
/* -------------------------------------------------------------------------- */

function JobRow({
  job,
  canManage,
  busy,
  isUpdating = false,
  onStatus,
}: {
  job: Job;
  canManage: boolean;
  busy: boolean;
  isUpdating?: boolean;
  onStatus: (status: "published" | "closed") => void;
}) {
  const canPublish =
    canManage &&
    (job.status === "draft" ||
      job.status === "closed" ||
      job.status === "expired");
  const canClose = canManage && job.status === "published";

  return (
    <div className="group flex flex-col gap-4 px-6 py-4.5 transition-colors duration-150 hover:bg-surface/45 sm:flex-row sm:items-center sm:justify-between sm:px-8">
      <div className="flex min-w-0 items-start gap-3.5 pr-2">
        <div className="mt-0.5 hidden h-10 w-10 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-brand-100 sm:grid">
          <Briefcase className="h-4 w-4" />
        </div>

        <div className="min-w-0">
          <Link
            to={`/jobs/${job._id}`}
            className="block truncate text-sm font-extrabold text-ink transition-colors group-hover:text-brand-700 sm:text-base"
          >
            {job.title}
          </Link>

          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-muted/75" />
              Created {formatDate(job.createdAt)}
            </span>

            {job.location ? (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-muted/75" />
                {job.location}
              </span>
            ) : null}

            <span className="inline-flex items-center gap-1 font-medium text-ink/75">
              <Eye className="h-3.5 w-3.5 text-brand-700" />
              {(job.viewCount ?? 0).toLocaleString()} views
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
        <Badge
          tone={
            job.status === "published"
              ? "green"
              : job.status === "closed"
                ? "slate"
                : "amber"
          }
        >
          {titleCase(job.status)}
        </Badge>

        {canManage ? (
          <Link to={`/employer/jobs/${job._id}/edit`}>
            <Button size="sm" variant="outline" className="gap-1.5">
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
          </Link>
        ) : null}

        {canPublish ? (
          <Button
            size="sm"
            disabled={busy}
            onClick={() => onStatus("published")}
            className="gap-1.5"
          >
            {isUpdating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Globe className="h-3.5 w-3.5" />
            )}
            Publish
          </Button>
        ) : null}

        {canClose ? (
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => onStatus("closed")}
            className="gap-1.5"
          >
            {isUpdating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <XCircle className="h-3.5 w-3.5" />
            )}
            Close
          </Button>
        ) : null}
      </div>
    </div>
  );
}
