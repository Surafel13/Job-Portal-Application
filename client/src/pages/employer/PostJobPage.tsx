import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  Check,
  CheckCircle2,
  DollarSign,
  FileText,
  Lightbulb,
  LoaderCircle,
  Plus,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  Tags,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Field, Input, Select, Textarea } from "../../components/ui/Input";
import { ErrorState, Spinner } from "../../components/ui/States";
import { findMyEmployer } from "../../lib/employer";
import { titleCase } from "../../lib/format";
import { extractPartialJobDescription } from "../../lib/partialJobDescription";
import { queryKeys } from "../../lib/queryKeys";
import { isAbortError } from "../../lib/streamRequest";
import { catalogService, jobsService } from "../../services/jobs.service";
import { useAuthStore } from "../../store/authStore";
import type {
  EducationLevel,
  EmploymentType,
  ExperienceLevel,
  Job,
} from "../../types/models";

const EMPLOYMENT_TYPES: EmploymentType[] = [
  "full-time",
  "part-time",
  "contract",
  "internship",
  "freelance",
];
const EXPERIENCE_LEVELS: ExperienceLevel[] = [
  "entry",
  "junior",
  "mid",
  "senior",
  "lead",
];
const EDUCATION_LEVELS: EducationLevel[] = [
  "high-school",
  "certificate",
  "diploma",
  "bachelor",
  "master",
  "phd",
];

const MAX_AI_SKILLS = 15;
const MIN_AI_TITLE_LENGTH = 2;
const MIN_DESCRIPTION_LENGTH = 20;

type Intent = "draft" | "publish" | "save";

interface JobFormState {
  title: string;
  description: string;
  requirements: string;
  responsibilities: string;
  location: string;
  employmentType: EmploymentType;
  experienceLevel: ExperienceLevel;
  educationLevel: EducationLevel;
  categoryId: string;
  skills: string[];
  min: string;
  max: string;
  deadline: string;
}

/* -------------------------------------------------------------------------- */
/*                         Helpers                                            */
/* -------------------------------------------------------------------------- */

const idOf = (value: string | { _id: string }) =>
  typeof value === "string" ? value : value._id;

function splitLines(value: string) {
  const items = value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
  return items.length ? items : ["See job description"];
}

function jobToForm(job?: Job): JobFormState {
  return {
    title: job?.title ?? "",
    description: job?.description ?? "",
    requirements: job?.requirements.join("\n") ?? "",
    responsibilities: job?.responsibilities.join("\n") ?? "",
    location: job?.location ?? "",
    employmentType: job?.employmentType ?? "full-time",
    experienceLevel: job?.experienceLevel ?? "mid",
    educationLevel: job?.educationLevel ?? "bachelor",
    categoryId: job ? idOf(job.categoryId) : "",
    skills: job?.skills.map(idOf) ?? [],
    min: job?.salary?.minimum?.toString() ?? "",
    max: job?.salary?.maximum?.toString() ?? "",
    deadline: job?.deadline ? job.deadline.slice(0, 10) : "",
  };
}

function buildJobPayload(form: JobFormState, currency: string) {
  return {
    title: form.title,
    description: form.description,
    requirements: splitLines(form.requirements),
    responsibilities: splitLines(form.responsibilities),
    location: form.location,
    employmentType: form.employmentType,
    experienceLevel: form.experienceLevel,
    educationLevel: form.educationLevel,
    categoryId: form.categoryId,
    skills: form.skills,
    ...(form.min || form.max
      ? {
          salary: {
            minimum: form.min ? Number(form.min) : undefined,
            maximum: form.max ? Number(form.max) : undefined,
            currency,
          },
        }
      : {}),
  };
}

/* -------------------------------------------------------------------------- */
/*                         Route components                                   */
/* -------------------------------------------------------------------------- */

export function PostJobPage() {
  return <JobForm />;
}

