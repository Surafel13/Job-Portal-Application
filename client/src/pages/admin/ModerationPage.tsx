import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  AlertTriangle,
  Bot,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  DollarSign,
  History,
  Loader2,
  MapPin,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";

interface ModerationIssue {
  category: string;
  severity?: string;
  message?: string;
  evidence?: string;
  detail?: string;
}

interface ModerationAuditEntry {
  action?: string;
  note?: string;
  createdAt?: string;
  actorName?: string;
  adminId?: { fullName?: string };
  at?: string;
  reason?: string;
}

interface ModerationStat {
  _id: { status?: string; risk?: string };
  count: number;
}

interface ModerationItem {
  _id: string;
  title?: string;
  companyName?: string;
  companyId?: { name?: string; verificationStatus?: string };
  jobId?: {
    location?: string;
    description?: string;
    requirements?: string[];
    responsibilities?: string[];
    salary?: { minimum?: number; maximum?: number; currency?: string };
  };
  status: string;
  riskLevel?: string;
  createdAt?: string;
  ai?: {
    issues?: ModerationIssue[];
    summary?: string;
    score?: number;
    riskLevel?: string;
    riskScore?: number;
    recommendedAction?: string;
    explanation?: string;
  };
  audit?: ModerationAuditEntry[];
  [key: string]: unknown;
}

interface ModerationListResponse {
  stats?: ModerationStat[];
  items?: ModerationItem[];
  totalPages?: number;
}

interface ModerationDetailResponse {
  record: ModerationItem;
  history: ModerationItem[];
}
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Input, Select, Textarea } from "../../components/ui/Input";
import { ErrorState, Spinner } from "../../components/ui/States";
import { request } from "../../lib/api";
import { titleCase } from "../../lib/format";

const statuses = [
  "analyzing",
  "pending_review",
  "analysis_failed",
  "approved",
  "rejected",
  "changes_requested",
];

const statusBadgeTone: Record<
  string,
  "amber" | "blue" | "green" | "rose" | "slate"
> = {
  analyzing: "blue",
  pending_review: "amber",
  analysis_failed: "rose",
  approved: "green",
  rejected: "rose",
  changes_requested: "amber",
};

const riskBadgeStyle: Record<string, string> = {
  low: "border-emerald-200/80 bg-emerald-50 text-emerald-700",
  medium: "border-amber-200/80 bg-amber-50 text-amber-800",
  high: "border-rose-200/80 bg-rose-50 text-rose-700",
};

