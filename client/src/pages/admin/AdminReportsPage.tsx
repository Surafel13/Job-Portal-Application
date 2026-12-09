import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  FileWarning,
  Flag,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Avatar } from "../../components/ui/Avatar";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Field, Select, Textarea } from "../../components/ui/Input";
import { EmptyState, ErrorState, Spinner } from "../../components/ui/States";
import { formatDate, titleCase } from "../../lib/format";
import { queryKeys } from "../../lib/queryKeys";
import { reportService } from "../../services/platform.service";
import { useAuthStore } from "../../store/authStore";
import type {
  PersonRef,
  Report,
  ReportResourceType,
  ReportStatus,
} from "../../types/models";

const STATUSES: ReportStatus[] = [
  "pending",
  "reviewing",
  "resolved",
  "rejected",
];

const TYPES: ReportResourceType[] = ["user", "employer", "job", "content"];

const REASONS = [
  "spam",
  "fraud",
  "inappropriate_content",
  "misleading_information",
  "harassment",
  "scam",
  "duplicate",
  "other",
];

const tone: Record<ReportStatus, "amber" | "blue" | "green" | "slate"> = {
  pending: "amber",
  reviewing: "blue",
  resolved: "green",
  rejected: "slate",
};

const statusLabel = (status: ReportStatus) =>
  status === "rejected" ? "Dismissed" : titleCase(status);

const person = (ref?: string | PersonRef): PersonRef | null =>
  !ref ? null : typeof ref === "string" ? { _id: ref } : ref;

const personName = (p: PersonRef | null) =>
  p?.fullName ?? (p ? `User ${p._id.slice(-6)}` : "—");

type Action = "review" | "resolve" | "dismiss" | "delete";

type ReportActionResponse = {
  data?: Report;
  message: string;
  meta?: Record<string, unknown>;
};

const statusIcons = {
  pending: Clock3,
  reviewing: ShieldCheck,
  resolved: CheckCircle2,
  rejected: XCircle,
};

