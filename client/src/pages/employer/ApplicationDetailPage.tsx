import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Briefcase,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileText,
  GraduationCap,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Sparkles,
  UserRound,
} from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router";
import { Avatar } from "../../components/ui/Avatar";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Select } from "../../components/ui/Input";
import { ErrorState, Spinner } from "../../components/ui/States";
import { formatDate, titleCase } from "../../lib/format";
import { queryKeys } from "../../lib/queryKeys";
import { applicationService } from "../../services/jobs.service";
import { userService, workerService } from "../../services/platform.service";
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

function getId(value: string | User | undefined): string {
  if (typeof value === "string") return value;
  return value?._id ?? "";
}

export function ApplicationDetailPage() {
  const { applicationId = "" } = useParams();
  const [searchParams] = useSearchParams();
  const jobId = searchParams.get("jobId") ?? "";
  const queryClient = useQueryClient();

  const applications = useQuery({
    queryKey: queryKeys.jobApplications(jobId),
    enabled: Boolean(jobId),
    queryFn: () =>
      applicationService.byJob(jobId).then((response) => response.data ?? []),
  });

  const application = applications.data?.find(
    (item) => item._id === applicationId,
  );
  const applicant =
    application && typeof application.applicantId === "object"
      ? (application.applicantId as Applicant)
      : undefined;
  const userId = getId(applicant?.userId);

  const applicantUser = useQuery({
    queryKey: queryKeys.userProfile(userId),
    enabled: Boolean(userId),
    queryFn: () => userService.byId(userId).then((response) => response.data),
  });

  const worker = useQuery({
    queryKey: queryKeys.workerProfile(userId),
    enabled: Boolean(userId),
    queryFn: () =>
      workerService.byUserId(userId).then((response) => response.data),
  });

  const updateStatus = useMutation({
    mutationFn: (status: ApplicationStatus) =>
      applicationService.updateStatus(applicationId, status),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.jobApplications(jobId),
      }),
  });

  if (!jobId) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <ErrorState message="This application link is missing its job context. Open it from the applicants list." />
      </div>
    );
  }

  if (applications.isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 lg:px-8">
        <Spinner label="Loading application..." />
      </div>
    );
  }

  if (applications.isError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <ErrorState
          message={applications.error.message}
          onRetry={() => void applications.refetch()}
        />
      </div>
    );
  }

  if (!application || !applicant) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <ErrorState message="Application not found for this job." />
      </div>
    );
  }

  if (applicantUser.isLoading || worker.isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 lg:px-8">
        <Spinner label="Loading worker profile..." />
      </div>
    );
  }

  if (applicantUser.isError || worker.isError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <ErrorState
          message={
            applicantUser.error?.message ??
            worker.error?.message ??
            "Unable to load worker information."
          }
          onRetry={() => {
            void applicantUser.refetch();
            void worker.refetch();
          }}
        />
      </div>
    );
  }

  const resume =
    typeof application.resumeId === "object"
      ? (application.resumeId as Resume)
      : undefined;
  const resumeUrl = resume?.cloudinaryUrl || resume?.filePath;
  const profileLink = userId ? `/employer/workers/${userId}` : undefined;
  const candidateName = applicantUser.data?.fullName ?? "Worker application";
  const candidateLocation =
    worker.data?.location ||
    applicantUser.data?.location ||
    applicant.location ||
    "—";
  const completionPct = Math.min(worker.data?.profileCompletion ?? 0, 100);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/employer/applicants?jobId=${encodeURIComponent(jobId)}`}
          className="group inline-flex items-center gap-2 rounded-full border border-line/80 bg-white px-4 py-2 text-xs font-semibold text-muted shadow-2xs transition-all hover:border-brand-200 hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-150 group-hover:-translate-x-0.5" />
          Back to applicants
        </Link>

        <span className="rounded-full border border-line/80 bg-white px-3 py-1 font-mono text-[11px] font-medium text-muted shadow-2xs">
          ID: {application._id.slice(-8)}
        </span>
      </div>

      {/* Hero Application Header */}
      <section className="relative overflow-hidden rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/90 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-60 w-60 rounded-full bg-brand-50/80 blur-3xl"
        />

        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-4 sm:gap-5">
            <Avatar
              name={candidateName}
              src={applicantUser.data?.profileImage}
              className="h-14 w-14 shrink-0 shadow-xs ring-2 ring-brand-100 sm:h-16 sm:w-16"
            />

            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-brand-700 ring-1 ring-brand-100">
                Application Details
              </span>

              <h1 className="mt-2 truncate text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                {profileLink && applicantUser.data ? (
                  <Link
                    to={profileLink}
                    className="transition-colors hover:text-brand-700"
                  >
                    {applicantUser.data.fullName}
                  </Link>
                ) : (
                  "Worker application"
                )}
              </h1>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-brand-700" />
                  Submitted{" "}
                  {formatDate(application.appliedAt ?? application.createdAt)}
                </span>

                {applicantUser.data?.email ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-muted/75" />
                    {applicantUser.data.email}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="shrink-0">
            <Badge
              tone={
                application.status === "accepted" ||
                application.status === "shortlisted"
                  ? "green"
                  : application.status === "rejected"
                    ? "rose"
                    : application.status === "interview"
                      ? "blue"
                      : "amber"
              }
            >
              {titleCase(application.status)}
            </Badge>
          </div>
        </div>

        {/* Status Control & Quick Actions */}
        <div className="relative mt-6 grid gap-5 border-t border-line/80 pt-6 sm:grid-cols-2 sm:items-end">
          <div>
            <label
              htmlFor="application-status"
              className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted"
            >
              <span>Pipeline Stage</span>
              {updateStatus.isPending ? (
                <span className="inline-flex items-center gap-1 font-semibold text-brand-700 normal-case">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Saving...
                </span>
              ) : null}
            </label>
            <Select
              id="application-status"
              className="mt-2 text-sm font-semibold"
              value={application.status}
              disabled={updateStatus.isPending}
              onChange={(event) =>
                updateStatus.mutate(event.target.value as ApplicationStatus)
              }
            >
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {titleCase(status)}
                </option>
              ))}
            </Select>
            {updateStatus.isError ? (
              <p
                role="alert"
                className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-rose-600"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{updateStatus.error.message}</span>
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
            {profileLink ? (
              <Link to={profileLink}>
                <Button variant="outline" className="gap-2">
                  <UserRound className="h-4 w-4" />
                  View Profile
                </Button>
              </Link>
            ) : null}
            <Link
              to={`/messages?applicationId=${application._id}&jobId=${jobId}`}
            >
              <Button className="gap-2 shadow-2xs">
                <MessageSquare className="h-4 w-4" />
                Message Candidate
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Main Content Grid: Cover Letter & Resume */}
      <section className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
        <article className="flex flex-col rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/90 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
              <FileText className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-ink sm:text-lg">
                Cover Letter
              </h2>
              <p className="text-xs text-muted">
                Candidate&apos;s pitch for this role
              </p>
            </div>
          </div>

          <div className="mt-5 flex-1 rounded-2xl border border-line/70 bg-surface/40 p-5">
            {application.coverLetter?.trim() ? (
              <p className="whitespace-pre-wrap text-sm leading-7 text-ink/90">
                {application.coverLetter.trim()}
              </p>
            ) : (
              <p className="text-sm italic text-muted">
                No cover letter was provided with this application.
              </p>
            )}
          </div>
        </article>

        <article className="flex flex-col justify-between rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/90 sm:p-8">
          <div>
            <div className="flex items-center gap-3">
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                <FileText className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-extrabold tracking-tight text-ink sm:text-lg">
                  Submitted Resume
                </h2>
                <p className="text-xs text-muted">Attached CV document</p>
              </div>
            </div>

            {resume ? (
              <div className="mt-5 rounded-2xl border border-brand-100 bg-brand-50/45 p-4">
                <div className="flex items-start gap-3">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white text-brand-700 shadow-2xs ring-1 ring-brand-100">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold text-ink">
                      {resume.originalName}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      Uploaded {formatDate(resume.createdAt)}
                    </p>
                  </div>
                </div>

                {resumeUrl ? (
                  <a
                    href={resumeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 block"
                  >
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full gap-1.5 border-brand-200 bg-white font-bold text-brand-700 hover:bg-brand-50"
                    >
                      <span>Open Resume</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Button>
                  </a>
                ) : null}
              </div>
            ) : (
              <div className="mt-5 rounded-2xl border border-dashed border-line bg-surface/40 p-5 text-center">
                <p className="text-xs font-medium text-muted">
                  Resume details are unavailable.
                </p>
              </div>
            )}
          </div>
        </article>
      </section>

      {/* Worker Profile Overview Snapshot */}
      {applicantUser.data && worker.data ? (
        <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/90 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/80 pb-5">
            <div className="flex items-center gap-3">
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                <UserRound className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-extrabold tracking-tight text-ink sm:text-lg">
                  Candidate Overview
                </h2>
                <p className="text-xs text-muted">
                  Summary, skills, and background snapshot
                </p>
              </div>
            </div>

            {profileLink ? (
              <Link
                to={profileLink}
                className="group inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-bold text-brand-700 shadow-2xs transition-all hover:border-brand-200 hover:bg-brand-50"
              >
                <span>Full Profile</span>
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            ) : null}
          </div>

          <div className="mt-6 space-y-6">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                Professional Summary
              </p>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {worker.data.professionalSummary ||
                  applicantUser.data.bio ||
                  "No professional summary provided."}
              </p>
            </div>

            {worker.data.skills.length ? (
              <div>
                <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted">
                  <Sparkles className="h-3.5 w-3.5 text-brand-700" />
                  Verified &amp; Listed Skills
                </p>
                <div className="flex flex-wrap gap-2">
                  {worker.data.skills.map((skill) => (
                    <span
                      key={skill.skillId}
                      className="rounded-full border border-line bg-surface/60 px-3 py-1 text-xs font-semibold text-ink"
                    >
                      {skill.name}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-line/80 bg-surface/40 p-4">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted">
                  <MapPin className="h-3.5 w-3.5 text-brand-700" />
                  <span>Location</span>
                </div>
                <p className="mt-2 truncate text-sm font-extrabold text-ink">
                  {candidateLocation}
                </p>
              </div>

              <div className="rounded-2xl border border-line/80 bg-surface/40 p-4">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted">
                  <Briefcase className="h-3.5 w-3.5 text-brand-700" />
                  <span>Experience</span>
                </div>
                <p className="mt-2 text-sm font-extrabold text-ink">
                  {worker.data.experience.length}{" "}
                  {worker.data.experience.length === 1 ? "entry" : "entries"}
                </p>
              </div>

              <div className="rounded-2xl border border-line/80 bg-surface/40 p-4">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted">
                  <GraduationCap className="h-3.5 w-3.5 text-brand-700" />
                  <span>Education</span>
                </div>
                <p className="mt-2 text-sm font-extrabold text-ink">
                  {worker.data.education.length}{" "}
                  {worker.data.education.length === 1 ? "entry" : "entries"}
                </p>
              </div>

              <div className="rounded-2xl border border-line/80 bg-surface/40 p-4">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Profile
                  </span>
                  <span className="text-ink">{completionPct}%</span>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white ring-1 ring-line/80">
                  <div
                    className="h-full rounded-full bg-brand-600 transition-all duration-300"
                    style={{ width: `${completionPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