export function ModerationPage() {
  const [f, setF] = useState({
    page: 1,
    search: "",
    status: "",
    riskLevel: "",
    sort: "-createdAt",
  });
  const [id, setId] = useState("");

  const set = (patch: Partial<typeof f>) => setF({ ...f, page: 1, ...patch });
  const params = Object.fromEntries(Object.entries(f).filter(([, v]) => v));

  const list = useQuery({
    queryKey: ["moderation", params],
    refetchInterval: 15000,
    queryFn: () =>
      request<ModerationListResponse>("get", "/moderation", { params }).then((r) => r.data),
  });

  if (list.isLoading) {
    return (
      <div className="rounded-3xl bg-white py-16 shadow-sm ring-1 ring-line/90">
        <Spinner label="Loading moderation queue..." />
      </div>
    );
  }

  if (list.isError) {
    return (
      <ErrorState
        message={list.error.message}
        onRetry={() => void list.refetch()}
      />
    );
  }

  const stats = list.data?.stats ?? [];
  const items = list.data?.items ?? [];
  const totalPages = Math.max(1, list.data?.totalPages ?? 1);

  const count = (test: (k: ModerationStat["_id"]) => boolean) =>
    stats
      .filter((s) => test(s._id))
      .reduce((n: number, s) => n + s.count, 0);

  const options = (values: string[]) =>
    values.map((v) => (
      <option key={v} value={v}>
        {titleCase(v)}
      </option>
    ));

  const hasFilters = Boolean(f.search || f.status || f.riskLevel);

  const kpiItems: {
    label: string;
    value: number;
    icon: LucideIcon;
    accentColor: string;
    iconBg: string;
  }[] = [
    {
      label: "Awaiting review",
      value: count((k) => k.status === "pending_review"),
      icon: Clock3,
      accentColor: "text-amber-600",
      iconBg: "bg-amber-50 ring-amber-100",
    },
    {
      label: "High risk",
      value: count((k) => k.riskLevel === "high"),
      icon: ShieldAlert,
      accentColor: "text-rose-600",
      iconBg: "bg-rose-50 ring-rose-100",
    },
    {
      label: "Analysis failed",
      value: count((k) => k.status === "analysis_failed"),
      icon: AlertTriangle,
      accentColor: "text-orange-600",
      iconBg: "bg-orange-50 ring-orange-100",
    },
    {
      label: "Rejected",
      value: count((k) => k.status === "rejected"),
      icon: XCircle,
      accentColor: "text-slate-600",
      iconBg: "bg-slate-100 ring-slate-200/80",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Clean Page Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-700 ring-1 ring-brand-100">
            <Bot className="h-3.5 w-3.5" />
            Trust &amp; Safety AI
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            AI moderation center
          </h1>
          <p className="mt-1 text-sm text-muted">
            AI results are advice. You make the decision.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200/80 bg-emerald-50/80 px-3.5 py-1.5 text-xs font-semibold text-emerald-700">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            Auto-sync · 15s
          </div>

          <button
            type="button"
            onClick={() => void list.refetch()}
            disabled={list.isFetching}
            aria-label="Refresh moderation queue"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-semibold text-ink shadow-2xs transition-all hover:border-brand-200 hover:bg-brand-50/50 hover:text-brand-700 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${list.isFetching ? "animate-spin text-brand-600" : "text-muted"}`}
            />
            <span>Refresh</span>
          </button>
        </div>
      </header>

      {/* Card 1: Unified Summary Metrics Strip */}
      <section className="grid divide-y divide-line/80 overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-line/90 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        {kpiItems.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="flex items-center justify-between gap-4 p-5 sm:p-6"
            >
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-muted">
                  {item.label}
                </p>
                <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                  {item.value}
                </p>
              </div>
              <div
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ring-1 ${item.iconBg}`}
              >
                <Icon className={`h-5 w-5 ${item.accentColor}`} />
              </div>
            </div>
          );
        })}
      </section>

      {/* Card 2: Unified Filters, Queue List & Pagination */}
      <section className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-line/90">
        {/* Filter Toolbar */}
        <div className="border-b border-line/80 bg-surface/35 p-4 sm:p-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(220px,1.3fr)_repeat(3,minmax(0,1fr))]">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input
                aria-label="Search"
                placeholder="Search job or employer"
                value={f.search}
                onChange={(e) => set({ search: e.target.value })}
                className="pr-9 pl-10"
              />
              {f.search ? (
                <button
                  type="button"
                  onClick={() => set({ search: "" })}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-muted transition-colors hover:bg-surface hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>

            <Select
              aria-label="Status"
              value={f.status}
              onChange={(e) => set({ status: e.target.value })}
            >
              <option value="">All statuses</option>
              {options(statuses)}
            </Select>

            <Select
              aria-label="Risk"
              value={f.riskLevel}
              onChange={(e) => set({ riskLevel: e.target.value })}
            >
              <option value="">All risk levels</option>
              {options(["low", "medium", "high"])}
            </Select>

            <Select
              aria-label="Sort"
              value={f.sort}
              onChange={(e) => set({ sort: e.target.value })}
            >
              <option value="-createdAt">Newest</option>
              <option value="createdAt">Oldest</option>
              <option value="-ai.riskScore">Highest risk</option>
              <option value="ai.riskScore">Lowest risk</option>
            </Select>
          </div>

          {hasFilters ? (
            <div className="mt-3 flex items-center justify-between pt-1 text-xs">
              <span className="text-muted">
                Active filters ·{" "}
                <span className="font-bold text-ink">{items.length}</span>{" "}
                {items.length === 1 ? "result" : "results"} on this page
              </span>
              <button
                type="button"
                onClick={() => set({ search: "", status: "", riskLevel: "" })}
                className="inline-flex items-center gap-1 font-bold text-brand-700 hover:underline"
              >
                <X className="h-3.5 w-3.5" />
                Reset filters
              </button>
            </div>
          ) : null}
        </div>

        {/* Moderation Queue Rows */}
        {items.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <p className="mt-3.5 text-sm font-bold text-ink">
              No jobs match. New submissions appear here.
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs text-muted">
              Adjust your search or status filters above, or wait for incoming
              job posts to be queued for AI screening.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-line/80">
            {items.map((m) => {
              const expanded = id === m._id;
              const riskLevel = m.ai?.riskLevel as string | undefined;
              const riskScore = m.ai?.riskScore;
              const issues = m.ai?.issues ?? [];

              return (
                <div
                  key={m._id}
                  className={`transition-colors ${expanded ? "bg-brand-50/20" : ""}`}
                >
                  <button
                    type="button"
                    className="group flex w-full items-start justify-between gap-4 px-5 py-4.5 text-left transition-colors hover:bg-surface/45 sm:px-6"
                    aria-expanded={expanded}
                    onClick={() => setId(expanded ? "" : m._id)}
                  >
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <p className="text-base font-extrabold text-ink transition-colors group-hover:text-brand-700">
                          {m.title}
                        </p>

                        <Badge tone={statusBadgeTone[m.status ?? "Unknown"] ?? "slate"}>
                          {titleCase(m.status ?? "Unknown")}
                        </Badge>

                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                            (riskLevel && riskBadgeStyle[riskLevel]) ||
                            "border-line bg-surface/70 text-muted"
                          }`}
                        >
                          <ShieldAlert className="h-3 w-3" />
                          <span>
                            Risk: {riskScore ?? "not scored"}
                            {riskLevel ? ` (${titleCase(riskLevel)})` : ""}
                          </span>
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-muted">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-ink/85">
                          <Building2 className="h-3.5 w-3.5 text-brand-700" />
                          {m.companyName}
                        </span>

                        {issues.length > 0 ? (
                          <>
                            <span>·</span>
                            <span className="font-semibold text-rose-700">
                              {issues
                                .map((i) => titleCase(i.category))
                                .join(", ")}
                            </span>
                          </>
                        ) : null}
                      </div>
                    </div>

                    <div
                      className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl border transition-all duration-200 ${
                        expanded
                          ? "border-brand-200 bg-brand-50 text-brand-700"
                          : "border-line/80 bg-white text-muted group-hover:border-brand-200 group-hover:text-ink"
                      }`}
                    >
                      <ChevronDown
                        className={`h-4 w-4 transition-transform duration-200 ${
                          expanded ? "rotate-180" : ""
                        }`}
                      />
                    </div>
                  </button>

                  {expanded ? (
                    <div className="px-5 pb-6 sm:px-6">
                      <Detail id={id} />
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}

        {/* Integrated Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line/80 bg-surface/35 px-5 py-3.5 sm:px-6">
          <span className="text-xs font-semibold text-muted">
            Page <span className="font-extrabold text-ink">{f.page}</span> of{" "}
            <span className="font-extrabold text-ink">{totalPages}</span>
          </span>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={f.page <= 1}
              onClick={() => setF({ ...f, page: f.page - 1 })}
              className="gap-1.5"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Previous
            </Button>

            <Button
              variant="secondary"
              size="sm"
              disabled={f.page >= totalPages}
              onClick={() => setF({ ...f, page: f.page + 1 })}
              className="gap-1.5"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                            Expanded Detail Panel                           */
/* -------------------------------------------------------------------------- */

function Detail({ id }: { id: string }) {
  const client = useQueryClient();
  const [reason, setReason] = useState("");

  const q = useQuery({
    queryKey: ["moderation", id],
    queryFn: () => request<ModerationDetailResponse>("get", `/moderation/${id}`).then((r) => r.data),
  });

  const act = useMutation({
    mutationFn: (decision: string) =>
      decision === "reanalyze"
        ? request("post", `/moderation/${id}/reanalyze`)
        : request("patch", `/moderation/${id}/decision`, {
            data: { decision, reason },
          }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["moderation"] }),
  });

  if (q.isLoading) {
    return (
      <div className="border-t border-line/80 py-8">
        <Spinner label="Loading moderation analysis..." />
      </div>
    );
  }

  if (q.isError) {
    return (
      <div className="border-t border-line/80 pt-4">
        <ErrorState
          message={q.error.message}
          onRetry={() => void q.refetch()}
        />
      </div>
    );
  }

  if (!q.data) {
    return (
      <div className="border-t border-line/80 py-8">
        <Spinner label="Loading moderation analysis..." />
      </div>
    );
  }

  const { record: r, history } = q.data;
  const open = ["pending_review", "analysis_failed"].includes(r.status);
  const auditEntries = (history ?? []).flatMap((h) => h.audit ?? []);
  const issues = r.ai?.issues ?? [];

  return (
    <div className="space-y-5 border-t border-line/80 pt-5 text-sm">
      {/* Inline Job Metadata */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <Building2 className="h-3.5 w-3.5 text-brand-700" />
          <span className="font-bold text-ink">
            {r.companyId?.name ?? "Unknown employer"}
          </span>
          {r.companyId?.verificationStatus ? (
            <span>({titleCase(r.companyId.verificationStatus)})</span>
          ) : null}
        </span>

        <span className="inline-flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-brand-700" />
          <span className="font-semibold text-ink">
            {r.jobId?.location || "—"}
          </span>
        </span>

        <span className="inline-flex items-center gap-1.5">
          <DollarSign className="h-3.5 w-3.5 text-brand-700" />
          <span className="font-semibold text-ink">
            {r.jobId?.salary?.minimum || r.jobId?.salary?.maximum
              ? `${r.jobId?.salary?.minimum ?? "—"} to ${r.jobId?.salary?.maximum ?? "—"} ${r.jobId?.salary?.currency ?? ""}`.trim()
              : "Salary not specified"}
          </span>
        </span>
      </div>

      {/* Job Description & Lists */}
      <div className="space-y-3">
        <p className="whitespace-pre-wrap leading-relaxed text-ink/90">
          {r.jobId?.description ?? "This job was deleted."}
        </p>

        {r.jobId?.requirements?.length ? (
          <p className="text-xs leading-relaxed text-muted">
            <span className="font-bold text-ink">Requirements:</span>{" "}
            {r.jobId.requirements.join("; ")}
          </p>
        ) : null}

        {r.jobId?.responsibilities?.length ? (
          <p className="text-xs leading-relaxed text-muted">
            <span className="font-bold text-ink">Responsibilities:</span>{" "}
            {r.jobId.responsibilities.join("; ")}
          </p>
        ) : null}
      </div>

      {/* Single AI Recommendation Callout */}
      <div className="rounded-2xl border border-brand-200/80 bg-brand-50/50 p-4">
        <div className="flex items-start gap-3">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-sm text-ink">
              <b className="font-extrabold">
                AI recommends {titleCase(r.ai?.recommendedAction ?? "nothing")}.
              </b>{" "}
              {r.ai?.explanation ? (
                <span className="text-ink/85">{r.ai.explanation}</span>
              ) : null}
            </p>

            {issues.length > 0 ? (
              <ul className="list-disc space-y-1 pl-5 text-xs text-ink/90">
                {issues.map((i, n: number) => (
                  <li key={n}>
                    <span className="font-bold text-rose-700">
                      {titleCase(i.category)}:
                    </span>{" "}
                    {i.detail}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                No policy or fraud issues flagged by AI.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Inline Audit History */}
      {auditEntries.length > 0 ? (
        <div className="space-y-1.5 border-t border-line/70 pt-4 text-xs">
          <p className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-muted">
            <History className="h-3.5 w-3.5 text-brand-700" />
            Audit History
          </p>
          {auditEntries.map((a, n: number) => (
            <p key={n} className="text-muted">
              <span className="font-semibold text-ink">
                {titleCase(a.action ?? "action")}
              </span>{" "}
              by {a.adminId?.fullName ?? "System"},{" "}
              {a.at ? new Date(a.at).toLocaleString() : "unknown time"}.
              {" "}{a.reason}
            </p>
          ))}
        </div>
      ) : null}

      {/* Admin Decision Controls */}
      <div className="space-y-3 border-t border-line/70 pt-4">
        {open ? (
          <Textarea
            aria-label="Reason"
            rows={2}
            placeholder="Reason (required to reject or request changes)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        ) : null}

        <div className="flex flex-wrap items-center gap-2.5">
          {open ? (
            <>
              <Button
                disabled={act.isPending}
                onClick={() => act.mutate("approved")}
                className="gap-1.5"
              >
                {act.isPending && act.variables === "approved" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                Approve
              </Button>

              <Button
                variant="outline"
                disabled={act.isPending}
                onClick={() => act.mutate("changes_requested")}
                className="gap-1.5"
              >
                {act.isPending && act.variables === "changes_requested" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Briefcase className="h-4 w-4" />
                )}
                Request changes
              </Button>

              <Button
                variant="danger"
                disabled={act.isPending}
                onClick={() => act.mutate("rejected")}
                className="gap-1.5"
              >
                {act.isPending && act.variables === "rejected" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <XCircle className="h-4 w-4" />
                )}
                Reject
              </Button>
            </>
          ) : null}

          <Button
            variant="secondary"
            disabled={act.isPending}
            onClick={() => act.mutate("reanalyze")}
            className="gap-1.5"
          >
            {act.isPending && act.variables === "reanalyze" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RotateCcw className="h-4 w-4" />
            )}
            Analyze again
          </Button>
        </div>

        {act.isError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
            <span>{act.error.message}</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default ModerationPage;
