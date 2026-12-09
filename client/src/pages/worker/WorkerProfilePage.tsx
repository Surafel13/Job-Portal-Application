import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Briefcase,
  Check,
  CheckCircle2,
  Eye,
  FileText,
  GraduationCap,
  Link2,
  Loader2,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";
import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { Field, Input, Textarea } from "../../components/ui/Input";
import { ErrorState, Spinner } from "../../components/ui/States";
import { WorkerProfileOverview } from "../../components/worker/WorkerProfileOverview";
import { ApiClientError } from "../../lib/api";
import { queryKeys } from "../../lib/queryKeys";
import { catalogService, resumeService } from "../../services/jobs.service";
import { userService, workerService } from "../../services/platform.service";
import { useAuthStore } from "../../store/authStore";
import type {
  EmploymentType,
  WorkerProfile,
  WorkerSkill,
} from "../../types/models";

type WorkerFormState = {
  professionalSummary: string;
  location: string;
  website: string;
  linkedin: string;
  github: string;
  preferredJobTypes: EmploymentType[];
  preferredLocations: string[];
  preferredWorkTypes: Array<"onsite" | "remote" | "hybrid">;
  minimumSalary: string;
  maximumSalary: string;
  availableFrom: string;
  categoryIds: string[];
  skills: Array<{ skillId: string; name: string; level: WorkerSkill["level"] }>;
  education: Array<{
    institution: string;
    degree: string;
    fieldOfStudy: string;
    startDate: string;
    endDate: string;
    description: string;
  }>;
  experience: Array<{
    company: string;
    jobTitle: string;
    location: string;
    startDate: string;
    endDate: string;
    isCurrent: boolean;
    description: string;
  }>;
};

const emptyEducation = () => ({
  institution: "",
  degree: "",
  fieldOfStudy: "",
  startDate: "",
  endDate: "",
  description: "",
});

const emptyExperience = () => ({
  company: "",
  jobTitle: "",
  location: "",
  startDate: "",
  endDate: "",
  isCurrent: false,
  description: "",
});

const normalizeString = (value: string | undefined) => value?.trim() ?? "";

const toDateInputValue = (value?: string) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
};

const getSkillDisplayName = (
  skillId: string,
  skillList: Array<{ _id: string; name: string }>,
) => skillList.find((skill) => skill._id === skillId)?.name ?? "Unknown skill";

const SECTION_LINKS = [
  { id: "section-basic", label: "Basic Info" },
  { id: "section-links", label: "Links & Salary" },
  { id: "section-skills", label: "Skills & Category" },
  { id: "section-preferences", label: "Preferences" },
  { id: "section-education", label: "Education" },
  { id: "section-experience", label: "Experience" },
];

const JOB_TYPE_LABELS: Record<EmploymentType, string> = {
  "full-time": "Full-time",
  "part-time": "Part-time",
  contract: "Contract",
  internship: "Internship",
  freelance: "Freelance",
};

const WORK_TYPE_LABELS: Record<"onsite" | "remote" | "hybrid", string> = {
  onsite: "On-site",
  remote: "Remote",
  hybrid: "Hybrid",
};

function profileToForm(
  profile: WorkerProfile | null,
  fallbackLocation?: string,
): WorkerFormState {
  return {
    professionalSummary: normalizeString(profile?.professionalSummary),
    location: normalizeString(profile?.location ?? fallbackLocation),
    website: normalizeString(profile?.website),
    linkedin: normalizeString(profile?.linkedin),
    github: normalizeString(profile?.github),
    preferredJobTypes: profile?.preferredJobTypes ?? [],
    preferredLocations: profile?.preferredLocations ?? [],
    preferredWorkTypes: profile?.preferredWorkTypes ?? [],
    minimumSalary: profile?.minimumSalary?.toString() ?? "",
    maximumSalary: profile?.maximumSalary?.toString() ?? "",
    availableFrom: toDateInputValue(profile?.availableFrom),
    categoryIds: profile?.categoryIds ?? [],
    skills: (profile?.skills ?? []).map((skill) => ({
      skillId: skill.skillId,
      name: normalizeString(skill.name),
      level: skill.level ?? "intermediate",
    })),
    education: profile?.education.length
      ? profile.education.map((item) => ({
          institution: normalizeString(item.institution),
          degree: normalizeString(item.degree),
          fieldOfStudy: normalizeString(item.fieldOfStudy),
          startDate: toDateInputValue(item.startDate),
          endDate: toDateInputValue(item.endDate),
          description: normalizeString(item.description),
        }))
      : [emptyEducation()],
    experience: profile?.experience.length
      ? profile.experience.map((item) => ({
          company: normalizeString(item.company),
          jobTitle: normalizeString(item.jobTitle),
          location: normalizeString(item.location),
          startDate: toDateInputValue(item.startDate),
          endDate: toDateInputValue(item.endDate),
          isCurrent: Boolean(item.isCurrent),
          description: normalizeString(item.description),
        }))
      : [emptyExperience()],
  };
}

