import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "../../lib/cn";

export function SortHeader({
  label,
  field,
  sortBy,
  sortOrder,
  onSort,
  className,
}: {
  label: string;
  field: string;
  sortBy: string;
  sortOrder: "asc" | "desc";
  onSort: (field: string, order: "asc" | "desc") => void;
  className?: string;
}) {
  const active = sortBy === field;
  const Icon = !active ? ArrowUpDown : sortOrder === "asc" ? ArrowUp : ArrowDown;

  return (
    <button
      type="button"
      onClick={() => onSort(field, active && sortOrder === "asc" ? "desc" : "asc")}
      aria-label={`Sort by ${label}`}
      className={cn(
        "inline-flex items-center gap-1 text-left text-xs font-bold hover:text-ink",
        active ? "text-ink" : "text-muted",
        className,
      )}
    >
      {label}
      <Icon className="h-3 w-3" />
    </button>
  );
}
