import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { DebouncedInput } from "../../components/ui/DebouncedInput";
import { Field, Textarea } from "../../components/ui/Input";
import { Pagination } from "../../components/ui/Pagination";
import { SortHeader } from "../../components/ui/SortHeader";
import { EmptyState, ErrorState, Spinner } from "../../components/ui/States";
import { useListParams } from "../../hooks/useListParams";
import { cn } from "../../lib/cn";
import { formatDate, titleCase } from "../../lib/format";
import { superAdminKeys, superAdminService } from "../../services/superAdmin.service";
import { toast } from "../../store/toastStore";
import type { EmployerRow, EmployerVerification } from "../../types/superAdmin";

const PAGE_SIZE = 10;
const STATUSES: EmployerVerification[] = ["pending", "verified", "suspended", "rejected"];
const tone: Record<EmployerVerification, "amber" | "green" | "rose" | "slate"> = {
  pending: "amber",
  verified: "green",
  suspended: "rose",
  rejected: "slate",
};

const DEFAULTS = { status: "", search: "", sortBy: "createdAt", sortOrder: "desc" };

type Pending =
  | { kind: "status"; employer: EmployerRow; next: EmployerVerification; label: string }
  | { kind: "delete"; employer: EmployerRow };

/** Actions offered for each current status. */
function actionsFor(status: EmployerVerification): { next: EmployerVerification; label: string; danger?: boolean }[] {
  switch (status) {
    case "pending":
      return [{ next: "verified", label: "Verify" }, { next: "rejected", label: "Reject", danger: true }];
    case "verified":
      return [{ next: "suspended", label: "Suspend", danger: true }];
    case "suspended":
      return [{ next: "verified", label: "Unsuspend" }];
    case "rejected":
      return [{ next: "verified", label: "Verify" }];
  }
}