export function WorkerProfilePage() {
  const [editorVersion, setEditorVersion] = useState(0);
  const worker = useQuery({
    queryKey: queryKeys.worker,
    queryFn: async () => {
      try {
        const res = await workerService.me();
        return res.data;
      } catch (error) {
        if (error instanceof ApiClientError && error.status === 404) {
          return null;
        }
        throw error;
      }
    },
  });

  if (worker.isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 lg:px-8">
        <Spinner label="Loading profile..." />
      </div>
    );
  }

  if (worker.isError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <ErrorState
          message={worker.error.message}
          onRetry={() => void worker.refetch()}
        />
      </div>
    );
  }

  const key = `${worker.data?._id ?? "new"}:${worker.data?.updatedAt ?? ""}:${editorVersion}`;
  return (
    <WorkerProfileEditor
      key={key}
      profile={worker.data ?? null}
      onProfileSaved={() => setEditorVersion((version) => version + 1)}
    />
  );
}

function WorkerProfileEditor({
  profile,
  onProfileSaved,
}: {
  profile: WorkerProfile | null;
  onProfileSaved: () => void;
}) {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("success");
  const [viewMode, setViewMode] = useState<"edit" | "preview">("edit");
  const [fullName, setFullName] = useState(user?.fullName ?? "");
  const [skillSearchQuery, setSkillSearchQuery] = useState("");
  const [categorySearchQuery, setCategorySearchQuery] = useState("");
  const [form, setForm] = useState<WorkerFormState>(() =>
    profileToForm(profile, user?.location),
  );

  const skillList = useQuery({
    queryKey: queryKeys.skills,
    queryFn: () => catalogService.skills().then((r) => r.data ?? []),
  });

  const categoryList = useQuery({
    queryKey: queryKeys.categories,
    queryFn: () => catalogService.categories().then((r) => r.data ?? []),
  });

  const resumes = useQuery({
    queryKey: queryKeys.resumes,
    queryFn: () => resumeService.list().then((r) => r.data ?? []),
  });

  const addEducation = () =>
    setForm((prev) => ({
      ...prev,
      education: [...prev.education, emptyEducation()],
    }));
  const removeEducation = (index: number) =>
    setForm((prev) => ({
      ...prev,
      education:
        prev.education.length > 1
          ? prev.education.filter((_, i) => i !== index)
          : [emptyEducation()],
    }));

  const addExperience = () =>
    setForm((prev) => ({
      ...prev,
      experience: [...prev.experience, emptyExperience()],
    }));
  const removeExperience = (index: number) =>
    setForm((prev) => ({
      ...prev,
      experience:
        prev.experience.length > 1
          ? prev.experience.filter((_, i) => i !== index)
          : [emptyExperience()],
    }));

  const toggleValue = <T extends string>(
    value: T,
    values: T[],
    field: "preferredJobTypes" | "preferredWorkTypes",
  ) => {
    const next = values.includes(value)
      ? values.filter((item) => item !== value)
      : [...values, value];
    setForm((prev) => ({ ...prev, [field]: next }));
  };

  /* --------------------------- Skill/Category helpers --------------------------- */

  const toggleSkill = (skillId: string) => {
    setForm((prev) => {
      const exists = prev.skills.some((skill) => skill.skillId === skillId);
      if (exists) {
        return {
          ...prev,
          skills: prev.skills.filter((skill) => skill.skillId !== skillId),
        };
      }
      return {
        ...prev,
        skills: [
          ...prev.skills,
          {
            skillId,
            name: getSkillDisplayName(skillId, skillList.data ?? []),
            level: "intermediate",
          },
        ],
      };
    });
  };

  const selectCategory = (categoryId: string) => {
    setForm((prev) => ({
      ...prev,
      categoryIds: prev.categoryIds[0] === categoryId ? [] : [categoryId],
    }));
  };

  const buildPayload = () => {
    const education = form.education
      .filter(
        (item) =>
          item.institution.trim() ||
          item.degree.trim() ||
          item.fieldOfStudy.trim(),
      )
      .map((item) => ({
        institution: item.institution.trim(),
        degree: item.degree.trim(),
        fieldOfStudy: item.fieldOfStudy.trim() || undefined,
        startDate: item.startDate
          ? new Date(item.startDate).toISOString()
          : undefined,
        endDate: item.endDate
          ? new Date(item.endDate).toISOString()
          : undefined,
        description: item.description.trim() || undefined,
      }));

    const experience = form.experience
      .filter((item) => item.company.trim() || item.jobTitle.trim())
      .map((item) => ({
        company: item.company.trim(),
        jobTitle: item.jobTitle.trim(),
        location: item.location.trim() || undefined,
        startDate: item.startDate
          ? new Date(item.startDate).toISOString()
          : undefined,
        endDate: item.endDate
          ? new Date(item.endDate).toISOString()
          : undefined,
        isCurrent: Boolean(item.isCurrent),
        description: item.description.trim() || undefined,
      }));

    const payload: Record<string, unknown> = {
      professionalSummary: form.professionalSummary.trim() || undefined,
      location: form.location.trim() || undefined,
      website: form.website.trim() || undefined,
      linkedin: form.linkedin.trim() || undefined,
      github: form.github.trim() || undefined,
      preferredJobTypes: form.preferredJobTypes,
      preferredLocations: form.preferredLocations.filter(Boolean),
      preferredWorkTypes: form.preferredWorkTypes,
      minimumSalary: form.minimumSalary
        ? Number(form.minimumSalary)
        : undefined,
      maximumSalary: form.maximumSalary
        ? Number(form.maximumSalary)
        : undefined,
      availableFrom: form.availableFrom
        ? new Date(form.availableFrom).toISOString()
        : undefined,
      categoryIds: form.categoryIds,
      skills: form.skills
        .filter((skill) => skill.skillId && skill.name.trim())
        .map((skill) => ({
          skillId: skill.skillId,
          name: skill.name.trim(),
          level: skill.level ?? "intermediate",
        })),
      education,
      experience,
    };

    return payload;
  };

  const saveProfile = useMutation({
    mutationFn: async () => {
      const payload = buildPayload();
      if (user) {
        const updatedUser = await userService.update(user._id, {
          fullName: fullName.trim() || undefined,
          location: form.location.trim() || undefined,
        });
        setUser({ ...user, ...updatedUser.data });
      }

      if (profile) {
        return workerService.update(payload);
      }

      return workerService.create(payload);
    },
    onSuccess: (res) => {
      setMessageType("success");
      setMessage("Profile saved successfully.");
      queryClient.setQueryData(queryKeys.worker, res.data);
      void queryClient.invalidateQueries({ queryKey: queryKeys.worker });
      void queryClient.invalidateQueries({ queryKey: queryKeys.resumes });
      onProfileSaved();
    },
    onError: (error: Error) => {
      setMessageType("error");
      setMessage(error.message);
    },
  });

  const upload = useMutation({
    mutationFn: (file: File) => resumeService.upload(file),
    onSuccess: () => {
      setMessageType("success");
      setMessage("Resume uploaded.");
      void queryClient.invalidateQueries({ queryKey: queryKeys.resumes });
      void queryClient.invalidateQueries({ queryKey: queryKeys.worker });
    },
    onError: (error: Error) => {
      setMessageType("error");
      setMessage(error.message);
    },
  });

  const replaceResume = useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) =>
      resumeService.replace(id, file),
    onSuccess: () => {
      setMessageType("success");
      setMessage("Resume replaced.");
      void queryClient.invalidateQueries({ queryKey: queryKeys.resumes });
      void queryClient.invalidateQueries({ queryKey: queryKeys.worker });
    },
    onError: (error: Error) => {
      setMessageType("error");
      setMessage(error.message);
    },
  });

  const removeResume = useMutation({
    mutationFn: (id: string) => resumeService.remove(id),
    onSuccess: () => {
      setMessageType("success");
      setMessage("Resume deleted.");
      void queryClient.invalidateQueries({ queryKey: queryKeys.resumes });
      void queryClient.invalidateQueries({ queryKey: queryKeys.worker });
    },
    onError: (error: Error) => {
      setMessageType("error");
      setMessage(error.message);
    },
  });

  if (skillList.isLoading || categoryList.isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 lg:px-8">
        <Spinner label="Loading catalog and profile data..." />
      </div>
    );
  }

  if (skillList.isError || categoryList.isError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <ErrorState
          message={
            (skillList.error as Error)?.message ??
            (categoryList.error as Error)?.message ??
            "Unable to load your profile."
          }
          onRetry={() => {
            void skillList.refetch();
            void categoryList.refetch();
          }}
        />
      </div>
    );
  }

  const profileCompletion = profile?.profileCompletion ?? 0;
  const selectedCategoryId = form.categoryIds[0] ?? "";

  if (viewMode === "preview" && profile && user) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/80">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-700 ring-1 ring-brand-100">
              <Eye className="h-3.5 w-3.5" /> Preview Mode
            </span>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Employer Profile Preview
            </h1>
            <p className="mt-1 text-sm text-muted">
              This is how your profile appears to prospective employers.
            </p>
          </div>
          <Button variant="outline" onClick={() => setViewMode("edit")}>
            Back to Editor
          </Button>
        </div>
        <WorkerProfileOverview
          user={{ ...user, fullName }}
          profile={profile}
          categories={categoryList.data ?? []}
        />
      </div>
    );
  }

  const filteredSkills = (skillList.data ?? []).filter(
    (skill) =>
      !skillSearchQuery.trim() ||
      skill.name.toLowerCase().includes(skillSearchQuery.toLowerCase()),
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 lg:px-8">
      {/* Top Page Hero Header */}
      <header className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/80 sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-700 ring-1 ring-brand-100">
              Candidate Dashboard
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Worker Profile
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-muted">
              Keep your details updated to match job opportunities and
              application requirements.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-[180px] rounded-2xl border border-line/80 bg-surface/40 px-4 py-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-muted">Completion</span>
                <span className="font-bold text-brand-700">
                  {profileCompletion}%
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-line/70">
                <div
                  className="h-full rounded-full bg-brand-600 transition-all duration-500"
                  style={{
                    width: `${Math.min(100, Math.max(0, profileCompletion))}%`,
                  }}
                />
              </div>
            </div>

            {profile ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => setViewMode("preview")}
              >
                <Eye className="h-4 w-4" />
                Preview Profile
              </Button>
            ) : null}
          </div>
        </div>

        {/* Quick-Jump Section Navigation */}
        <nav
          aria-label="Profile sections"
          className="mt-6 flex items-center gap-2 overflow-x-auto border-t border-line/80 pt-4 pb-1"
        >
          {SECTION_LINKS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className="shrink-0 rounded-full border border-line/80 bg-surface/40 px-3.5 py-1.5 text-xs font-semibold text-muted transition-all hover:border-brand-300 hover:bg-brand-50/60 hover:text-brand-700"
            >
              {item.label}
            </a>
          ))}
        </nav>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_350px] lg:items-start">
        {/* Main Editor Form */}
        <form
          className="space-y-6"
          onSubmit={(event) => {
            event.preventDefault();
            saveProfile.mutate();
          }}
        >
          {/* Section 1: Basic Information */}
          <section
            id="section-basic"
            className="scroll-mt-6 space-y-6 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/80 sm:p-8"
          >
            <div className="flex items-start gap-3.5 border-b border-line/80 pb-5">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                <User className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-ink">
                  Basic Information
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Your identity, current location, and headline overview.
                </p>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Full name">
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </Field>
              <Field label="Location">
                <Input
                  value={form.location}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, location: e.target.value }))
                  }
                  placeholder="e.g. San Francisco, CA"
                />
              </Field>
            </div>

            <Field label="Professional summary">
              <Textarea
                rows={4}
                value={form.professionalSummary}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    professionalSummary: e.target.value,
                  }))
                }
                placeholder="Write a short summary about your background, career goals, and core strengths..."
                className="resize-y"
              />
              <div className="mt-1.5 flex justify-end">
                <span className="text-[11px] text-muted">
                  {form.professionalSummary.length} characters
                </span>
              </div>
            </Field>
          </section>

          {/* Section 2: Online Profiles & Financial Expectations */}
          <section
            id="section-links"
            className="scroll-mt-6 space-y-6 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/80 sm:p-8"
          >
            <div className="flex items-start gap-3.5 border-b border-line/80 pb-5">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                <Link2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-ink">
                  Links & Availability
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Portfolio URLs, start availability, and target salary range.
                </p>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Website URL">
                <Input
                  type="url"
                  value={form.website}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, website: e.target.value }))
                  }
                  placeholder="https://yourwebsite.com"
                />
              </Field>
              <Field label="LinkedIn profile">
                <Input
                  type="url"
                  value={form.linkedin}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, linkedin: e.target.value }))
                  }
                  placeholder="https://linkedin.com/in/username"
                />
              </Field>
              <Field label="GitHub profile">
                <Input
                  type="url"
                  value={form.github}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, github: e.target.value }))
                  }
                  placeholder="https://github.com/username"
                />
              </Field>
              <Field label="Available from">
                <Input
                  type="date"
                  value={form.availableFrom}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      availableFrom: e.target.value,
                    }))
                  }
                />
              </Field>
              <Field label="Minimum salary expectation (USD)">
                <Input
                  type="number"
                  min="0"
                  value={form.minimumSalary}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      minimumSalary: e.target.value,
                    }))
                  }
                  placeholder="e.g. 60000"
                />
              </Field>
              <Field label="Maximum salary expectation (USD)">
                <Input
                  type="number"
                  min="0"
                  value={form.maximumSalary}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      maximumSalary: e.target.value,
                    }))
                  }
                  placeholder="e.g. 100000"
                />
              </Field>
            </div>
          </section>

          {/* Section 3: Skills & Category */}
          <section
            id="section-skills"
            className="scroll-mt-6 space-y-6 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/80 sm:p-8"
          >
            <div className="flex items-start gap-3.5 border-b border-line/80 pb-5">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-ink">
                  Skills & Classification
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Highlight your technical strengths and primary role category.
                </p>
              </div>
            </div>

            {/* Skills Multi-select */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <label className="text-sm font-semibold text-ink">Skills</label>
                {form.skills.length > 0 ? (
                  <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700 ring-1 ring-brand-100">
                    {form.skills.length} selected
                  </span>
                ) : null}
              </div>

              <div className="space-y-3 rounded-2xl border border-line bg-surface/30 p-4">
                {/* Search input for quick filtering */}
                {(skillList.data ?? []).length > 8 ? (
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                    <Input
                      value={skillSearchQuery}
                      onChange={(e) => setSkillSearchQuery(e.target.value)}
                      placeholder="Filter skills..."
                      className="bg-white pl-8 text-xs"
                    />
                  </div>
                ) : null}

                <div className="flex max-h-52 flex-wrap gap-2 overflow-y-auto pr-1">
                  {filteredSkills.map((skill) => {
                    const isSelected = form.skills.some(
                      (s) => s.skillId === skill._id,
                    );
                    return (
                      <button
                        key={skill._id}
                        type="button"
                        onClick={() => toggleSkill(skill._id)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all duration-150 ${
                          isSelected
                            ? "bg-brand-50 text-brand-700 ring-1 ring-brand-200 shadow-sm"
                            : "border border-line bg-white text-muted hover:border-brand-300 hover:text-ink"
                        }`}
                      >
                        {isSelected ? (
                          <Check className="h-3 w-3 text-brand-700" />
                        ) : null}
                        {skill.name}
                        {isSelected ? (
                          <X className="ml-0.5 h-3 w-3 opacity-70" />
                        ) : null}
                      </button>
                    );
                  })}
                  {filteredSkills.length === 0 ? (
                    <p className="text-xs text-muted">
                      {skillSearchQuery
                        ? "No matching skills found."
                        : "No skills available."}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Category Single-select */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <label className="text-sm font-semibold text-ink">
                  Category
                </label>
                {selectedCategoryId ? (
                  <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700 ring-1 ring-brand-100">
                    1 selected
                  </span>
                ) : null}
              </div>

              <div className="space-y-3 rounded-2xl border border-line bg-surface/30 p-4">
                {/* Selected Category Pill Display */}
                {selectedCategoryId ? (
                  <div className="flex min-h-[2rem] items-center gap-2">
                    {(() => {
                      const selectedCat = (categoryList.data ?? []).find(
                        (c) => c._id === selectedCategoryId,
                      );
                      if (!selectedCat) return null;
                      return (
                        <span
                          key={selectedCat._id}
                          className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 ring-1 ring-brand-100"
                        >
                          <Check className="h-3 w-3" />
                          {selectedCat.name}
                          <button
                            type="button"
                            aria-label={`Remove ${selectedCat.name}`}
                            className="grid h-4 w-4 place-items-center rounded-full text-brand-700/70 transition-colors hover:bg-brand-100 hover:text-brand-700"
                            onClick={() => selectCategory("")}
                          >
                            ×
                          </button>
                        </span>
                      );
                    })()}
                  </div>
                ) : (
                  <span className="block text-xs text-muted">
                    No category selected yet
                  </span>
                )}

                {/* Input Search */}
                <div className="flex items-center justify-between gap-3">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                    <Input
                      value={categorySearchQuery ?? ""}
                      onChange={(e) => setCategorySearchQuery?.(e.target.value)}
                      placeholder="Search categories..."
                      className="w-full bg-white pl-8 text-xs"
                    />
                  </div>
                  <span className="shrink-0 rounded-md bg-white px-2 py-1 text-xs font-semibold text-muted ring-1 ring-line">
                    {selectedCategoryId ? "1/1" : "0/1"}
                  </span>
                </div>

                {/* Scrollable List Panel */}
                <div className="max-h-44 overflow-y-auto rounded-xl border border-line bg-white shadow-sm">
                  {(() => {
                    const filteredCategories = (categoryList.data ?? []).filter(
                      (cat) =>
                        !categorySearchQuery ||
                        cat.name
                          .toLowerCase()
                          .includes(categorySearchQuery.toLowerCase()),
                    );

                    if (filteredCategories.length === 0) {
                      return (
                        <p className="px-4 py-3 text-xs text-muted">
                          {categorySearchQuery
                            ? "No matching categories."
                            : "No categories available."}
                        </p>
                      );
                    }

                    return (
                      <ul className="divide-y divide-line/60">
                        {filteredCategories.map((category) => {
                          const isSelected =
                            selectedCategoryId === category._id;
                          return (
                            <li key={category._id}>
                              <button
                                type="button"
                                className={`flex w-full items-center justify-between px-4 py-2.5 text-left text-xs transition-colors ${
                                  isSelected
                                    ? "bg-brand-50/70"
                                    : "hover:bg-brand-50/40"
                                }`}
                                onClick={() => selectCategory(category._id)}
                              >
                                <span
                                  className={`font-medium ${
                                    isSelected
                                      ? "font-bold text-brand-700"
                                      : "text-ink"
                                  }`}
                                >
                                  {category.name}
                                </span>
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700">
                                  {isSelected ? (
                                    <>
                                      <Check className="h-3 w-3" /> Selected
                                    </>
                                  ) : (
                                    "+ Select"
                                  )}
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    );
                  })()}
                </div>
              </div>
            </div>
          </section>

          {/* Section 4: Work Preferences */}
          <section
            id="section-preferences"
            className="scroll-mt-6 space-y-6 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/80 sm:p-8"
          >
            <div className="flex items-start gap-3.5 border-b border-line/80 pb-5">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                <SlidersHorizontal className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-ink">
                  Work Preferences
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Employment structures, workplace settings, and preferred cities.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <label className="text-sm font-semibold text-ink">
                Preferred job types
              </label>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    "full-time",
                    "part-time",
                    "contract",
                    "internship",
                    "freelance",
                  ] as EmploymentType[]
                ).map((type) => {
                  const active = form.preferredJobTypes.includes(type);
                  return (
                    <button
                      key={type}
                      type="button"
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 ${
                        active
                          ? "bg-brand-50 text-brand-700 ring-1 ring-brand-200 shadow-sm"
                          : "border border-line bg-white text-muted hover:border-brand-300 hover:text-ink"
                      }`}
                      onClick={() =>
                        toggleValue(
                          type,
                          form.preferredJobTypes,
                          "preferredJobTypes",
                        )
                      }
                    >
                      {active ? <Check className="h-3.5 w-3.5" /> : null}
                      {JOB_TYPE_LABELS[type]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              <label className="text-sm font-semibold text-ink">
                Preferred work environments
              </label>
              <div className="flex flex-wrap gap-2">
                {(
                  ["onsite", "remote", "hybrid"] as Array<
                    "onsite" | "remote" | "hybrid"
                  >
                ).map((type) => {
                  const active = form.preferredWorkTypes.includes(type);
                  return (
                    <button
                      key={type}
                      type="button"
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 ${
                        active
                          ? "bg-brand-50 text-brand-700 ring-1 ring-brand-200 shadow-sm"
                          : "border border-line bg-white text-muted hover:border-brand-300 hover:text-ink"
                      }`}
                      onClick={() =>
                        toggleValue(
                          type,
                          form.preferredWorkTypes,
                          "preferredWorkTypes",
                        )
                      }
                    >
                      {active ? <Check className="h-3.5 w-3.5" /> : null}
                      {WORK_TYPE_LABELS[type]}
                    </button>
                  );
                })}
              </div>
            </div>

            <Field label="Preferred locations (one per line or comma-separated)">
              <Textarea
                rows={3}
                value={form.preferredLocations.join("\n")}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    preferredLocations: e.target.value
                      .split(/\n|,/)
                      .map((value) => value.trim())
                      .filter(Boolean),
                  }))
                }
                placeholder="e.g. New York, Remote, London"
                className="resize-y"
              />
            </Field>
          </section>

          {/* Section 5: Education Section */}
          <section
            id="section-education"
            className="scroll-mt-6 space-y-6 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/80 sm:p-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/80 pb-5">
              <div className="flex items-start gap-3.5">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-ink">
                    Education History
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Academic degrees, certifications, and institutions.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={addEducation}
                className="gap-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" /> Add Education
              </Button>
            </div>

            <div className="space-y-5">
              {form.education.map((education, index) => (
                <div
                  key={`education-${index}`}
                  className="space-y-4 rounded-2xl border border-line/80 bg-surface/25 p-5 transition-colors hover:border-line"
                >
                  <div className="flex items-center justify-between border-b border-line/60 pb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-6 w-6 place-items-center rounded-full bg-brand-50 text-[11px] font-bold text-brand-700 ring-1 ring-brand-200">
                        {index + 1}
                      </span>
                      <span className="text-xs font-bold uppercase tracking-wider text-muted">
                        Education #{index + 1}
                      </span>
                    </div>
                    {form.education.length > 1 ? (
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 hover:text-rose-700"
                        onClick={() => removeEducation(index)}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    ) : null}
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Institution">
                      <Input
                        value={education.institution}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            education: prev.education.map((item, i) =>
                              i === index
                                ? { ...item, institution: e.target.value }
                                : item,
                            ),
                          }))
                        }
                        placeholder="e.g. Stanford University"
                      />
                    </Field>
                    <Field label="Degree">
                      <Input
                        value={education.degree}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            education: prev.education.map((item, i) =>
                              i === index
                                ? { ...item, degree: e.target.value }
                                : item,
                            ),
                          }))
                        }
                        placeholder="e.g. Bachelor of Science"
                      />
                    </Field>
                    <Field label="Field of study">
                      <Input
                        value={education.fieldOfStudy}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            education: prev.education.map((item, i) =>
                              i === index
                                ? { ...item, fieldOfStudy: e.target.value }
                                : item,
                            ),
                          }))
                        }
                        placeholder="e.g. Computer Science"
                      />
                    </Field>
                    <Field label="Description">
                      <Input
                        value={education.description}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            education: prev.education.map((item, i) =>
                              i === index
                                ? { ...item, description: e.target.value }
                                : item,
                            ),
                          }))
                        }
                        placeholder="Honors, activities..."
                      />
                    </Field>
                    <Field label="Start date">
                      <Input
                        type="date"
                        value={education.startDate}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            education: prev.education.map((item, i) =>
                              i === index
                                ? { ...item, startDate: e.target.value }
                                : item,
                            ),
                          }))
                        }
                      />
                    </Field>
                    <Field label="End date">
                      <Input
                        type="date"
                        value={education.endDate}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            education: prev.education.map((item, i) =>
                              i === index
                                ? { ...item, endDate: e.target.value }
                                : item,
                            ),
                          }))
                        }
                      />
                    </Field>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Section 6: Experience Section */}
          <section
            id="section-experience"
            className="scroll-mt-6 space-y-6 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/80 sm:p-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/80 pb-5">
              <div className="flex items-start gap-3.5">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                  <Briefcase className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-ink">
                    Work Experience
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Previous roles, companies, and notable accomplishments.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={addExperience}
                className="gap-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" /> Add Experience
              </Button>
            </div>

            <div className="space-y-5">
              {form.experience.map((experience, index) => (
                <div
                  key={`experience-${index}`}
                  className="space-y-4 rounded-2xl border border-line/80 bg-surface/25 p-5 transition-colors hover:border-line"
                >
                  <div className="flex items-center justify-between border-b border-line/60 pb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-6 w-6 place-items-center rounded-full bg-brand-50 text-[11px] font-bold text-brand-700 ring-1 ring-brand-200">
                        {index + 1}
                      </span>
                      <span className="text-xs font-bold uppercase tracking-wider text-muted">
                        Experience #{index + 1}
                      </span>
                      {experience.isCurrent ? (
                        <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700 ring-1 ring-brand-200">
                          Current
                        </span>
                      ) : null}
                    </div>
                    {form.experience.length > 1 ? (
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 hover:text-rose-700"
                        onClick={() => removeExperience(index)}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    ) : null}
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Company">
                      <Input
                        value={experience.company}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            experience: prev.experience.map((item, i) =>
                              i === index
                                ? { ...item, company: e.target.value }
                                : item,
                            ),
                          }))
                        }
                        placeholder="e.g. Acme Inc."
                      />
                    </Field>
                    <Field label="Job title">
                      <Input
                        value={experience.jobTitle}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            experience: prev.experience.map((item, i) =>
                              i === index
                                ? { ...item, jobTitle: e.target.value }
                                : item,
                            ),
                          }))
                        }
                        placeholder="e.g. Senior Frontend Developer"
                      />
                    </Field>
                    <Field label="Location">
                      <Input
                        value={experience.location}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            experience: prev.experience.map((item, i) =>
                              i === index
                                ? { ...item, location: e.target.value }
                                : item,
                            ),
                          }))
                        }
                        placeholder="e.g. Remote"
                      />
                    </Field>
                    <div className="flex items-center pt-2 md:pt-7">
                      <label
                        htmlFor={`current-role-${index}`}
                        className="inline-flex cursor-pointer select-none items-center gap-2.5 rounded-xl border border-line/80 bg-white px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:border-brand-300"
                      >
                        <input
                          type="checkbox"
                          id={`current-role-${index}`}
                          checked={experience.isCurrent}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              experience: prev.experience.map((item, i) =>
                                i === index
                                  ? { ...item, isCurrent: e.target.checked }
                                  : item,
                              ),
                            }))
                          }
                          className="h-4 w-4 rounded border-line text-brand-600 focus:ring-brand-500"
                        />
                        <span>I currently work here</span>
                      </label>
                    </div>
                    <Field label="Start date">
                      <Input
                        type="date"
                        value={experience.startDate}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            experience: prev.experience.map((item, i) =>
                              i === index
                                ? { ...item, startDate: e.target.value }
                                : item,
                            ),
                          }))
                        }
                      />
                    </Field>
                    <Field
                      label={
                        experience.isCurrent
                          ? "End date (Present)"
                          : "End date"
                      }
                    >
                      <Input
                        type="date"
                        value={experience.endDate}
                        disabled={experience.isCurrent}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            experience: prev.experience.map((item, i) =>
                              i === index
                                ? { ...item, endDate: e.target.value }
                                : item,
                            ),
                          }))
                        }
                      />
                    </Field>
                    <div className="md:col-span-2">
                      <Field label="Description">
                        <Textarea
                          rows={3}
                          value={experience.description}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              experience: prev.experience.map((item, i) =>
                                i === index
                                  ? { ...item, description: e.target.value }
                                  : item,
                              ),
                            }))
                          }
                          placeholder="Describe your key responsibilities and achievements..."
                          className="resize-y"
                        />
                      </Field>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Sticky Footer Actions */}
          <div className="sticky bottom-4 z-20 flex flex-col gap-3 rounded-2xl border border-line bg-white/95 p-4 shadow-lg backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
            <div className="flex-1">
              {message ? (
                <div
                  role="status"
                  className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                    messageType === "error"
                      ? "border border-rose-200 bg-rose-50 text-rose-700"
                      : "border border-brand-200 bg-brand-50 text-brand-700"
                  }`}
                >
                  {messageType === "error" ? (
                    <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-700" />
                  )}
                  <span>{message}</span>
                  <button
                    type="button"
                    onClick={() => setMessage("")}
                    aria-label="Dismiss notification"
                    className="ml-1 opacity-70 hover:opacity-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <p className="text-xs text-muted">
                  Remember to save your changes before leaving this page.
                </p>
              )}
            </div>

            <Button
              type="submit"
              disabled={saveProfile.isPending}
              className="inline-flex items-center justify-center gap-2 px-8 shadow-sm"
            >
              {saveProfile.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving changes...
                </>
              ) : profile ? (
                "Save profile"
              ) : (
                "Create profile"
              )}
            </Button>
          </div>
        </form>

        {/* Sidebar Resume Manager */}
        <aside className="space-y-6 lg:sticky lg:top-6">
          <div className="space-y-5 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/80">
            <div className="flex items-start gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-ink">Resumes</h2>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Upload or manage your resume files. Replacing a document
                  preserves your existing job applications.
                </p>
              </div>
            </div>

            {/* Upload Area */}
            <div>
              <label
                htmlFor="worker-upload-resume"
                className="group flex cursor-pointer flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/30 px-4 py-6 text-center transition-all hover:border-brand-400 hover:bg-brand-50/70"
              >
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white text-brand-700 shadow-sm ring-1 ring-brand-100 transition-transform duration-200 group-hover:scale-105">
                  {upload.isPending ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Upload className="h-5 w-5" />
                  )}
                </span>
                <div>
                  <span className="block text-xs font-bold text-ink">
                    {upload.isPending
                      ? "Uploading resume..."
                      : "Click to upload PDF or DOCX"}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-muted">
                    Maximum file size: 5MB
                  </span>
                </div>
              </label>
              <input
                id="worker-upload-resume"
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) upload.mutate(file);
                  event.target.value = "";
                }}
              />
            </div>

            {/* Resume List with replace & delete actions */}
            <div className="space-y-2.5 border-t border-line/80 pt-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-muted">
                  Uploaded Files
                </span>
                <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-muted">
                  {(resumes.data ?? []).length}
                </span>
              </div>

              {resumes.isLoading ? (
                <div className="flex items-center gap-2 py-3 text-xs text-muted">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Loading resumes...</span>
                </div>
              ) : resumes.isError ? (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {(resumes.error as Error)?.message ??
                    "Unable to load resumes."}
                </p>
              ) : (resumes.data ?? []).length === 0 ? (
                <div className="rounded-2xl border border-line/70 bg-surface/30 px-4 py-5 text-center">
                  <p className="text-xs font-medium text-muted">
                    No resumes uploaded yet.
                  </p>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {(resumes.data ?? []).map((resume) => (
                    <li
                      key={resume._id}
                      className="group flex items-center gap-3 rounded-2xl border border-line/80 bg-surface/30 p-3 transition-all hover:border-brand-200 hover:bg-white hover:shadow-sm"
                    >
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-brand-700 shadow-sm ring-1 ring-line/70">
                        <FileText className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-ink">
                          {resume.fileName ?? "Resume"}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted">
                          {resume.mimeType?.toUpperCase() ?? "FILE"}
                          {resume.size
                            ? ` · ${(resume.size / 1024).toFixed(0)} KB`
                            : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {/* Replace */}
                        <label
                          htmlFor={`replace-resume-${resume._id}`}
                          className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-brand-700 transition-colors hover:bg-brand-50"
                          title="Replace resume"
                        >
                          {replaceResume.isPending ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Upload className="h-3.5 w-3.5" />
                          )}
                        </label>
                        <input
                          id={`replace-resume-${resume._id}`}
                          type="file"
                          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                          className="sr-only"
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (file) {
                              replaceResume.mutate({ id: resume._id, file });
                            }
                            event.target.value = "";
                          }}
                        />
                        {/* Delete */}
                        <button
                          type="button"
                          className="grid h-8 w-8 place-items-center rounded-lg text-rose-600 transition-colors hover:bg-rose-50"
                          title="Delete resume"
                          onClick={() => {
                            if (
                              window.confirm(
                                "Are you sure you want to delete this resume?",
                              )
                            ) {
                              removeResume.mutate(resume._id);
                            }
                          }}
                          disabled={removeResume.isPending}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
