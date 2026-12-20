import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Briefcase,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Avatar } from "../../components/ui/Avatar";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { ErrorState, Spinner } from "../../components/ui/States";
import { titleCase } from "../../lib/format";
import { queryKeys } from "../../lib/queryKeys";
import { adminService } from "../../services/platform.service";
import type { User, UserRole } from "../../types/models";

const ROLES: UserRole[] = ["worker", "employer"];

export function AdminUsersPage() {
  const [role, setRole] = useState<UserRole>("worker");
  const [searchQuery, setSearchQuery] = useState("");
  const queryClient = useQueryClient();

  const usersQuery = useQuery({
    queryKey: queryKeys.usersByRole(role),
    queryFn: () => adminService.usersByRole(role).then((r) => r.data ?? []),
  });

  const suspendMutation = useMutation({
    mutationFn: (user: User) =>
      user.status === "suspended"
        ? adminService.unsuspendUser(user._id)
        : adminService.suspendUser(user._id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.usersByRole(role) }),
  });

  const allUsers = useMemo(() => usersQuery.data ?? [], [usersQuery.data]);

  const filteredUsers = useMemo(() => {
    if (!searchQuery.trim()) return allUsers;

    const query = searchQuery.toLowerCase();
    return allUsers.filter((user) =>
      `${user.fullName} ${user.email}`.toLowerCase().includes(query),
    );
  }, [allUsers, searchQuery]);

  const activeCount = useMemo(
    () => allUsers.filter((u) => u.status === "active").length,
    [allUsers],
  );
  const suspendedCount = useMemo(
    () => allUsers.filter((u) => u.status === "suspended").length,
    [allUsers],
  );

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
              <Users className="h-3.5 w-3.5" />
              Directory & Access
            </span>
            <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Users Management
            </h1>
            <p className="mt-1 text-sm text-muted">
              Manage all platform users, inspect account statuses, and moderate
              access.
            </p>
          </div>

          {/* Live Role Metrics & Refresh */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-2xl border border-line/80 bg-surface/50 px-3.5 py-2 text-xs">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span className="font-medium text-muted">Active:</span>
              <span className="font-extrabold text-ink">{activeCount}</span>
            </div>

            <div className="inline-flex items-center gap-2 rounded-2xl border border-line/80 bg-surface/50 px-3.5 py-2 text-xs">
              <span className="h-2 w-2 rounded-full bg-rose-500" />
              <span className="font-medium text-muted">Suspended:</span>
              <span className="font-extrabold text-ink">{suspendedCount}</span>
            </div>

            <button
              type="button"
              onClick={() => void usersQuery.refetch()}
              disabled={usersQuery.isFetching}
              aria-label="Refresh users list"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-line bg-white px-3.5 py-2 text-xs font-semibold text-ink shadow-2xs transition-all hover:border-brand-200 hover:bg-brand-50/50 hover:text-brand-700 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${usersQuery.isFetching ? "animate-spin text-brand-600" : "text-muted"}`}
              />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </header>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl bg-white p-3.5 shadow-2xs ring-1 ring-line/90 sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <div
          role="tablist"
          aria-label="Filter users by role"
          className="inline-flex rounded-xl bg-surface/70 p-1 ring-1 ring-inset ring-line/80"
        >
          <UserRoleTabs
            roles={ROLES}
            activeRole={role}
            totalCount={allUsers.length}
            onSelectRole={setRole}
          />
        </div>

        <UserSearchInput value={searchQuery} onChange={setSearchQuery} />
      </div>

      {/* Content States */}
      {usersQuery.isLoading ? (
        <div className="rounded-3xl bg-white py-16 shadow-sm ring-1 ring-line/90">
          <Spinner label={`Loading ${role}s...`} />
        </div>
      ) : usersQuery.isError ? (
        <ErrorState
          message={(usersQuery.error as Error).message}
          onRetry={() => void usersQuery.refetch()}
        />
      ) : filteredUsers.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line bg-white px-6 py-14 text-center shadow-2xs">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
            <Users className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-extrabold text-ink">
            {searchQuery.trim()
              ? "No matching users found"
              : `No ${role}s registered yet`}
          </h2>
          <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-muted">
            {searchQuery.trim()
              ? `No ${role} accounts matched "${searchQuery}". Try adjusting your search term.`
              : `Accounts registered with the ${role} role will appear here automatically.`}
          </p>
          {searchQuery.trim() ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setSearchQuery("")}
              className="mt-5 text-xs"
            >
              Clear search
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-line/90">
          {/* Desktop Column Headers */}
          <div className="hidden border-b border-line/80 bg-surface/55 px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider text-muted md:grid md:grid-cols-[2.2fr_1.1fr_1fr_1.2fr_auto] md:items-center md:gap-4">
            <span>User</span>
            <span>Role</span>
            <span>Status</span>
            <span>Location</span>
            <span className="text-right">Action</span>
          </div>

          {/* User Rows */}
          <div className="divide-y divide-line/70">
            {filteredUsers.map((user) => (
              <UserRow
                key={user._id}
                user={user}
                onToggleSuspend={(u) => suspendMutation.mutate(u)}
                isMutating={
                  suspendMutation.isPending &&
                  suspendMutation.variables?._id === user._id
                }
              />
            ))}
          </div>

          {/* Table Footer Count */}
          <div className="flex items-center justify-between border-t border-line/70 bg-surface/35 px-6 py-3 text-xs text-muted">
            <span>
              Showing{" "}
              <span className="font-bold text-ink">{filteredUsers.length}</span>{" "}
              of <span className="font-bold text-ink">{allUsers.length}</span>{" "}
              {role}s
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              Sub-Components                                */
/* -------------------------------------------------------------------------- */

interface UserSearchInputProps {
  value: string;
  onChange: (value: string) => void;
}

function UserSearchInput({ value, onChange }: UserSearchInputProps) {
  return (
    <div className="relative w-full sm:w-72 md:w-80">
      <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search by name or email..."
        aria-label="Search users by name or email"
        className="w-full rounded-xl border border-line bg-surface/40 py-2 pr-9 pl-10 text-sm text-ink transition-all placeholder:text-muted/80 focus:border-brand-400 focus:bg-white focus:ring-2 focus:ring-brand-500/20 focus:outline-none"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-muted transition-colors hover:bg-surface hover:text-ink"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  );
}

interface UserRoleTabsProps {
  roles: UserRole[];
  activeRole: UserRole;
  totalCount: number;
  onSelectRole: (role: UserRole) => void;
}

function UserRoleTabs({
  roles,
  activeRole,
  totalCount,
  onSelectRole,
}: UserRoleTabsProps) {
  return (
    <>
      {roles.map((roleItem) => {
        const isActive = activeRole === roleItem;
        const RoleIcon = roleItem === "employer" ? Briefcase : UserRound;

        return (
          <button
            key={roleItem}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectRole(roleItem)}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold capitalize transition-all duration-150 sm:text-sm ${
              isActive
                ? "bg-brand-600 text-white shadow-xs"
                : "text-muted hover:text-ink"
            }`}
          >
            <RoleIcon className="h-3.5 w-3.5" />
            <span>{roleItem}s</span>
            {isActive ? (
              <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-extrabold text-white">
                {totalCount}
              </span>
            ) : null}
          </button>
        );
      })}
    </>
  );
}

