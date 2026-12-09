import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  LoaderCircle,
  MapPin,
  MessageSquare,
  Share2,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Field, Select, Textarea } from "../components/ui/Input";
import { EmptyState, ErrorState, Spinner } from "../components/ui/States";
import { formatDate, formatSalary, titleCase } from "../lib/format";
import { categoryOf, companyOf, skillsOf } from "../lib/job";
import { queryKeys } from "../lib/queryKeys";
import {
  applicationService,
  jobsService,
  resumeService,
  savedJobsService,
} from "../services/jobs.service";
import { workerService } from "../services/platform.service";
import { useAuthStore } from "../store/authStore";
import type { Job } from "../types/models";

/* -------------------------------------------------------------------------- */
/*                         Constants                                          */
/* -------------------------------------------------------------------------- */

const MAX_RESUME_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_RESUME_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

const CONTENT_TABS = [
  { id: "overview", label: "Overview" },
  { id: "responsibilities", label: "Responsibilities" },
  { id: "requirements", label: "Requirements" },
  { id: "benefits", label: "About Company" },
] as const;

type ContentTabId = (typeof CONTENT_TABS)[number]["id"];

/* -------------------------------------------------------------------------- */
/*                         Page                                               */
/* -------------------------------------------------------------------------- */

export function JobDetailsPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();

  const [coverLetter, setCoverLetter] = useState("");
  const [resumeId, setResumeId] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [isApplyPanelOpen, setIsApplyPanelOpen] = useState(false);

  const jobQuery = useQuery({
    queryKey: queryKeys.job(id),
    enabled: Boolean(id),
    queryFn: () => jobsService.getById(id).then((r) => r.data),
    staleTime: 60_000,
  });

  useEffect(() => {
    if (id) {
      void jobsService.incrementView(id).catch(() => undefined);
    }
  }, [id]);

  const resumes = useQuery({
    queryKey: queryKeys.resumes,
    enabled: user?.role === "worker",
    queryFn: () => resumeService.list().then((r) => r.data ?? []),
  });

  const worker = useQuery({
    queryKey: queryKeys.worker,
    enabled: user?.role === "worker",
    queryFn: () => workerService.me().then((r) => r.data),
  });

  const profileCompletion = worker.data?.profileCompletion ?? 0;
  const canApply = worker.isSuccess && profileCompletion >= 80;

  const apply = useMutation({
    mutationFn: async (input: {
      resumeId: string;
      resumeFile: File | null;
      coverLetter: string;
    }) => {
      if (!canApply && !input.resumeFile) {
        throw new Error(
          "Complete at least 80% of your profile before applying.",
        );
      }

      const uploadedResume = input.resumeFile
        ? await resumeService.upload(input.resumeFile)
        : undefined;
      const selectedResumeId = uploadedResume?.data?._id ?? input.resumeId;

      if (!selectedResumeId) {
        throw new Error("Select or upload a resume before applying.");
      }

      if (uploadedResume?.data?._id) {
        setResumeId(uploadedResume.data._id);
        setResumeFile(null);
        void queryClient.invalidateQueries({ queryKey: queryKeys.resumes });
        void queryClient.invalidateQueries({ queryKey: queryKeys.worker });

        const updatedWorker = await workerService.me();
        queryClient.setQueryData(queryKeys.worker, updatedWorker.data);

        if ((updatedWorker.data.profileCompletion ?? 0) < 80) {
          throw new Error(
            "Your profile must be at least 80% complete before applying. Your resume was saved to your profile.",
          );
        }
      }

      return applicationService.create(id, {
        resumeId: selectedResumeId,
        coverLetter: input.coverLetter.trim() || undefined,
      });
    },
    onSuccess: () => {
      setResumeFile(null);
      setMessage("Application submitted successfully.");
      void queryClient.invalidateQueries({ queryKey: queryKeys.applications });
      void queryClient.invalidateQueries({ queryKey: queryKeys.resumes });
      void queryClient.invalidateQueries({ queryKey: queryKeys.worker });
    },
    onError: (error: Error) => setMessage(error.message),
  });

  useEffect(() => {
    if (!isApplyPanelOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !apply.isPending) {
        setIsApplyPanelOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isApplyPanelOpen, apply.isPending]);

  const selectResume = (value: string) => {
    setResumeId(value);
    if (value) setResumeFile(null);
    setMessage("");
  };

  const selectResumeFile = (file?: File) => {
    setMessage("");
    if (!file) {
      setResumeFile(null);
      return;
    }

    const extension = file.name.toLowerCase().split(".").pop();
    if (
      !["pdf", "docx"].includes(extension ?? "") ||
      !ALLOWED_RESUME_TYPES.includes(file.type)
    ) {
      setResumeFile(null);
      setMessage("Choose a PDF or DOCX resume.");
      return;
    }

    if (file.size === 0 || file.size > MAX_RESUME_SIZE_BYTES) {
      setResumeFile(null);
      setMessage("Resume must be greater than 0 bytes and no larger than 5MB.");
      return;
    }

    setResumeFile(file);
    setResumeId("");
  };

  const submitApplication = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("");

    if (!canApply) {
      setMessage(
        "Complete at least 80% of your worker profile before applying.",
      );
      return;
    }

    const selectedResumeExists = (resumes.data ?? []).some(
      (resume) => resume._id === resumeId,
    );
    if (!selectedResumeExists && !resumeFile) {
      setMessage("Select a resume or upload one to continue.");
      return;
    }

    if (coverLetter.trim().length > 5000) {
      setMessage("Cover letter cannot exceed 5000 characters.");
      return;
    }

    apply.mutate({ resumeId, resumeFile, coverLetter });
  };

  const save = useMutation({
    mutationFn: () => savedJobsService.save(id),
    onSuccess: () => setMessage("Job saved."),
    onError: (error: Error) => setMessage(error.message),
  });

  if (jobQuery.isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 lg:px-8">
        <Spinner label="Loading job details" />
      </div>
    );
  }

  if (jobQuery.isError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <ErrorState
          message={(jobQuery.error as Error).message}
          onRetry={() => void jobQuery.refetch()}
        />
      </div>
    );
  }

  const job = jobQuery.data;
  if (!job) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          title="Job not found"
          description="This listing may have been removed or is no longer available."
          action={
            <Link to="/jobs">
              <Button variant="secondary">Back to jobs</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const company = companyOf(job);
  const category = categoryOf(job);
  const skills = skillsOf(job);
  const isWorker = user?.role === "worker";
  const applicationSubmitted = message === "Application submitted successfully.";

  return (
    <div className="min-h-screen bg-surface/40 pt-6 pb-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Top Back Bar */}
        <div className="mb-6 flex items-center justify-between">
          <button
            type="button"
            onClick={() => void navigate(-1)}
            className="group inline-flex items-center gap-2 rounded-full border border-line/80 bg-white px-4 py-2 text-xs font-semibold text-muted shadow-2xs transition-all hover:border-brand-200 hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" />
            Back to jobs
          </button>

          {category?.name ? (
            <span className="hidden text-xs font-medium text-muted sm:inline">
              Jobs / <span className="font-semibold text-ink">{category.name}</span>
            </span>
          ) : null}
        </div>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_370px]">
          {/* Main Content Column */}
          <div className="min-w-0 space-y-6">
            <JobHeader
              job={job}
              companyName={company?.name}
              categoryName={category?.name}
              isWorker={isWorker}
              isSaving={save.isPending}
              isSaved={message === "Job saved."}
              onSave={() => save.mutate()}
              onShare={() => void navigator.clipboard.writeText(window.location.href)}
            />

            <JobContent job={job} company={company} skills={skills} />
          </div>

          {/* Sticky Sidebar Column */}
          <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
            <JobMetaCard job={job} />

            <ApplyCard
              isWorker={isWorker}
              workerLoading={worker.isLoading}
              workerError={worker.isError}
              canApply={canApply}
              profileCompletion={profileCompletion}
              message={message}
              onRetryWorker={() => void worker.refetch()}
              onOpenApply={() => {
                setMessage("");
                setIsApplyPanelOpen(true);
              }}
            />
          </aside>
        </div>

        {/* Apply Drawer */}
        <AnimatePresence>
          {isApplyPanelOpen ? (
            <ApplyPanel
              job={job}
              companyName={company?.name}
              userName={user?.fullName}
              location={worker.data?.location ?? user?.location}
              profileCompletion={profileCompletion}
              canApply={canApply}
              coverLetter={coverLetter}
              resumeId={resumeId}
              resumeFile={resumeFile}
              resumes={resumes.data ?? []}
              resumesLoading={resumes.isLoading}
              resumesError={resumes.isError}
              message={message}
              applicationSubmitted={applicationSubmitted}
              isPending={apply.isPending}
              onClose={() => {
                if (!apply.isPending) setIsApplyPanelOpen(false);
              }}
              onCoverLetterChange={setCoverLetter}
              onSelectResume={selectResume}
              onSelectResumeFile={selectResumeFile}
              onClearResumeFile={() => setResumeFile(null)}
              onRetryResumes={() => void resumes.refetch()}
              onSubmit={submitApplication}
            />
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                         Header Component                                   */
/* -------------------------------------------------------------------------- */

function JobHeader({
  job,
  companyName,
  categoryName,
  isWorker,
  isSaving,
  isSaved,
  onSave,
  onShare,
}: {
  job: Job;
  companyName?: string;
  categoryName?: string;
  isWorker: boolean;
  isSaving: boolean;
  isSaved: boolean;
  onSave: () => void;
  onShare: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const initial = (companyName ?? "J").slice(0, 1).toUpperCase();

  const handleCopyShare = () => {
    onShare();
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <header className="relative overflow-hidden rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/90 sm:p-8">
      {/* Subtle top ambient brand accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-brand-600 via-brand-700 to-brand-600"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 h-56 w-56 rounded-full bg-brand-50/70 blur-3xl"
      />

      <div className="relative flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 gap-4 sm:gap-5">
          <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-brand-50 text-2xl font-extrabold text-brand-700 shadow-xs ring-1 ring-brand-100 sm:h-20 sm:w-20 sm:text-3xl">
            {initial}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted">
              <span className="inline-flex items-center gap-1.5 text-ink/80">
                <Building2 className="h-3.5 w-3.5 text-brand-700" />
                {companyName ?? "Company"}
              </span>
              {job.location ? (
                <>
                  <span className="text-line">•</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {job.location}
                  </span>
                </>
              ) : null}
            </div>

            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              {job.title}
            </h1>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Badge>{titleCase(job.employmentType)}</Badge>
              {job.experienceLevel ? (
                <Badge tone="slate">{titleCase(job.experienceLevel)}</Badge>
              ) : null}
              {categoryName ? <Badge tone="blue">{categoryName}</Badge> : null}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 pt-1 sm:pt-0">
          {isWorker ? (
            <Link to={`/messages?jobId=${job._id}`}>
              <Button variant="outline" size="sm" className="gap-1.5">
                <MessageSquare className="h-4 w-4" />
                Message
              </Button>
            </Link>
          ) : null}
          <Button
            variant="secondary"
            size="sm"
            onClick={onSave}
            disabled={isSaving}
            className="gap-1.5"
          >
            {isSaved ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" />
                Saved
              </>
            ) : (
              <>
                <Bookmark className="h-4 w-4" />
                Save
              </>
            )}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleCopyShare}
            className="gap-1.5"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" />
                Copied
              </>
            ) : (
              <>
                <Share2 className="h-4 w-4" />
                Share
              </>
            )}
          </Button>
        </div>
      </div>
    </header>
  );
}

/* -------------------------------------------------------------------------- */
/*                         Content sections                                   */
/* -------------------------------------------------------------------------- */

function JobContent({
  job,
  company,
  skills,
}: {
  job: Job;
  company: ReturnType<typeof companyOf>;
  skills: ReturnType<typeof skillsOf>;
}) {
  const [activeTab, setActiveTab] = useState<ContentTabId>("overview");

  return (
    <div className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-line/90">
      {/* Section Jump Bar */}
      <nav
        aria-label="Job details sections"
        className="sticky top-0 z-10 flex gap-6 overflow-x-auto border-b border-line/80 bg-white/95 px-6 pt-4 text-sm font-semibold backdrop-blur-md sm:px-8"
      >
        {CONTENT_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <a
              key={tab.id}
              href={`#${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 border-b-2 pb-3.5 transition-all duration-150 ${
                isActive
                  ? "border-brand-600 text-brand-700"
                  : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {tab.label}
            </a>
          );
        })}
      </nav>

      <div className="divide-y divide-line/70 px-6 py-2 sm:px-8">
        {/* Overview */}
        <section id="overview" className="scroll-mt-16 py-7">
          <h2 className="text-lg font-extrabold tracking-tight text-ink sm:text-xl">
            Job overview
          </h2>
          <p className="mt-4 text-sm leading-7 whitespace-pre-wrap text-muted sm:text-[15px]">
            {job.description}
          </p>
        </section>

        {/* Responsibilities */}
        <section id="responsibilities" className="scroll-mt-16 py-7">
          <h2 className="text-lg font-extrabold tracking-tight text-ink sm:text-xl">
            Responsibilities
          </h2>
          {job.responsibilities?.length ? (
            <ul className="mt-4 space-y-3">
              {job.responsibilities.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 text-sm leading-relaxed text-muted sm:text-[15px]"
                >
                  <span className="mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                    <Check className="h-3 w-3" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted">No responsibilities listed.</p>
          )}
        </section>

        {/* Requirements & Skills */}
        <section id="requirements" className="scroll-mt-16 py-7">
          <h2 className="text-lg font-extrabold tracking-tight text-ink sm:text-xl">
            Requirements
          </h2>
          {job.requirements?.length ? (
            <ul className="mt-4 space-y-3">
              {job.requirements.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 text-sm leading-relaxed text-muted sm:text-[15px]"
                >
                  <span className="mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                    <Check className="h-3 w-3" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted">No requirements listed.</p>
          )}

          {skills.length > 0 ? (
            <div className="mt-6 rounded-2xl border border-line/70 bg-surface/35 p-4">
              <p className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted">
                <Sparkles className="h-3.5 w-3.5 text-brand-700" />
                Skills & Technologies
              </p>
              <div className="flex flex-wrap gap-2">
                {skills.map((skill) => (
                  <span
                    key={skill._id}
                    className="rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-ink shadow-2xs"
                  >
                    {skill.name}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        {/* About Company */}
        <section id="benefits" className="scroll-mt-16 py-7">
          <div className="rounded-2xl border border-line/80 bg-surface/30 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-brand-700 shadow-2xs ring-1 ring-line/80">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold tracking-tight text-ink sm:text-lg">
                    About {company?.name ?? "the company"}
                  </h2>
                  <p className="text-xs text-muted">Hiring organization</p>
                </div>
              </div>

              {company?.website ? (
                <a
                  className="group inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-bold text-brand-700 shadow-2xs transition-all hover:border-brand-200 hover:bg-brand-50"
                  href={company.website}
                  target="_blank"
                  rel="noreferrer"
                >
                  Visit website
                  <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </a>
              ) : null}
            </div>

            <p className="mt-4 text-sm leading-relaxed text-muted">
              {company?.description ??
                "Join an innovative team building impactful modern solutions."}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                         Sidebar cards                                      */
/* -------------------------------------------------------------------------- */

function JobMetaCard({ job }: { job: Job }) {
  return (
    <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/90">
      <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/60 p-4">
        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800/80">
          Compensation
        </p>
        <p className="mt-1 text-2xl font-extrabold tracking-tight text-emerald-700">
          {formatSalary(job.salary)}
        </p>
      </div>

      <div className="mt-5 divide-y divide-line/60 text-sm">
        <div className="flex items-center gap-3.5 py-3 first:pt-0 last:pb-0">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
            <MapPin className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-muted">Location</p>
            <p className="truncate font-semibold text-ink">{job.location}</p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 py-3 first:pt-0 last:pb-0">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
            <Briefcase className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-muted">Job Type</p>
            <p className="truncate font-semibold text-ink">
              {titleCase(job.employmentType)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 py-3 first:pt-0 last:pb-0">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
            <Clock className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-muted">
              Application Deadline
            </p>
            <p className="truncate font-semibold text-ink">
              {formatDate(job.deadline)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function ApplyCard({
  isWorker,
  workerLoading,
  workerError,
  canApply,
  profileCompletion,
  message,
  onRetryWorker,
  onOpenApply,
}: {
  isWorker: boolean;
  workerLoading: boolean;
  workerError: boolean;
  canApply: boolean;
  profileCompletion: number;
  message: string;
  onRetryWorker: () => void;
  onOpenApply: () => void;
}) {
  return (
    <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/90">
      <h3 className="text-lg font-extrabold text-ink">Ready to apply?</h3>

      {!isWorker ? (
        <div className="mt-3 rounded-2xl border border-line/80 bg-surface/50 p-4 text-sm leading-relaxed text-muted">
          Please sign in with a worker account to submit your application.
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {workerLoading ? (
            <div className="flex items-center gap-2 rounded-2xl bg-surface/60 p-3.5 text-xs font-medium text-muted">
              <LoaderCircle className="h-4 w-4 animate-spin text-brand-600" />
              Checking your profile eligibility…
            </div>
          ) : workerError ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700">
              Could not load your worker profile.{" "}
              <button
                type="button"
                className="font-bold underline hover:text-rose-900"
                onClick={onRetryWorker}
              >
                Retry
              </button>
            </div>
          ) : !canApply ? (
            <div className="space-y-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-amber-900">
                  Profile completion
                </span>
                <span className="font-bold text-amber-950">
                  {profileCompletion}% / 80%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white ring-1 ring-amber-200/70">
                <div
                  className="h-full rounded-full bg-brand-600 transition-all duration-300"
                  style={{ width: `${Math.min(profileCompletion, 100)}%` }}
                />
              </div>
              <p className="text-xs leading-relaxed text-amber-900/90">
                Reach at least 80% completion (or upload a resume during
                application) to apply.
              </p>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>Profile verified for application</span>
            </div>
          )}

          <Button
            className="group w-full gap-2 py-2.5 shadow-sm transition-all duration-200"
            onClick={onOpenApply}
            disabled={workerLoading || workerError}
          >
            Create application
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Button>
        </div>
      )}

      {message && message !== "Application submitted successfully." ? (
        <div
          role="status"
          className={`mt-4 flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-semibold ${
            message === "Job saved."
              ? "border border-brand-200 bg-brand-50 text-brand-700"
              : "border border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {message === "Job saved." ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{message}</span>
        </div>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                         Apply panel (drawer)                               */
/* -------------------------------------------------------------------------- */

function ApplyPanel({
  job,
  companyName,
  userName,
  location,
  profileCompletion,
  canApply,
  coverLetter,
  resumeId,
  resumeFile,
  resumes,
  resumesLoading,
  resumesError,
  message,
  applicationSubmitted,
  isPending,
  onClose,
  onCoverLetterChange,
  onSelectResume,
  onSelectResumeFile,
  onClearResumeFile,
  onRetryResumes,
  onSubmit,
}: {
  job: Job;
  companyName?: string;
  userName?: string;
  location?: string;
  profileCompletion: number;
  canApply: boolean;
  coverLetter: string;
  resumeId: string;
  resumeFile: File | null;
  resumes: Array<{ _id: string; originalName: string }>;
  resumesLoading: boolean;
  resumesError: boolean;
  message: string;
  applicationSubmitted: boolean;
  isPending: boolean;
  onClose: () => void;
  onCoverLetterChange: (value: string) => void;
  onSelectResume: (value: string) => void;
  onSelectResumeFile: (file?: File) => void;
  onClearResumeFile: () => void;
  onRetryResumes: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const canSubmit =
    !isPending &&
    (canApply || Boolean(resumeFile)) &&
    !(resumesLoading && !resumeFile) &&
    !(resumesError && !resumeFile) &&
    (Boolean(resumeFile) ||
      resumes.some((resume) => resume._id === resumeId));

  return (
    <motion.div
      className="fixed inset-0 z-50 flex justify-end bg-ink/45 backdrop-blur-xs"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <button
        type="button"
        aria-label="Close application panel"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
      />

      <motion.aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-application-title"
        className="relative flex h-full w-full max-w-xl flex-col bg-white shadow-2xl"
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", damping: 30, stiffness: 300 }}
      >
        <header className="flex items-start justify-between border-b border-line/80 bg-white px-6 py-5 sm:px-8">
          <div className="min-w-0 pr-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-brand-700 ring-1 ring-brand-100">
              Job application
            </span>
            <h2
              id="create-application-title"
              className="mt-2 text-xl font-extrabold tracking-tight text-ink sm:text-2xl"
            >
              Submit Application
            </h2>
            <p className="mt-0.5 line-clamp-1 text-sm text-muted">
              {job.title} · <span className="font-medium text-ink/80">{companyName ?? "Company"}</span>
            </p>
          </div>
          <button
            type="button"
            aria-label="Close application panel"
            className="rounded-xl p-2 text-muted transition-colors hover:bg-surface hover:text-ink disabled:opacity-50"
            onClick={onClose}
            disabled={isPending}
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        {applicationSubmitted ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center sm:px-10">
            <div className="grid h-20 w-20 place-items-center rounded-3xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/80">
              <CheckCircle2 className="h-10 w-10" />
            </div>
            <h3 className="mt-6 text-2xl font-extrabold tracking-tight text-ink">
              Application submitted!
            </h3>
            <p className="mt-2.5 max-w-sm text-sm leading-relaxed text-muted">
              Your application for{" "}
              <span className="font-semibold text-ink">{job.title}</span> has
              been successfully sent to the employer.
            </p>
            <Button className="mt-8 px-8" onClick={onClose}>
              Done
            </Button>
          </div>
        ) : (
          <form className="flex min-h-0 flex-1 flex-col" onSubmit={onSubmit}>
            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6 sm:px-8">
              {/* Applicant Summary Card */}
              <section className="rounded-2xl border border-line/80 bg-surface/50 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                      Applying as
                    </span>
                    <p className="mt-1 text-base font-extrabold text-ink">
                      {userName ?? "Worker"}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
                      <MapPin className="h-3.5 w-3.5 text-brand-700" />
                      {location ?? "Location not set"}
                    </p>
                  </div>
                  <Link
                    to="/worker/profile"
                    onClick={onClose}
                    className="rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold text-brand-700 shadow-2xs transition-colors hover:border-brand-200 hover:bg-brand-50"
                  >
                    Edit profile
                  </Link>
                </div>
                <div className="mt-4 border-t border-line/70 pt-3.5">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-muted">Profile completion</span>
                    <span className="font-bold text-brand-700">
                      {profileCompletion}%
                    </span>
                  </div>
                  <div
                    className="mt-2 h-2 overflow-hidden rounded-full bg-white ring-1 ring-line/70"
                    role="progressbar"
                    aria-label="Worker profile completion"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={profileCompletion}
                  >
                    <div
                      className="h-full rounded-full bg-brand-600 transition-all duration-300"
                      style={{
                        width: `${Math.min(profileCompletion, 100)}%`,
                      }}
                    />
                  </div>
                </div>
              </section>

              {/* Resume Select */}
              <div className="space-y-2">
                <Field label="Select resume">
                  <Select
                    value={resumeFile ? "" : resumeId}
                    onChange={(event) => onSelectResume(event.target.value)}
                    disabled={resumesLoading || resumesError}
                    required={!resumeFile}
                    aria-describedby="resume-help"
                  >
                    <option value="">Choose from your saved resumes</option>
                    {resumes.map((resume) => (
                      <option key={resume._id} value={resume._id}>
                        {resume.originalName}
                      </option>
                    ))}
                  </Select>
                </Field>
                <p id="resume-help" className="text-xs text-muted">
                  Choose a previously saved resume or upload a fresh copy below.
                </p>
                {resumesLoading ? (
                  <p className="flex items-center gap-2 text-xs text-muted">
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin text-brand-600" />
                    Loading saved resumes…
                  </p>
                ) : resumesError ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    <span>Could not load your saved resumes.</span>
                    <button
                      type="button"
                      className="font-bold underline"
                      onClick={onRetryResumes}
                    >
                      Retry
                    </button>
                  </div>
                ) : resumes.length === 0 ? (
                  <p className="text-xs text-muted">
                    No saved resumes found. Upload one below or{" "}
                    <Link
                      to="/worker/profile"
                      onClick={onClose}
                      className="font-semibold text-brand-700 hover:underline"
                    >
                      update your profile
                    </Link>
                    .
                  </p>
                ) : null}
              </div>

              {/* Upload New Resume */}
              <div className="space-y-2.5">
                <label
                  htmlFor="application-resume-file"
                  className="block text-sm font-semibold text-ink"
                >
                  Upload a new resume
                </label>
                <label
                  htmlFor="application-resume-file"
                  className="group flex cursor-pointer items-center gap-4 rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/35 p-4 transition-all hover:border-brand-400 hover:bg-brand-50/75"
                >
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white text-brand-700 shadow-xs ring-1 ring-brand-100 transition-transform duration-200 group-hover:scale-105">
                    {resumeFile ? (
                      <FileText className="h-5 w-5" />
                    ) : (
                      <Upload className="h-5 w-5" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-ink">
                      {resumeFile?.name ?? "Click to browse or select file"}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted">
                      PDF or DOCX (Max 5MB)
                    </span>
                  </span>
                </label>
                <input
                  id="application-resume-file"
                  type="file"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  className="sr-only"
                  onChange={(event) => {
                    onSelectResumeFile(event.currentTarget.files?.[0]);
                    event.currentTarget.value = "";
                  }}
                />
                {resumeFile ? (
                  <div className="flex items-center justify-between rounded-xl border border-line bg-surface/50 px-3.5 py-2 text-xs">
                    <span className="truncate font-medium text-ink">
                      Ready to upload: {resumeFile.name}
                    </span>
                    <button
                      type="button"
                      className="ml-2 inline-flex shrink-0 items-center gap-1 font-semibold text-rose-600 hover:text-rose-700"
                      onClick={onClearResumeFile}
                    >
                      <X className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                ) : null}
              </div>

              {/* Cover Letter */}
              <Field label="Cover letter (optional)">
                <Textarea
                  rows={5}
                  maxLength={5000}
                  placeholder="Introduce yourself and highlight why you are a great fit..."
                  value={coverLetter}
                  onChange={(event) => onCoverLetterChange(event.target.value)}
                  className="resize-y"
                />
                <div className="mt-1.5 flex justify-end">
                  <span className="rounded-md bg-surface px-2 py-0.5 text-[11px] font-medium text-muted">
                    {coverLetter.length}/5000 characters
                  </span>
                </div>
              </Field>

              {!canApply ? (
                <div
                  role="alert"
                  className="rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-sm leading-relaxed text-amber-950"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <div>
                      <p className="font-bold">Profile completion required</p>
                      <p className="mt-1 text-xs leading-relaxed text-amber-900">
                        Your profile must be at least 80% complete to apply.
                        Uploading a resume may help complete your profile
                        requirements.
                      </p>
                      <Link
                        to="/worker/profile"
                        onClick={onClose}
                        className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-amber-950 underline hover:opacity-80"
                      >
                        Complete your profile
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              ) : null}

              {message && !applicationSubmitted ? (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                  <span>{message}</span>
                </div>
              ) : null}
            </div>

            <footer className="border-t border-line/80 bg-white px-6 py-4 sm:px-8">
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={!canSubmit} className="gap-2">
                  {isPending ? (
                    <>
                      <LoaderCircle className="h-4 w-4 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      Submit application
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              </div>
            </footer>
          </form>
        )}
      </motion.aside>
    </motion.div>
  );
}
