import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowUpRight,
  Briefcase,
  Calendar,
  FileText,
  Loader2,
  MapPin,
  MessageSquare,
  RefreshCw,
  Search,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Avatar } from "../../components/ui/Avatar";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Select } from "../../components/ui/Input";
import { EmptyState, ErrorState, Spinner } from "../../components/ui/States";
import { formatDate, titleCase } from "../../lib/format";
import { findMyEmployer } from "../../lib/job";
import { queryKeys } from "../../lib/queryKeys";
import {
  applicationService,
  catalogService,
  jobsService,
} from "../../services/jobs.service";
import { useAuthStore } from "../../store/authStore";
import type {
  Applicant,
  ApplicationStatus,
  Resume,
  User,
} from "../../types/models";

const statuses: ApplicationStatus[] = [
  "pending",
  "reviewing",
  "shortlisted",
  "interview",
  "accepted",
  "rejected",
];

function getApplicantData(applicantId: string | Applicant) {
  if (typeof applicantId === "string") return { user: undefined, userId: "" };
  const linkedUser =
    typeof applicantId.userId === "object"
      ? (applicantId.userId as User)
      : undefined;
  const userId =
    typeof applicantId.userId === "string"
      ? applicantId.userId
      : (linkedUser?._id ?? "");
  return { applicant: applicantId, user: linkedUser, userId };
}

export function EmployerApplicantsPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [jobId, setJobId] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | ApplicationStatus>("");
  const [searchQuery, setSearchQuery] = useState("");

  const employers = useQuery({
    queryKey: queryKeys.employers,
    queryFn: () => catalogService.employers().then((r) => r.data ?? []),
  });
  const company = findMyEmployer(employers.data ?? [], user?._id);
  const jobs = useQuery({
    queryKey: queryKeys.employerJobs(company?._id ?? "none"),
    enabled: Boolean(company?._id),
    queryFn: () =>
      jobsService.byCompany(company!._id).then((r) => r.data ?? []),
  });

  const requestedJobId = searchParams.get("jobId") ?? "";
  const selected = jobId || requestedJobId || jobs.data?.[0]?._id || "";
  const applications = useQuery({
    queryKey: queryKeys.jobApplications(selected),
    enabled: Boolean(selected),
    queryFn: () => applicationService.byJob(selected).then((r) => r.data ?? []),
  });

  const update = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ApplicationStatus }) =>
      applicationService.updateStatus(id, status),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.jobApplications(selected),
      }),
  });

  const list = useMemo(() => applications.data ?? [], [applications.data]);
  const selectedJob = jobs.data?.find((job) => job._id === selected);