export function SuperAdminEmployersPage() {
  const queryClient = useQueryClient();
  const { values, page, set } = useListParams(DEFAULTS);
  const [pending, setPending] = useState<Pending | null>(null);
  const [reason, setReason] = useState("");
  const sortOrder = values.sortOrder as "asc" | "desc";

  const params = {
    status: values.status,
    search: values.search,
    sortBy: values.sortBy,
    sortOrder,
    page,
    limit: PAGE_SIZE,
  };

  const employers = useQuery({
    queryKey: superAdminKeys.employers(params),
    queryFn: () => superAdminService.employers(params),
    placeholderData: keepPreviousData,
  });

  const run = useMutation({
    mutationFn: async (action: Pending) => {
      if (action.kind === "delete") {
        await superAdminService.deleteEmployer(action.employer._id);
        return `${action.employer.name} was deleted.`;
      }
      await superAdminService.setEmployerStatus(action.employer._id, action.next, reason.trim() || undefined);
      return `${action.employer.name} is now ${action.next}.`;
    },
    onSuccess: (message) => {
      toast.success(message);
      close();
      void queryClient.invalidateQueries({ queryKey: superAdminKeys.all });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  function close() {
    setPending(null);
    setReason("");
  }

  const rows = employers.data?.data.employers ?? [];
  const counts = employers.data?.data.counts ?? {};
  const totalAll = STATUSES.reduce((sum, s) => sum + (counts[s] ?? 0), 0);
  const onSort = (field: string, order: "asc" | "desc") => set({ sortBy: field, sortOrder: order });

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <div>
        <h1 className="text-3xl font-extrabold">Employers</h1>
        <p className="text-muted">Verify, suspend or remove employer organizations.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[{ id: "", label: "All", count: totalAll }, ...STATUSES.map((s) => ({ id: s, label: titleCase(s), count: counts[s] ?? 0 }))].map(
          (tab) => (
            <button
              key={tab.id || "all"}
              onClick={() => set({ status: tab.id })}
              className={cn(
                "rounded-full px-4 py-2 text-sm font-semibold",
                values.status === tab.id ? "bg-brand-100 text-brand-700" : "bg-white text-muted ring-1 ring-line",
              )}
            >
              {tab.label} ({tab.count})
            </button>
          ),
        )}
      </div>

      <DebouncedInput
        value={values.search}
        onCommit={(v) => set({ search: v.trim() })}
        placeholder="Search by name, industry or headquarters"
        aria-label="Search employers"
        className="w-full max-w-md rounded-full border border-line bg-white px-4 py-2.5 text-sm outline-none focus:border-brand-400"
      />

      {employers.isLoading ? <Spinner label="Loading employers" /> : null}
      {employers.isError ? (
        <ErrorState message={(employers.error as Error).message} onRetry={() => void employers.refetch()} />
      ) : null}

      {employers.data ? (
        <div className={cn("overflow-hidden rounded-3xl bg-white ring-1 ring-line", employers.isPlaceholderData && "opacity-60")}>
          <div className="hidden grid-cols-[2fr_1.4fr_0.8fr_1fr_1fr_auto] gap-3 border-b border-line px-5 py-3 md:grid">
            <SortHeader label="Employer" field="name" sortBy={values.sortBy} sortOrder={sortOrder} onSort={onSort} />
            <span className="text-xs font-bold text-muted">Recruiters</span>
            <span className="text-xs font-bold text-muted">Jobs</span>
            <SortHeader label="Status" field="verificationStatus" sortBy={values.sortBy} sortOrder={sortOrder} onSort={onSort} />
            <SortHeader label="Registered" field="createdAt" sortBy={values.sortBy} sortOrder={sortOrder} onSort={onSort} />
            <span className="w-56 text-xs font-bold text-muted">Actions</span>
          </div>

          {rows.map((employer) => {
            const busy = run.isPending && run.variables?.employer._id === employer._id;
            return (
              <div
                key={employer._id}
                className="grid items-center gap-3 border-b border-line px-5 py-4 last:border-0 md:grid-cols-[2fr_1.4fr_0.8fr_1fr_1fr_auto]"
              >
                <div className="min-w-0">
                  <p className="truncate font-bold">{employer.name}</p>
                  <p className="truncate text-xs text-muted">
                    {[employer.industry, employer.headquarters].filter(Boolean).join(" · ") || "No details provided"}
                  </p>
                </div>
                <div className="min-w-0 text-sm text-muted">
                  {employer.recruiterUsers.length === 0 ? (
                    "—"
                  ) : (
                    <>
                      <p className="truncate">{employer.recruiterUsers[0].fullName}</p>
                      <p className="truncate text-xs">
                        {employer.recruiterUsers[0].email}
                        {employer.recruiterUsers.length > 1 ? ` +${employer.recruiterUsers.length - 1}` : ""}
                      </p>
                    </>
                  )}
                </div>
                <p className="text-sm text-muted">
                  {employer.jobCount}
                  <span className="text-xs"> ({employer.publishedJobs} live)</span>
                </p>
                <div>
                  <Badge tone={tone[employer.verificationStatus]}>{titleCase(employer.verificationStatus)}</Badge>
                </div>
                <p className="text-sm text-muted">{formatDate(employer.createdAt)}</p>
                <div className="flex w-56 flex-wrap items-center gap-2">
                  {actionsFor(employer.verificationStatus).map((action) => (
                    <Button
                      key={action.label}
                      size="sm"
                      variant={action.danger ? "outline" : "primary"}
                      disabled={busy}
                      onClick={() =>
                        setPending({ kind: "status", employer, next: action.next, label: action.label })
                      }
                    >
                      {action.label}
                    </Button>
                  ))}
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    aria-label={`Delete ${employer.name}`}
                    onClick={() => setPending({ kind: "delete", employer })}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            );
          })}

          {rows.length === 0 ? (
            <div className="p-6">
              <EmptyState title="No employers found" description="Try a different search or status filter." />
            </div>
          ) : null}
          <Pagination meta={employers.data.meta} onPage={(p) => set({ page: String(p) })} />
        </div>
      ) : null}

      <ConfirmDialog
        open={pending !== null}
        pending={run.isPending}
        tone={pending?.kind === "status" && !["Suspend", "Reject"].includes(pending.label) ? "primary" : "danger"}
        title={
          pending?.kind === "delete"
            ? `Delete ${pending.employer.name}?`
            : pending
              ? `${pending.label} ${pending.employer.name}?`
              : ""
        }
        description={
          pending?.kind === "delete"
            ? "The employer is removed and all of its open job listings are closed. This can't be undone."
            : pending?.next === "verified"
              ? "Recruiters will be able to create, edit and publish job listings."
              : "Recruiters will not be able to create, edit or publish job listings."
        }
        confirmLabel={pending?.kind === "delete" ? "Delete employer" : pending?.label ?? "Confirm"}
        onCancel={close}
        onConfirm={() => pending && run.mutate(pending)}
      >
        {pending?.kind === "status" ? (
          <Field label="Reason (optional, saved in the audit log)">
            <Textarea rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        ) : null}
      </ConfirmDialog>
    </motion.div>
  );
}