export function EditJobPage() {
  const { id = "" } = useParams();
  const query = useQuery({
    queryKey: queryKeys.job(id),
    enabled: Boolean(id),
    queryFn: () => jobsService.getById(id).then((r) => r.data),
  });

  if (query.isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 lg:px-8">
        <Spinner label="Loading job details" />
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <ErrorState
          message={(query.error as Error | null)?.message ?? "Job not found."}
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }
  return <JobForm key={query.data._id} job={query.data} />;
}

/* -------------------------------------------------------------------------- */
/*                         Form                                               */
/* -------------------------------------------------------------------------- */

function JobForm({ job }: { job?: Job }) {
  const editing = Boolean(job);
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [form, setForm] = useState<JobFormState>(() => jobToForm(job));
  const [error, setError] = useState("");
  const [aiNotice, setAiNotice] = useState("");

  const initialDeadline = job?.deadline ? job.deadline.slice(0, 10) : "";

  const setField = <K extends keyof JobFormState>(
    key: K,
    value: JobFormState[K],
  ) => setForm((prev) => ({ ...prev, [key]: value }));

  /* ---------- Reference data ---------- */

  const categories = useQuery({
    queryKey: queryKeys.categories,
    queryFn: () => catalogService.categories().then((r) => r.data ?? []),
  });
  const skillList = useQuery({
    queryKey: queryKeys.skills,
    queryFn: () => catalogService.skills().then((r) => r.data ?? []),
  });
  const employers = useQuery({
    queryKey: queryKeys.employers,
    queryFn: () => catalogService.employers().then((r) => r.data ?? []),
  });

  const company = findMyEmployer(employers.data ?? [], user?._id);
  const verified = company?.verificationStatus === "verified";
  const showUnverified = !employers.isLoading && !verified;

  const status = job?.status;
  const canPublishFromEdit =
    editing &&
    (status === "draft" || status === "closed" || status === "expired");

  const selectedSkillNames = useMemo(() => {
    const namesById = new Map(
      (skillList.data ?? []).map((skill) => [skill._id, skill.name]),
    );
    return form.skills
      .map((id) => namesById.get(id))
      .filter((name): name is string => Boolean(name));
  }, [skillList.data, form.skills]);

  /* ---------- Save / publish ---------- */

  const save = useMutation({
    mutationFn: async (intent: Intent) => {
      if (!verified) {
        throw new Error(
          "Your employer account must be verified before you can post jobs.",
        );
      }
      if (!company?._id) {
        throw new Error("No employer profile found for this account.");
      }
      if (form.description.trim().length < MIN_DESCRIPTION_LENGTH) {
        throw new Error(
          `Description must be at least ${MIN_DESCRIPTION_LENGTH} characters.`,
        );
      }

      const base = buildJobPayload(form, job?.salary?.currency ?? "USD");

      if (!job) {
        return jobsService.create({
          ...base,
          companyId: company._id,
          deadline: form.deadline || undefined,
          status: intent === "publish" ? "published" : "draft",
        });
      }

      await jobsService.update(job._id, {
        ...base,
        ...(form.deadline && form.deadline !== initialDeadline
          ? { deadline: form.deadline }
          : {}),
      });
      if (intent === "publish") {
        return jobsService.updateStatus(job._id, "published");
      }
      return undefined;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["jobs"] });
      if (job) {
        await queryClient.invalidateQueries({
          queryKey: queryKeys.job(job._id),
        });
      }
      await navigate("/employer");
    },
    onError: (err: Error) => setError(err.message),
  });

  /* ---------- AI generation ---------- */

  const abortRef = useRef<AbortController | null>(null);
  const snapshotRef = useRef<Pick<
    JobFormState,
    "description" | "requirements" | "responsibilities"
  > | null>(null);

  // Cancel any in-flight stream if the user leaves the page.
  useEffect(() => () => abortRef.current?.abort(), []);

  const generate = useMutation({
    mutationFn: async () => {
      const controller = new AbortController();
      abortRef.current = controller;
      snapshotRef.current = {
        description: form.description,
        requirements: form.requirements,
        responsibilities: form.responsibilities,
      };

      let raw = "";
      try {
        return await jobsService.streamDescription(
          {
            title: form.title.trim(),
            skills: selectedSkillNames,
            experienceLevel: form.experienceLevel,
            employmentType: form.employmentType,
          },
          {
            signal: controller.signal,
            onChunk: (text) => {
              if (controller.signal.aborted) return;
              raw += text;
              const partial = extractPartialJobDescription(raw);
              setForm((prev) => ({
                ...prev,
                description: partial.description,
                requirements: partial.requirements.join("\n"),
                responsibilities: partial.responsibilities.join("\n"),
              }));
            },
          },
        );
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
      }
    },
    onSuccess: (res) => {
      snapshotRef.current = null;
      setForm((prev) => ({
        ...prev,
        description: res.description,
        requirements: res.requirements.join("\n"),
        responsibilities: res.responsibilities.join("\n"),
      }));
      setError("");
      setAiNotice(
        "AI draft generated successfully. Review and edit before publishing.",
      );
    },
    onError: (err: Error) => {
      const snapshot = snapshotRef.current;
      snapshotRef.current = null;
      if (snapshot) setForm((prev) => ({ ...prev, ...snapshot }));

      if (isAbortError(err)) {
        setError("");
        setAiNotice("Generation stopped. Previous text was restored.");
        return;
      }
      setAiNotice("");
      setError(err.message);
    },
  });

  const generateHint = !verified
    ? "Your employer account must be verified to use AI features."
    : form.title.trim().length < MIN_AI_TITLE_LENGTH
      ? "Enter a job title first."
      : selectedSkillNames.length === 0
        ? "Select at least one skill."
        : selectedSkillNames.length > MAX_AI_SKILLS
          ? `Select no more than ${MAX_AI_SKILLS} skills.`
          : "";

  const handleGenerate = () => {
    const hasContent =
      form.description.trim() ||
      form.requirements.trim() ||
      form.responsibilities.trim();

    if (
      hasContent &&
      !window.confirm(
        "Replace the current description, requirements and responsibilities with AI-generated content?",
      )
    ) {
      return;
    }

    setError("");
    setAiNotice("");
    generate.mutate();
  };

  /* ---------- Render ---------- */

  const busy = save.isPending || generate.isPending;

  const readinessItems = [
    {
      label: "Job title provided",
      done: form.title.trim().length >= MIN_AI_TITLE_LENGTH,
    },
    {
      label: `Description (${MIN_DESCRIPTION_LENGTH}+ chars)`,
      done: form.description.trim().length >= MIN_DESCRIPTION_LENGTH,
    },
    {
      label: "Location & category set",
      done: Boolean(form.location.trim() && form.categoryId),
    },
    {
      label: "At least 1 skill selected",
      done: form.skills.length > 0,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Navigation Bar */}
      <div className="flex items-center justify-between">
        <Link
          to="/employer"
          className="group inline-flex items-center gap-2 rounded-full border border-line/80 bg-white px-4 py-2 text-xs font-semibold text-muted shadow-2xs transition-all hover:border-brand-200 hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-150 group-hover:-translate-x-0.5" />
          Back to Employer Dashboard
        </Link>

        {company ? (
          <span className="hidden text-xs font-medium text-muted sm:inline">
            Posting for{" "}
            <span className="font-bold text-ink">{company.name}</span>
          </span>
        ) : null}
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_350px]">
        {/* Form Column */}
        <form
          className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-line/90"
          onSubmit={(event) => {
            event.preventDefault();
            setError("");
            const submitter = (event.nativeEvent as SubmitEvent).submitter;
            const intent = (submitter?.getAttribute("value") ??
              "save") as Intent;
            save.mutate(intent);
          }}
        >
          {/* Card Header */}
          <div className="relative overflow-hidden border-b border-line/80 bg-surface/35 px-6 py-6 sm:px-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 -right-20 h-48 w-48 rounded-full bg-brand-50/80 blur-3xl"
            />
            <div className="relative flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-700 ring-1 ring-brand-100">
                    <Briefcase className="h-3.5 w-3.5" />
                    {editing ? "Listing Editor" : "New Listing"}
                  </span>
                  {status ? (
                    <Badge
                      tone={
                        status === "published"
                          ? "green"
                          : status === "rejected"
                            ? "rose"
                            : status === "closed"
                              ? "slate"
                              : "amber"
                      }
                    >
                      {titleCase(status)}
                    </Badge>
                  ) : null}
                </div>

                <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                  {editing ? "Edit Job Listing" : "Post a New Job"}
                </h1>
                <p className="mt-1 text-sm leading-relaxed text-muted">
                  Verified employers publish instantly, with no admin approval
                  needed. You can also save as a draft to finish later.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-8 p-6 sm:p-8">
            {/* Alerts */}
            {showUnverified ? (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-2xl border border-amber-200/90 bg-amber-50/90 p-4 text-sm leading-relaxed text-amber-950"
              >
                <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700">
                  <ShieldAlert className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-bold">Verification Required</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-amber-900">
                    Your employer account must be verified by an admin before
                    you can create, edit, or publish jobs.
                  </p>
                </div>
              </div>
            ) : null}

            {status === "rejected" ? (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                <span>
                  This job was rejected by an administrator. You can edit it,
                  but it cannot be published.
                </span>
              </div>
            ) : null}

            {/* Section 1: Role Overview & AI Assist */}
            <section className="space-y-5">
              <SectionHeading
                icon={FileText}
                title="Role Overview"
                subtitle="Define the job title or let AI draft your listing copy."
              />

              <Field label="Job Title">
                <Input
                  value={form.title}
                  onChange={(e) => setField("title", e.target.value)}
                  placeholder="e.g. Senior Frontend Developer"
                  required
                />
              </Field>

              <AiAssistPanel
                disabled={Boolean(generateHint) || generate.isPending}
                pending={generate.isPending}
                hint={generateHint}
                notice={aiNotice}
                onGenerate={handleGenerate}
                onCancel={() => abortRef.current?.abort()}
              />

              <Field label="Description">
                <Textarea
                  rows={6}
                  value={form.description}
                  onChange={(e) => setField("description", e.target.value)}
                  readOnly={generate.isPending}
                  placeholder="Describe the role, responsibilities, and team culture..."
                  className="resize-y"
                  required
                />
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted">
                  <span>Minimum {MIN_DESCRIPTION_LENGTH} characters</span>
                  <span className="font-medium">
                    {form.description.trim().length} characters
                  </span>
                </div>
              </Field>

              <div className="grid gap-5 md:grid-cols-2">
                <Field label="Requirements (one per line)">
                  <Textarea
                    rows={5}
                    value={form.requirements}
                    onChange={(e) => setField("requirements", e.target.value)}
                    readOnly={generate.isPending}
                    placeholder="e.g. 5+ years experience with React&#10;Strong understanding of TypeScript"
                    className="resize-y"
                    required
                  />
                </Field>

                <Field label="Responsibilities (one per line)">
                  <Textarea
                    rows={5}
                    value={form.responsibilities}
                    onChange={(e) =>
                      setField("responsibilities", e.target.value)
                    }
                    readOnly={generate.isPending}
                    placeholder="e.g. Lead UI architecture decisions&#10;Mentor junior developers"
                    className="resize-y"
                    required
                  />
                </Field>
              </div>
            </section>

            {/* Section 2: Classification & Compensation */}
            <section className="space-y-5 border-t border-line/80 pt-8">
              <SectionHeading
                icon={DollarSign}
                title="Logistics & Compensation"
                subtitle="Specify work arrangement, candidate seniority, and pay range."
              />

              <div className="grid gap-5 md:grid-cols-2">
                <Field label="Location">
                  <Input
                    value={form.location}
                    onChange={(e) => setField("location", e.target.value)}
                    placeholder="e.g. Remote, San Francisco, CA"
                    required
                  />
                </Field>

                <OptionSelect
                  label="Employment type"
                  value={form.employmentType}
                  options={EMPLOYMENT_TYPES}
                  onChange={(value) => setField("employmentType", value)}
                />

                <OptionSelect
                  label="Experience level"
                  value={form.experienceLevel}
                  options={EXPERIENCE_LEVELS}
                  onChange={(value) => setField("experienceLevel", value)}
                />

                <OptionSelect
                  label="Education level"
                  value={form.educationLevel}
                  options={EDUCATION_LEVELS}
                  onChange={(value) => setField("educationLevel", value)}
                />

                <Field label="Category">
                  <Select
                    value={form.categoryId}
                    onChange={(e) => setField("categoryId", e.target.value)}
                    required
                  >
                    <option value="">Select category</option>
                    {(categories.data ?? []).map((category) => (
                      <option key={category._id} value={category._id}>
                        {category.name}
                      </option>
                    ))}
                  </Select>
                </Field>

                <Field label="Application deadline">
                  <Input
                    type="date"
                    value={form.deadline}
                    onChange={(e) => setField("deadline", e.target.value)}
                  />
                </Field>

                <Field label="Minimum salary (USD)">
                  <Input
                    type="number"
                    value={form.min}
                    onChange={(e) => setField("min", e.target.value)}
                    placeholder="e.g. 80000"
                  />
                </Field>

                <Field label="Maximum salary (USD)">
                  <Input
                    type="number"
                    value={form.max}
                    onChange={(e) => setField("max", e.target.value)}
                    placeholder="e.g. 120000"
                  />
                </Field>
              </div>
            </section>

            {/* Section 3: Skills */}
            <section className="space-y-4 border-t border-line/80 pt-8">
              <SectionHeading
                icon={Tags}
                title="Required Skills"
                subtitle="Select up to 15 skills to power AI matching and candidate discovery."
              />

              <Field label="Skills catalog">
                <SkillsPicker
                  skills={skillList.data ?? []}
                  value={form.skills}
                  max={MAX_AI_SKILLS}
                  onChange={(next) => setField("skills", next)}
                />
              </Field>
            </section>

            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                <span>{error}</span>
              </div>
            ) : null}

            {/* Form Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line/80 pt-6">
              <Link
                to="/employer"
                className="text-xs font-semibold text-muted transition-colors hover:text-ink"
              >
                Cancel and return
              </Link>

              <div className="flex flex-wrap items-center gap-3">
                {editing ? (
                  <>
                    {canPublishFromEdit ? (
                      <Button
                        type="submit"
                        value="publish"
                        variant="secondary"
                        disabled={busy || !verified}
                        className="gap-1.5"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Save &amp; Publish
                      </Button>
                    ) : null}
                    <Button
                      type="submit"
                      value="save"
                      disabled={busy || !verified}
                      className="gap-1.5"
                    >
                      {save.isPending ? (
                        <>
                          <LoaderCircle className="h-4 w-4 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <Check className="h-4 w-4" />
                          Save changes
                        </>
                      )}
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      type="submit"
                      value="draft"
                      variant="secondary"
                      disabled={busy || !verified}
                    >
                      Save as Draft
                    </Button>
                    <Button
                      type="submit"
                      value="publish"
                      disabled={busy || !verified}
                      className="gap-1.5 shadow-sm"
                    >
                      {save.isPending ? (
                        <>
                          <LoaderCircle className="h-4 w-4 animate-spin" />
                          Publishing...
                        </>
                      ) : (
                        <>
                          <Send className="h-3.5 w-3.5" />
                          Publish Job
                        </>
                      )}
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        </form>

        {/* Sidebar Tips & Readiness Column */}
        <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
          {/* Tips Card */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 via-brand-700 to-indigo-800 p-6 text-white shadow-md">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-12 -right-12 h-36 w-36 rounded-full bg-white/10 blur-2xl"
            />
            <div className="relative">
              <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-white/15 text-white ring-1 ring-white/20 backdrop-blur-xs">
                <Lightbulb className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-extrabold tracking-tight">
                Tips for a great listing
              </h3>
              <ul className="mt-4 space-y-3 text-sm leading-relaxed text-white/90">
                <li className="flex items-start gap-2.5">
                  <span className="mt-1 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-white/20 text-white">
                    <Check className="h-2.5 w-2.5" />
                  </span>
                  <span>Use clear, concise requirements.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-1 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-white/20 text-white">
                    <Check className="h-2.5 w-2.5" />
                  </span>
                  <span>Set a realistic application deadline.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-1 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-white/20 text-white">
                    <Check className="h-2.5 w-2.5" />
                  </span>
                  <span>
                    Select relevant skills from the catalog so candidate
                    matching works correctly.
                  </span>
                </li>
              </ul>
            </div>
          </div>

          {/* Listing Readiness Checklist Card */}
          <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/90">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-ink">
              Listing Checklist
            </h3>
            <p className="mt-1 text-xs text-muted">
              Key fields for strong candidate visibility
            </p>
            <ul className="mt-4 space-y-2.5">
              {readinessItems.map((item) => (
                <li
                  key={item.label}
                  className="flex items-center gap-2.5 text-xs font-medium"
                >
                  <span
                    className={`grid h-5 w-5 shrink-0 place-items-center rounded-full transition-colors ${
                      item.done
                        ? "bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200"
                        : "bg-surface text-muted ring-1 ring-line"
                    }`}
                  >
                    <Check className="h-3 w-3" />
                  </span>
                  <span
                    className={
                      item.done ? "text-ink font-semibold" : "text-muted"
                    }
                  >
                    {item.label}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                         Sub-components                                     */
/* -------------------------------------------------------------------------- */

function SectionHeading({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: typeof Briefcase;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
        <Icon className="h-4 w-4" />
      </div>
      <div>
        <h2 className="text-base font-extrabold tracking-tight text-ink sm:text-lg">
          {title}
        </h2>
        <p className="text-xs text-muted">{subtitle}</p>
      </div>
    </div>
  );
}

function AiAssistPanel({
  disabled,
  pending,
  hint,
  notice,
  onGenerate,
  onCancel,
}: {
  disabled: boolean;
  pending: boolean;
  hint: string;
  notice: string;
  onGenerate: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="rounded-2xl border border-brand-200/80 bg-gradient-to-r from-brand-50/80 via-brand-50/45 to-indigo-50/50 p-5 shadow-2xs">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white text-brand-700 shadow-2xs ring-1 ring-brand-100">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-ink">
                AI Job Description Assistant
              </h3>
            </div>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            Quickly generate professional descriptions, requirements, and
            responsibilities using your title, skills (1–{MAX_AI_SKILLS}),
            experience level, and employment type.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={onGenerate}
            className="gap-1.5 border-brand-200 bg-white font-bold text-brand-700 shadow-2xs hover:bg-brand-50"
          >
            {pending ? (
              <>
                <LoaderCircle className="h-4 w-4 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5 text-brand-600" />
                Generate with AI
              </>
            )}
          </Button>
          {pending ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onCancel}
              className="gap-1 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            >
              <Square className="h-3 w-3 fill-current" />
              Stop
            </Button>
          ) : null}
        </div>
      </div>

      {hint && !pending ? (
        <p className="mt-3 flex items-center gap-1.5 rounded-xl border border-amber-200/70 bg-amber-50/80 px-3 py-2 text-xs font-medium text-amber-800">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>{hint}</span>
        </p>
      ) : null}

      {notice ? (
        <p
          role="status"
          className="mt-3 flex items-center gap-1.5 rounded-xl border border-brand-200/70 bg-white/90 px-3 py-2 text-xs font-semibold text-brand-700"
        >
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-brand-600" />
          <span>{notice}</span>
        </p>
      ) : null}
    </div>
  );
}

function OptionSelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly T[];
  onChange: (value: T) => void;
}) {
  return (
    <Field label={label}>
      <Select value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((option) => (
          <option key={option} value={option}>
            {titleCase(option)}
          </option>
        ))}
      </Select>
    </Field>
  );
}