const statusCounts = useMemo(() => {
  const counts: Record<ApplicationStatus, number> = {
    pending: 0,
    reviewing: 0,
    shortlisted: 0,
    interview: 0,
    accepted: 0,
    rejected: 0,
    withdrawn: 0,
  };
  for (const app of list) {
    counts[app.status] += 1;
  }
  return counts;
}, [list]);

  const filteredList = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return list.filter((app) => {
      if (statusFilter && app.status !== statusFilter) return false;
      if (needle) {
        const data = getApplicantData(app.applicantId);
        const resume =
          typeof app.resumeId === "object"
            ? (app.resumeId as Resume)
            : undefined;
        const haystack = [
          data.user?.fullName,
          data.user?.email,
          data.user?.location,
          data.applicant?.location,
          resume?.originalName,
          app.coverLetter,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [list, statusFilter, searchQuery]);

  if (employers.isLoading || jobs.isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 lg:px-8">
        <Spinner label="Loading applicants..." />
      </div>
    );
  }

  if (employers.isError || jobs.isError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <ErrorState
          message={
            employers.error?.message ??
            jobs.error?.message ??
            "Unable to load your jobs."
          }
          onRetry={() => {
            void employers.refetch();
            void jobs.refetch();
          }}
        />
      </div>
    );
  }

  const hasLocalFilters = Boolean(statusFilter || searchQuery.trim());

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Header & Job Filter Card */}
      <header className="relative overflow-hidden rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/90 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-60 w-60 rounded-full bg-brand-50/80 blur-3xl"
        />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-700 ring-1 ring-brand-100">
              <Users className="h-3.5 w-3.5" />
              Recruitment Pipeline
            </span>
            <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Candidate Applications
            </h1>
            <p className="mt-1 text-sm text-muted">
              Review applicant profiles, check attached resumes, and manage
              interview statuses.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="w-full sm:w-72">
              <label
                htmlFor="applicant-job-filter"
                className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-muted"
              >
                Filter by job listing
              </label>
              <Select
                id="applicant-job-filter"
                value={selected}
                disabled={!jobs.data?.length}
                onChange={(event) => {
                  setJobId(event.target.value);
                  setStatusFilter("");
                  setSearchQuery("");
                  setSearchParams(
                    event.target.value ? { jobId: event.target.value } : {},
                  );
                }}
              >
                {(jobs.data ?? []).map((job) => (
                  <option key={job._id} value={job._id}>
                    {job.title}
                  </option>
                ))}
              </Select>
            </div>

            {selected ? (
              <button
                type="button"
                onClick={() => void applications.refetch()}
                disabled={applications.isFetching}
                aria-label="Refresh applications"
                className="inline-flex h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-line bg-white px-3.5 text-xs font-semibold text-ink shadow-2xs transition-all hover:border-brand-200 hover:bg-brand-50/50 hover:text-brand-700 disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${applications.isFetching ? "animate-spin text-brand-600" : "text-muted"}`}
                />
                <span>Refresh</span>
              </button>
            ) : null}
          </div>
        </div>
      </header>

      {/* Selected Job Context & Pipeline Filter Bar */}
      {selectedJob ? (
        <section className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-line/90">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/80 bg-surface/35 px-5 py-4 sm:px-6">
            <div className="flex flex-wrap items-center gap-2.5 text-sm">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                <Briefcase className="h-4 w-4" />
              </span>
              <span className="font-extrabold text-ink">
                {selectedJob.title}
              </span>
              <span className="text-muted">·</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-ink ring-1 ring-line/80">
                <Users className="h-3.5 w-3.5 text-brand-600" />
                {list.length} {list.length === 1 ? "applicant" : "applicants"}
              </span>
            </div>

            <Link
              to={`/jobs/${selectedJob._id}`}
              className="group inline-flex items-center gap-1 text-xs font-bold text-brand-700 transition-colors hover:text-brand-800"
            >
              <span>View job listing</span>
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </div>

          {list.length > 0 ? (
            <div className="flex flex-col gap-3 p-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
              {/* Status Stage Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setStatusFilter("")}
                  aria-pressed={statusFilter === ""}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all ${
                    statusFilter === ""
                      ? "border-brand-600 bg-brand-600 text-white shadow-2xs"
                      : "border-line/80 bg-white text-muted hover:border-brand-200 hover:text-ink"
                  }`}
                >
                  <span>All</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[11px] font-extrabold ${
                      statusFilter === ""
                        ? "bg-white/20 text-white"
                        : "bg-surface text-ink/80"
                    }`}
                  >
                    {list.length}
                  </span>
                </button>

                {statuses.map((status) => {
                  const active = statusFilter === status;
                  return (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setStatusFilter(active ? "" : status)}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all ${
                        active
                          ? "border-brand-600 bg-brand-600 text-white shadow-2xs"
                          : "border-line/80 bg-white text-muted hover:border-brand-200 hover:text-ink"
                      }`}
                    >
                      <span>{titleCase(status)}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.2 text-[11px] font-extrabold ${
                          active
                            ? "bg-white/20 text-white"
                            : "bg-surface text-ink/80"
                        }`}
                      >
                        {statusCounts[status]}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Candidate Search */}
              <div className="relative w-full lg:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search candidates..."
                  aria-label="Search candidates"
                  className="w-full rounded-xl border border-line bg-surface/40 py-1.5 pr-8 pl-9 text-xs text-ink transition-all placeholder:text-muted/80 focus:border-brand-400 focus:bg-white focus:ring-2 focus:ring-brand-500/20 focus:outline-none"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear candidate search"
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-0.5 text-muted hover:bg-surface hover:text-ink"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Mutation Error Alert */}
      {update.isError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
          <span>{update.error.message}</span>
        </div>
      ) : null}

      {applications.isLoading ? (
        <div className="rounded-3xl bg-white py-16 shadow-sm ring-1 ring-line/90">
          <Spinner label="Loading applications..." />
        </div>
      ) : null}

      {applications.isError ? (
        <ErrorState
          message={applications.error.message}
          onRetry={() => void applications.refetch()}
        />
      ) : null}

      {/* Applications List */}
      {!applications.isLoading && !applications.isError ? (
        filteredList.length > 0 ? (
          <div className="space-y-4">
            {filteredList.map((app) => {
              const data = getApplicantData(app.applicantId);
              const resume =
                typeof app.resumeId === "object"
                  ? (app.resumeId as Resume)
                  : undefined;
              const detailsUrl = `/employer/applications/${app._id}?jobId=${encodeURIComponent(selected)}`;
              const isUpdatingThis =
                update.isPending && update.variables?.id === app._id;
              const displayName =
                data.user?.fullName ?? `Applicant ${app._id.slice(-6)}`;
              const locationText =
                data.user?.location ||
                data.applicant?.location ||
                "Location not provided";

              return (
                <article
                  key={app._id}
                  className="group rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/90 transition-all duration-200 hover:border-brand-200 hover:shadow-md sm:p-7"
                >
                  <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
                    {/* Left side: Candidate Info */}
                    <div className="flex min-w-0 flex-1 items-start gap-4">
                      <Avatar
                        name={data.user?.fullName ?? displayName}
                        src={data.user?.profileImage}
                        className="mt-0.5 hidden h-12 w-12 shrink-0 shadow-2xs ring-1 ring-black/5 sm:flex"
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          {data.userId ? (
                            <Link
                              to={`/employer/workers/${data.userId}`}
                              className="text-lg font-extrabold text-ink transition-colors group-hover:text-brand-700"
                            >
                              {data.user?.fullName ?? "View worker profile"}
                            </Link>
                          ) : (
                            <p className="text-lg font-extrabold text-ink">
                              {displayName}
                            </p>
                          )}

                          <Badge
                            tone={
                              app.status === "accepted" ||
                              app.status === "shortlisted"
                                ? "green"
                                : app.status === "rejected"
                                  ? "rose"
                                  : app.status === "interview"
                                    ? "blue"
                                    : "amber"
                            }
                          >
                            {titleCase(app.status)}
                          </Badge>
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-muted">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-muted/75" />
                            {locationText}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 text-muted/75" />
                            Applied {formatDate(app.appliedAt ?? app.createdAt)}
                          </span>
                        </div>

                        {resume ? (
                          <div className="mt-3.5 flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-xl border border-brand-100 bg-brand-50/60 px-3 py-1.5 text-xs font-semibold text-brand-800">
                              <FileText className="h-3.5 w-3.5 shrink-0 text-brand-600" />
                              <span className="max-w-xs truncate">
                                {resume.originalName}
                              </span>
                            </span>
                          </div>
                        ) : null}

                        {app.coverLetter ? (
                          <div className="mt-4 max-w-3xl rounded-2xl border border-line/70 border-l-4 border-l-brand-500 bg-surface/45 px-4 py-3">
                            <p className="line-clamp-2 text-sm leading-relaxed text-muted">
                              &ldquo;{app.coverLetter}&rdquo;
                            </p>
                          </div>
                        ) : (
                          <p className="mt-3.5 text-xs italic text-muted/80">
                            No cover letter included.
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Right side: Actions & Status Manager */}
                    <div className="flex flex-col gap-3 border-t border-line/80 pt-4 sm:flex-row sm:items-end sm:justify-between lg:w-64 lg:shrink-0 lg:flex-col lg:items-stretch lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
                      <div className="w-full sm:w-52 lg:w-full">
                        <label
                          htmlFor={`status-${app._id}`}
                          className="mb-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted"
                        >
                          <span>Pipeline Stage</span>
                          {isUpdatingThis ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-brand-700 normal-case">
                              <Loader2 className="h-3 w-3 animate-spin" />
                              Saving
                            </span>
                          ) : null}
                        </label>
                        <Select
                          id={`status-${app._id}`}
                          value={app.status}
                          disabled={update.isPending}
                          onChange={(event) =>
                            update.mutate({
                              id: app._id,
                              status: event.target.value as ApplicationStatus,
                            })
                          }
                          className="py-2 text-xs font-semibold"
                        >
                          {statuses.map((status) => (
                            <option key={status} value={status}>
                              {titleCase(status)}
                            </option>
                          ))}
                        </Select>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1 lg:pt-0">
                        <Link to={detailsUrl} className="flex-1">
                          <Button
                            size="sm"
                            className="group/btn w-full gap-1.5 shadow-2xs"
                          >
                            <span>View Details</span>
                            <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5" />
                          </Button>
                        </Link>

                        <Link
                          to={`/messages?applicationId=${app._id}&jobId=${selected}`}
                          title="Message applicant"
                        >
                          <Button
                            size="sm"
                            variant="outline"
                            aria-label="Message applicant"
                            className="gap-1.5"
                          >
                            <MessageSquare className="h-4 w-4" />
                            <span className="sm:hidden">Message</span>
                          </Button>
                        </Link>

                        {data.userId ? (
                          <Link
                            to={`/employer/workers/${data.userId}`}
                            title="View worker profile"
                          >
                            <Button
                              size="sm"
                              variant="secondary"
                              aria-label="View worker profile"
                              className="gap-1.5"
                            >
                              <UserRound className="h-4 w-4" />
                              <span className="sm:hidden">Profile</span>
                            </Button>
                          </Link>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-line/90 sm:p-12">
            <EmptyState
              title={
                hasLocalFilters
                  ? "No matching applicants"
                  : jobs.data?.length
                    ? "No applications for this job yet"
                    : "No job listings available"
              }
              description={
                hasLocalFilters
                  ? "No candidates match your active stage filter or search query."
                  : jobs.data?.length
                    ? "Once candidates submit applications, their profiles, resumes, and cover letters will appear here."
                    : "Create a job listing to start receiving candidate applications."
              }
              action={
                hasLocalFilters ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setStatusFilter("");
                      setSearchQuery("");
                    }}
                  >
                    Reset filters
                  </Button>
                ) : undefined
              }
            />
          </div>
        )
      ) : null}
    </div>
  );
}
