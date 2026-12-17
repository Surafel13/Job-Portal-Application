import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import { ChevronDown, ChevronRight, Download } from "lucide-react";
import { useState } from "react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { DebouncedInput } from "../../components/ui/DebouncedInput";
import { Input, Select } from "../../components/ui/Input";
import { Pagination } from "../../components/ui/Pagination";
import { EmptyState, ErrorState, Spinner } from "../../components/ui/States";
import { useListParams } from "../../hooks/useListParams";
import { cn } from "../../lib/cn";
import { timeAgo, titleCase } from "../../lib/format";
import { superAdminKeys, superAdminService } from "../../services/superAdmin.service";
import { toast } from "../../store/toastStore";
import type { AuditResourceType } from "../../types/superAdmin";

const PAGE_SIZE = 20;
const RESOURCES: AuditResourceType[] = ["user", "employer", "job", "category", "report", "settings"];
const DEFAULTS = { search: "", action: "", resourceType: "", from: "", to: "" };

const resourceTone: Record<AuditResourceType, "violet" | "blue" | "green" | "amber" | "pink" | "slate"> = {
  user: "violet",
  employer: "blue",
  job: "green",
  category: "amber",
  report: "pink",
  settings: "slate",
};

export function AuditLogsPage() {
  const { values, page, set } = useListParams(DEFAULTS);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const filters = {
    search: values.search,
    action: values.action,
    resourceType: values.resourceType,
    from: values.from,
    to: values.to,
  };

  const logs = useQuery({
    queryKey: superAdminKeys.audit({ ...filters, page }),
    queryFn: () => superAdminService.auditLogs({ ...filters, page, limit: PAGE_SIZE }),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });

  const actions = useQuery({
    queryKey: superAdminKeys.auditActions,
    queryFn: () => superAdminService.auditActions().then((r) => r.data ?? []),
    staleTime: 60_000,
  });

  const exportCsv = async () => {
    setExporting(true);
    try {
      const blob = await superAdminService.exportAuditLogs(filters);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success("Audit log export downloaded.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Export failed.");
    } finally {
      setExporting(false);
    }
  };

  const hasFilters = Object.values(filters).some(Boolean);
  const rows = logs.data?.data ?? [];

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">Audit Logs</h1>
          <p className="text-muted">Every administrative action, newest first. Entries cannot be edited or deleted.</p>
        </div>
        <Button variant="secondary" onClick={() => void exportCsv()} disabled={exporting}>
          <Download className="h-4 w-4" /> {exporting ? "Exporting…" : "Export CSV"}
        </Button>
      </div>

      <div className="grid gap-3 rounded-3xl bg-white p-4 ring-1 ring-line sm:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_150px_150px_auto]">
        <DebouncedInput
          value={values.search}
          onCommit={(v) => set({ search: v.trim() })}
          placeholder="Search summary or actor"
          aria-label="Search audit logs"
          className="rounded-xl border border-line px-3 py-2 text-sm outline-none focus:border-brand-400"
        />
        <Select value={values.action} onChange={(e) => set({ action: e.target.value })} aria-label="Filter by action" className="py-2">
          <option value="">All actions</option>
          {(actions.data ?? []).map((action) => (
            <option key={action} value={action}>
              {action}
            </option>
          ))}
        </Select>
        <Select value={values.resourceType} onChange={(e) => set({ resourceType: e.target.value })} aria-label="Filter by resource" className="py-2">
          <option value="">All resources</option>
          {RESOURCES.map((r) => (
            <option key={r} value={r}>
              {titleCase(r)}
            </option>
          ))}
        </Select>
        <Input type="date" aria-label="From date" value={values.from} max={values.to || undefined} onChange={(e) => set({ from: e.target.value })} className="py-2" />
        <Input type="date" aria-label="To date" value={values.to} min={values.from || undefined} onChange={(e) => set({ to: e.target.value })} className="py-2" />
        {hasFilters ? (
          <Button variant="ghost" size="sm" className="self-center" onClick={() => set({ search: "", action: "", resourceType: "", from: "", to: "" })}>
            Clear
          </Button>
        ) : null}
      </div>

      {logs.isLoading ? <Spinner label="Loading audit logs" /> : null}
      {logs.isError ? <ErrorState message={(logs.error as Error).message} onRetry={() => void logs.refetch()} /> : null}

      {logs.data ? (
        <div className={cn("overflow-hidden rounded-3xl bg-white ring-1 ring-line", logs.isPlaceholderData && "opacity-60")}>
          {rows.map((log) => {
            const open = expanded === log._id;
            const hasDetails = Boolean(log.metadata && Object.keys(log.metadata).length) || Boolean(log.ip);
            return (
              <div key={log._id} className="border-b border-line last:border-0">
                <button
                  type="button"
                  disabled={!hasDetails}
                  onClick={() => setExpanded(open ? null : log._id)}
                  className="flex w-full items-start gap-3 px-5 py-4 text-left transition hover:bg-surface/50 disabled:cursor-default disabled:hover:bg-transparent"
                  aria-expanded={open}
                >
                  <span className="mt-1 w-4 shrink-0 text-muted">
                    {hasDetails ? open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" /> : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <Badge tone={resourceTone[log.resourceType]}>{titleCase(log.resourceType)}</Badge>
                      <code className="rounded bg-brand-50 px-1.5 py-0.5 text-xs text-brand-700">{log.action}</code>
                    </span>
                    <span className="mt-1.5 block text-sm">{log.summary}</span>
                    <span className="mt-0.5 block text-xs text-muted">
                      {log.actorName} ({titleCase(log.actorRole)}) · {timeAgo(log.createdAt)} ·{" "}
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </span>
                </button>
                {open ? (
                  <div className="space-y-2 bg-surface/50 px-5 py-4 pl-12 text-xs">
                    {log.resourceId ? <p><span className="font-semibold">Resource ID:</span> {log.resourceId}</p> : null}
                    {log.ip ? <p><span className="font-semibold">IP:</span> {log.ip}</p> : null}
                    {log.metadata ? (
                      <pre className="overflow-x-auto rounded-xl bg-ink/90 p-3 text-white">{JSON.stringify(log.metadata, null, 2)}</pre>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}

          {rows.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No audit entries found"
                description={hasFilters ? "Try widening your filters." : "Administrative actions will appear here as they happen."}
              />
            </div>
          ) : null}
          <Pagination meta={logs.data.meta} onPage={(p) => set({ page: String(p) })} />
        </div>
      ) : null}
    </motion.div>
  );
}