interface UserRowProps {
  user: User;
  onToggleSuspend: (user: User) => void;
  isMutating?: boolean;
}

function UserRow({ user, onToggleSuspend, isMutating = false }: UserRowProps) {
  const isSuspended = user.status === "suspended";

  return (
    <div className="group grid items-center gap-3.5 px-5 py-4 transition-colors duration-150 hover:bg-surface/45 sm:px-6 md:grid-cols-[2.2fr_1.1fr_1fr_1.2fr_auto] md:gap-4">
      {/* User Identity */}
      <div className="flex min-w-0 items-center gap-3.5">
        <Avatar
          name={user.fullName}
          src={user.profileImage}
          className="h-10 w-10 shrink-0 shadow-2xs ring-1 ring-black/5"
        />
        <div className="min-w-0">
          <p className="truncate text-sm font-extrabold text-ink transition-colors group-hover:text-brand-700">
            {user.fullName}
          </p>
          <p className="truncate text-xs text-muted">{user.email}</p>
        </div>
      </div>

      {/* Role Pill */}
      <div className="flex items-center gap-2 md:block">
        <span className="text-[11px] font-semibold text-muted md:hidden">
          Role:
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-line/80 bg-surface/60 px-2.5 py-1 text-xs font-semibold capitalize text-ink/85">
          {user.role === "employer" ? (
            <Briefcase className="h-3 w-3 text-brand-700" />
          ) : (
            <UserRound className="h-3 w-3 text-brand-700" />
          )}
          {user.role}
        </span>
      </div>

      {/* Account Status */}
      <div className="flex items-center gap-2 md:block">
        <span className="text-[11px] font-semibold text-muted md:hidden">
          Status:
        </span>
        <Badge tone={user.status === "active" ? "green" : "rose"}>
          {titleCase(user.status)}
        </Badge>
      </div>

      {/* Location */}
      <div className="flex items-center gap-1.5 truncate text-xs font-medium text-muted sm:text-sm">
        <MapPin className="h-3.5 w-3.5 shrink-0 text-muted/75" />
        <span className="truncate">{user.location ?? "—"}</span>
      </div>

      {/* Moderation Action */}
      <div className="flex justify-end pt-1 md:pt-0">
        <Button
          size="sm"
          variant="outline"
          disabled={isMutating}
          onClick={() => onToggleSuspend(user)}
          className={`gap-1.5 transition-all duration-150 ${
            isSuspended
              ? "border-emerald-200 bg-emerald-50/60 text-emerald-700 hover:border-emerald-300 hover:bg-emerald-100/70"
              : "hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
          }`}
        >
          {isMutating ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Updating...</span>
            </>
          ) : isSuspended ? (
            <>
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Unsuspend</span>
            </>
          ) : (
            <>
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Suspend</span>
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