export function AdminReportsPage() {
  const queryClient = useQueryClient();
  const role = useAuthStore((s) => s.user?.role);
  const isSuperAdmin = role === "superAdmin";

  const [status, setStatus] = useState<"" | ReportStatus>("");
  const [type, setType] = useState<"" | ReportResourceType>("");
  const [reason, setReason] = useState("");
  const [q, setQ] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [decision, setDecision] = useState("");
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");

  const reports = useQuery({
    queryKey: queryKeys.reports,
    queryFn: () => reportService.all().then((r) => r.data ?? []),
  });

  const all = useMemo(() => reports.data ?? [], [reports.data]);

  const counts = useMemo(() => {
    const result: Record<ReportStatus, number> = {
      pending: 0,
      reviewing: 0,
      resolved: 0,
      rejected: 0,
    };

    for (const report of all) {
      result[report.status] += 1;
    }

    return result;
  }, [all]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();

    return all.filter((report) => {
      if (status && report.status !== status) return false;
      if (type && report.resourceType !== type) return false;
      if (reason && report.reason !== reason) return false;

      if (needle) {
        const reporter = person(report.reporterId);

        const searchable = [
          report.description,
          report.reason,
          report.resourceId,
          reporter?.fullName,
          reporter?.email,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        if (!searchable.includes(needle)) return false;
      }

      return true;
    });
  }, [all, status, type, reason, q]);

  const selected = all.find((report) => report._id === selectedId) ?? null;

  const act = useMutation<
    ReportActionResponse,
    Error,
    { id: string; action: Action; text?: string }
  >({
    mutationFn: async ({ id, action, text }) => {
      if (action === "review") return reportService.start(id);
      if (action === "resolve") return reportService.resolve(id, text ?? "");
      if (action === "dismiss") return reportService.reject(id, text ?? "");
      return reportService.remove(id);
    },
    onSuccess: (_response, variables) => {
      const messages: Record<Action, string> = {
        review: "Review started.",
        resolve: "Report resolved.",
        dismiss: "Report dismissed.",
        delete: "Report deleted.",
      };

      setNotice(messages[variables.action]);
      setFormError("");
      setDecision("");

      if (variables.action === "delete") {
        setSelectedId(null);
      }

      void queryClient.invalidateQueries({
        queryKey: queryKeys.reports,
      });
    },
    onError: (error) => {
      setNotice("");
      setFormError(error.message);

      void queryClient.invalidateQueries({
        queryKey: queryKeys.reports,
      });
    },
  });

  const selectReport = (id: string) => {
    setSelectedId(id);
    setDecision("");
    setFormError("");
    setNotice("");
  };

  const runAction = (action: Action) => {
    if (!selected) return;

    setFormError("");
    setNotice("");

    if (action === "resolve" || action === "dismiss") {
      const text = decision.trim();

      if (!text) {
        setFormError("A decision note is required.");
        return;
      }

      if (text.length > 2000) {
        setFormError("Decision must be 2000 characters or fewer.");
        return;
      }

      act.mutate({
        id: selected._id,
        action,
        text,
      });

      return;
    }

    if (
      action === "delete" &&
      !window.confirm("Permanently delete this report?")
    ) {
      return;
    }

    act.mutate({
      id: selected._id,
      action,
    });
  };

  const clearFilters = () => {
    setStatus("");
    setType("");
    setReason("");
    setQ("");
  };

  const hasActiveFilters = Boolean(status || type || reason || q);

  if (reports.isLoading) {
    return (
      <div className="rounded-3xl bg-white py-16 shadow-sm ring-1 ring-line/90">
        <Spinner label="Loading reports" />
      </div>
    );
  }

  if (reports.isError) {
    return (
      <ErrorState
        message={(reports.error as Error).message}
        onRetry={() => void reports.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header Card */}
      <header className="relative overflow-hidden rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line/90 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-60 w-60 rounded-full bg-brand-50/80 blur-3xl"
        />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-700 ring-1 ring-brand-100">
              <Flag className="h-3.5 w-3.5" />
              Trust & Safety
            </span>
            <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Reports
            </h1>
            <p className="mt-1 text-sm text-muted">
              Review, investigate, and resolve reports submitted across the platform.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-2xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2 text-xs">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              <span className="font-medium text-amber-900/80">Pending:</span>
              <span className="font-extrabold text-amber-950">
                {counts.pending}
              </span>
            </div>

            <div className="inline-flex items-center gap-2 rounded-2xl border border-line/80 bg-surface/50 px-3.5 py-2 text-xs">
              <span className="font-medium text-muted">Total:</span>
              <span className="font-extrabold text-ink">{all.length}</span>
            </div>

            <button
              type="button"
              onClick={() => void reports.refetch()}
              disabled={reports.isFetching}
              aria-label="Refresh reports"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-line bg-white px-3.5 py-2 text-xs font-semibold text-ink shadow-2xs transition-all hover:border-brand-200 hover:bg-brand-50/50 hover:text-brand-700 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${reports.isFetching ? "animate-spin text-brand-600" : "text-muted"}`}
              />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </header>

      {/* Filter & Status Toolbar */}
      <section className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-line/90">
        <div className="flex flex-wrap items-center gap-2 border-b border-line/80 bg-surface/35 px-4 py-3.5 sm:px-6">
          <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-muted">
            Status
          </span>

          {STATUSES.map((item) => {
            const Icon = statusIcons[item];
            const active = status === item;

            return (
              <button
                key={item}
                type="button"
                onClick={() => setStatus(active ? "" : item)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all duration-150 ${
                  active
                    ? "border-brand-600 bg-brand-600 text-white shadow-2xs"
                    : "border-line/80 bg-white text-muted hover:border-brand-200 hover:bg-brand-50/40 hover:text-ink"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{statusLabel(item)}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[11px] font-extrabold ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-surface text-ink/80"
                  }`}
                >
                  {counts[item]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid gap-3 p-4 sm:grid-cols-2 sm:px-6 xl:grid-cols-[minmax(240px,1fr)_165px_185px_165px_auto]">
          <div className="relative flex min-w-0 items-center">
            <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted" />
            <input
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder="Search description, ID, or reporter..."
              aria-label="Search reports"
              className="w-full min-w-0 rounded-xl border border-line bg-surface/40 py-2 pr-9 pl-10 text-sm text-ink transition-all placeholder:text-muted/80 focus:border-brand-400 focus:bg-white focus:ring-2 focus:ring-brand-500/20 focus:outline-none"
            />
            {q ? (
              <button
                type="button"
                onClick={() => setQ("")}
                aria-label="Clear search"
                className="absolute right-2.5 rounded-lg p-1 text-muted transition-colors hover:bg-surface hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          <Select
            value={type}
            onChange={(event) =>
              setType(event.target.value as "" | ReportResourceType)
            }
          >
            <option value="">All types</option>
            {TYPES.map((item) => (
              <option key={item} value={item}>
                {titleCase(item)}
              </option>
            ))}
          </Select>

          <Select
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          >
            <option value="">All reasons</option>
            {REASONS.map((item) => (
              <option key={item} value={item}>
                {titleCase(item).replaceAll("_", " ")}
              </option>
            ))}
          </Select>

          <Select
            value={status}
            onChange={(event) =>
              setStatus(event.target.value as "" | ReportStatus)
            }
          >
            <option value="">All statuses</option>
            {STATUSES.map((item) => (
              <option key={item} value={item}>
                {statusLabel(item)}
              </option>
            ))}
          </Select>

          {hasActiveFilters ? (
            <Button
              variant="outline"
              size="sm"
              onClick={clearFilters}
              className="gap-1.5 self-center text-xs"
            >
              <X className="h-3.5 w-3.5" />
              Clear
            </Button>
          ) : null}
        </div>
      </section>

      {/* Master-Detail Split Workspace */}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_370px] xl:grid-cols-[minmax(0,1fr)_410px]">
        {/* Left: Submitted Reports List */}
        <section className="min-w-0 overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-line/90">
          <div className="flex items-center justify-between border-b border-line/80 bg-surface/40 px-5 py-4 sm:px-6">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-extrabold text-ink">
                Submitted reports
              </h2>
              <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-700 ring-1 ring-brand-100">
                {filtered.length}
              </span>
            </div>
            <span className="text-xs font-medium text-muted">
              {filtered.length === 1 ? "1 result" : `${filtered.length} results`}
            </span>
          </div>

          {filtered.length === 0 ? (
            <div className="p-6 sm:p-8">
              <EmptyState
                title="No reports found"
                description={
                  all.length === 0
                    ? "No reports have been submitted yet."
                    : "Try changing your search or filters."
                }
                action={
                  hasActiveFilters ? (
                    <Button size="sm" variant="outline" onClick={clearFilters}>
                      Reset filters
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <div className="divide-y divide-line/70">
              {filtered.map((report) => {
                const reporter = person(report.reporterId);
                const active = selectedId === report._id;

                return (
                  <button
                    key={report._id}
                    type="button"
                    onClick={() => selectReport(report._id)}
                    aria-pressed={active}
                    className={`group block w-full border-l-4 px-5 py-4 text-left transition-all duration-150 sm:px-6 ${
                      active
                        ? "border-l-brand-600 bg-brand-50/45"
                        : "border-l-transparent hover:bg-surface/45"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={tone[report.status]}>
                          {statusLabel(report.status)}
                        </Badge>
                        <span className="rounded-lg border border-line/80 bg-surface/60 px-2 py-0.5 text-[11px] font-semibold text-ink/80">
                          {titleCase(report.resourceType)}
                        </span>
                      </div>

                      <span className="text-xs font-medium text-muted">
                        {formatDate(report.createdAt)}
                      </span>
                    </div>

                    <p
                      className={`mt-2.5 text-sm font-extrabold transition-colors ${
                        active
                          ? "text-brand-700"
                          : "text-ink group-hover:text-brand-700"
                      }`}
                    >
                      {titleCase(report.reason).replaceAll("_", " ")}
                    </p>

                    <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted">
                      {report.description || "No description provided."}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line/50 pt-2.5">
                      <span className="inline-flex items-center gap-1.5 truncate text-xs font-medium text-muted">
                        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-50 text-[10px] font-bold text-brand-700 ring-1 ring-brand-100">
                          {personName(reporter).slice(0, 1).toUpperCase()}
                        </span>
                        <span className="truncate">
                          By{" "}
                          <span className="font-semibold text-ink/85">
                            {personName(reporter)}
                          </span>
                        </span>
                      </span>

                      <span className="max-w-[50%] truncate rounded-md bg-surface px-2 py-0.5 font-mono text-[11px] text-muted">
                        ID: {report.resourceId}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Sticky Inspector Panel */}
        <aside className="min-w-0 overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-line/90 lg:sticky lg:top-24">
          {!selected ? (
            <div className="px-6 py-16 text-center">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
                <FileWarning className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-base font-extrabold text-ink">
                Report details
              </h2>
              <p className="mx-auto mt-1.5 max-w-xs text-xs leading-relaxed text-muted">
                Select any report from the list on the left to inspect its
                context and record a moderation decision.
              </p>
            </div>
          ) : (
            <ReportDetail
              key={selected._id}
              report={selected}
              decision={decision}
              onDecision={setDecision}
              busy={act.isPending}
              error={formError}
              notice={notice}
              canDelete={isSuperAdmin}
              onClose={() => setSelectedId(null)}
              onAction={runAction}
            />
          )}
        </aside>
      </div>
    </div>
  );
}

function ReportDetail({
  report,
  decision,
  onDecision,
  busy,
  error,
  notice,
  canDelete,
  onClose,
  onAction,
}: {
  report: Report;
  decision: string;
  onDecision: (value: string) => void;
  busy: boolean;
  error: string;
  notice: string;
  canDelete: boolean;
  onClose: () => void;
  onAction: (action: Action) => void;
}) {
  const reporter = person(report.reporterId);
  const reviewer = person(report.adminId);

  const open = report.status === "pending" || report.status === "reviewing";

  return (
    <div className="divide-y divide-line/80">
      {/* Inspector Header */}
      <div className="bg-surface/35 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
                Report Details
              </span>
              <Badge tone={tone[report.status]}>
                {statusLabel(report.status)}
              </Badge>
            </div>
            <h2 className="mt-2 break-words text-lg font-extrabold tracking-tight text-ink">
              {titleCase(report.reason).replaceAll("_", " ")}
            </h2>
            <p className="mt-1 text-xs text-muted">
              Submitted {formatDate(report.createdAt)}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close report details"
            className="rounded-xl p-1.5 text-muted transition-colors hover:bg-white hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Metadata & Description */}
      <div className="space-y-4 p-5 sm:p-6">
        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-line/70 bg-surface/40 p-3.5">
          <DetailRow
            label="Resource type"
            value={titleCase(report.resourceType)}
          />

          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Resource ID
            </p>
            <p className="mt-1 break-all font-mono text-xs font-semibold text-ink">
              {report.resourceType === "job" ? (
                <Link
                  to={`/jobs/${report.resourceId}`}
                  className="inline-flex items-center gap-1 text-brand-700 hover:underline"
                >
                  <span className="truncate">{report.resourceId}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                </Link>
              ) : (
                report.resourceId
              )}
            </p>
          </div>
        </div>

        {/* Reporter Card */}
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
            Reported by
          </p>
          <div className="mt-2 flex items-center gap-3 rounded-2xl border border-line/70 bg-surface/35 p-3">
            <Avatar
              name={personName(reporter)}
              className="h-9 w-9 shrink-0"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink">
                {personName(reporter)}
              </p>
              {reporter?.email ? (
                <p className="truncate text-xs text-muted">{reporter.email}</p>
              ) : null}
            </div>
          </div>
        </div>

        {/* Description */}
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
            Description
          </p>
          <div className="mt-1.5 rounded-2xl border border-line/70 bg-surface/35 p-3.5">
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink/90">
              {report.description || "No description provided."}
            </p>
          </div>
        </div>

        {/* Resolution History */}
        {!open && (
          <div className="space-y-3 rounded-2xl border border-line/80 bg-surface/40 p-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                Decision Note
              </p>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm font-medium text-ink">
                {report.adminDecision || "No decision note provided."}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-line/70 pt-3">
              <DetailRow label="Reviewed by" value={personName(reviewer)} />
              <DetailRow
                label="Reviewed on"
                value={formatDate(report.reviewedAt)}
              />
            </div>
          </div>
        )}
      </div>

      {/* Moderation Decision Form */}
      {open && (
        <div className="space-y-4 p-5 sm:p-6">
          {report.status === "pending" && (
            <Button
              variant="outline"
              className="w-full gap-2 border-brand-200 bg-brand-50/40 text-brand-700 hover:bg-brand-50"
              disabled={busy}
              onClick={() => onAction("review")}
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              Start review
            </Button>
          )}

          <Field label="Decision note">
            <Textarea
              rows={3}
              maxLength={2000}
              value={decision}
              onChange={(event) => onDecision(event.target.value)}
              placeholder="Explain why this report is resolved or dismissed..."
            />
            <div className="mt-1.5 flex justify-end">
              <span className="rounded-md bg-surface px-2 py-0.5 text-[11px] font-medium text-muted">
                {decision.length}/2000
              </span>
            </div>
          </Field>

          <div className="grid grid-cols-2 gap-2.5">
            <Button
              disabled={busy}
              onClick={() => onAction("resolve")}
              className="gap-1.5"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              Resolve
            </Button>

            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => onAction("dismiss")}
              className="gap-1.5"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <XCircle className="h-4 w-4" />
              )}
              Dismiss
            </Button>
          </div>
        </div>
      )}

      {/* Super Admin Danger Zone */}
      {canDelete && (
        <div className="bg-rose-50/30 p-5 sm:px-6">
          <Button
            variant="danger"
            size="sm"
            className="w-full gap-1.5"
            disabled={busy}
            onClick={() => onAction("delete")}
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
            Delete report
          </Button>
        </div>
      )}

      {/* Feedback Alerts */}
      {(error || notice) && (
        <div className="p-5 sm:px-6">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-2xl border border-brand-200 bg-brand-50 px-3.5 py-2.5 text-xs font-semibold text-brand-700"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
              <span>{notice}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
        {label}
      </p>
      <p className="mt-1 break-words text-sm font-semibold text-ink">{value}</p>
    </div>
  );
}
