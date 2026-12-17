import type { PaginationMeta } from "../../types/api";
import { Button } from "./Button";

export function Pagination({
  meta,
  onPage,
}: {
  meta?: PaginationMeta;
  onPage: (page: number) => void;
}) {
  if (!meta || !meta.totalItems) return null;

  const totalPages = Math.max(1, meta.totalPages ?? 1);
  const from = (meta.page - 1) * meta.limit + 1;
  const to = Math.min(meta.page * meta.limit, meta.totalItems);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm text-muted">
      <span>
        Showing {from}–{to} of {meta.totalItems}
      </span>
      <div className="flex items-center gap-2">
        <Button size="sm" variant="secondary" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>
          Previous
        </Button>
        <span className="tabular-nums">
          Page {meta.page} of {totalPages}
        </span>
        <Button size="sm" variant="secondary" disabled={meta.page >= totalPages} onClick={() => onPage(meta.page + 1)}>
          Next
        </Button>
      </div>
    </div>
  );
}