function SkillsPicker({
  skills,
  value,
  max,
  onChange,
}: {
  skills: { _id: string; name: string }[];
  value: string[];
  max: number;
  onChange: (value: string[]) => void;
}) {
  const [query, setQuery] = useState("");

  const selectedSet = useMemo(() => new Set(value), [value]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return skills.filter(
      (skill) =>
        !selectedSet.has(skill._id) && skill.name.toLowerCase().includes(q),
    );
  }, [skills, selectedSet, query]);

  const selectedSkills = useMemo(
    () =>
      value
        .map((id) => skills.find((skill) => skill._id === id))
        .filter((skill): skill is { _id: string; name: string } =>
          Boolean(skill),
        ),
    [skills, value],
  );

  const atMax = value.length >= max;

  const add = (id: string) => {
    if (atMax || selectedSet.has(id)) return;
    onChange([...value, id]);
    setQuery("");
  };

  const remove = (id: string) => {
    onChange(value.filter((skillId) => skillId !== id));
  };

  return (
    <div className="rounded-2xl border border-line/90 bg-surface/40 p-4 sm:p-5">
      {/* Selected Skill Chips */}
      <div className="flex min-h-[3.25rem] flex-wrap items-center gap-2 rounded-xl border border-line/70 bg-white p-3">
        {selectedSkills.length === 0 ? (
          <span className="px-1 text-xs text-muted">
            No skills selected yet — search below to add required skills
          </span>
        ) : (
          selectedSkills.map((skill) => (
            <span
              key={skill._id}
              className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 py-1 pr-2 pl-3 text-xs font-bold text-brand-700 ring-1 ring-brand-200/80"
            >
              <span>{skill.name}</span>
              <button
                type="button"
                aria-label={`Remove ${skill.name}`}
                className="grid h-4 w-4 place-items-center rounded-full text-brand-700/75 transition-colors hover:bg-brand-200/70 hover:text-brand-900"
                onClick={() => remove(skill._id)}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))
        )}
      </div>

      {/* Search & Counter Bar */}
      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search skills to add..."
            disabled={atMax}
            className="pr-9 pl-10"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear skill search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-muted hover:bg-surface hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>

        <span
          className={`inline-flex shrink-0 items-center justify-center rounded-xl border px-3 py-2 text-xs font-bold ${
            atMax
              ? "border-amber-200 bg-amber-50 text-amber-800"
              : "border-line/80 bg-white text-muted"
          }`}
        >
          {value.length}/{max} selected
        </span>
      </div>

      {atMax ? (
        <p className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-amber-700">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>You have reached the maximum limit of {max} skills.</span>
        </p>
      ) : null}

      {/* Available Skills List */}
      <div className="mt-3 max-h-52 overflow-y-auto rounded-xl border border-line/90 bg-white shadow-2xs">
        {filtered.length === 0 ? (
          <p className="px-4 py-4 text-center text-xs text-muted">
            {query.trim()
              ? "No matching skills found."
              : "All available skills selected."}
          </p>
        ) : (
          <ul className="divide-y divide-line/60">
            {filtered.map((skill) => (
              <li key={skill._id}>
                <button
                  type="button"
                  className="group flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition-colors hover:bg-brand-50/55 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={atMax}
                  onClick={() => add(skill._id)}
                >
                  <span className="font-semibold text-ink group-hover:text-brand-700">
                    {skill.name}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-700 ring-1 ring-brand-100 transition-colors group-hover:bg-brand-600 group-hover:text-white">
                    <Plus className="h-3 w-3" />
                    Add
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
