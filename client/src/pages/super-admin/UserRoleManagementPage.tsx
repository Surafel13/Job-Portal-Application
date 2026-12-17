import { zodResolver } from "@hookform/resolvers/zod";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { motion } from "motion/react";
import { Check, Lock, Minus, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Avatar } from "../../components/ui/Avatar";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { DebouncedInput } from "../../components/ui/DebouncedInput";
import { Field, Input, Select } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import { Pagination } from "../../components/ui/Pagination";
import { SortHeader } from "../../components/ui/SortHeader";
import { EmptyState, ErrorState, Spinner } from "../../components/ui/States";
import { useListParams } from "../../hooks/useListParams";
import { cn } from "../../lib/cn";
import { formatDate, timeAgo, titleCase } from "../../lib/format";
import { superAdminKeys, superAdminService } from "../../services/superAdmin.service";
import { useAuthStore } from "../../store/authStore";
import { toast } from "../../store/toastStore";
import type { User, UserRole, UserStatus } from "../../types/models";

const PAGE_SIZE = 10;

const roleTabs: { id: UserRole; label: string }[] = [
  { id: "worker", label: "Workers" },
  { id: "employer", label: "Employers" },
  { id: "admin", label: "Admins" },
  { id: "superAdmin", label: "Super admins" },
];

const roleTone: Record<UserRole, "blue" | "violet" | "pink" | "amber"> = {
  worker: "blue",
  employer: "violet",
  admin: "pink",
  superAdmin: "amber",
};

const statusTone: Record<UserStatus, "green" | "rose" | "amber"> = {
  active: "green",
  suspended: "rose",
  deactivated: "amber",
};

const statuses: UserStatus[] = ["active", "suspended", "deactivated"];

const DEFAULTS = {
  role: "worker",
  status: "",
  search: "",
  sortBy: "createdAt",
  sortOrder: "desc",
  view: "users",
};

/** Mirrors the route guards in server/src/modules/*. Read-only. */
const matrix: { label: string; hint: string; roles: UserRole[] }[] = [
  { label: "Browse and search jobs", hint: "Public endpoints", roles: ["worker", "employer", "admin", "superAdmin"] },
  { label: "Apply, save jobs and manage resumes", hint: "/application, /saved-job, /resumes", roles: ["worker"] },
  { label: "Create job listings", hint: "POST /jobs", roles: ["employer"] },
  { label: "Edit, close and delete job listings", hint: "PATCH/DELETE /jobs", roles: ["employer", "admin", "superAdmin"] },
  { label: "Review applicants and update status", hint: "/application/job/:id", roles: ["employer"] },
  { label: "Submit reports", hint: "POST /report", roles: ["worker", "employer"] },
  { label: "Verify employers, moderate jobs, suspend users", hint: "/admin/*", roles: ["admin", "superAdmin"] },
  { label: "Review and resolve reports", hint: "/report", roles: ["admin", "superAdmin"] },
  { label: "View applicant profiles", hint: "/applicants/:id", roles: ["admin", "superAdmin"] },
  { label: "Reindex semantic search", hint: "/semantic-search/reindex", roles: ["admin", "superAdmin"] },
  { label: "Delete reports", hint: "DELETE /report/:id", roles: ["superAdmin"] },
  { label: "Manage categories", hint: "POST/PATCH/DELETE /categories", roles: ["superAdmin"] },
  { label: "Create admins, change roles, delete users", hint: "/super-admin/*", roles: ["superAdmin"] },
  { label: "Audit logs and system settings", hint: "/super-admin/*", roles: ["superAdmin"] },
];

type Pending =
  | { kind: "status"; user: User; next: UserStatus }
  | { kind: "role"; user: User; next: "admin" | "superAdmin" }
  | { kind: "delete"; user: User };

export function UserRoleManagementPage() {
  const me = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const { values, page, set } = useListParams(DEFAULTS);

  const [createOpen, setCreateOpen] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);

  const role = values.role as UserRole;
  const sortOrder = values.sortOrder as "asc" | "desc";

  const params = {
    role,
    status: values.status,
    search: values.search,
    sortBy: values.sortBy,
    sortOrder,
    page,
    limit: PAGE_SIZE,
  };

  const users = useQuery({
    queryKey: superAdminKeys.users(params),
    queryFn: () => superAdminService.users(params),
    placeholderData: keepPreviousData,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: superAdminKeys.all });

  const run = useMutation({
    mutationFn: async (action: Pending) => {
      if (action.kind === "status") {
        await superAdminService.setUserStatus(action.user._id, action.next);
        return `${action.user.fullName} is now ${action.next}.`;
      }
      if (action.kind === "role") {
        await superAdminService.setUserRole(action.user._id, action.next);
        return `${action.user.fullName} is now ${action.next === "admin" ? "an admin" : "a super admin"}.`;
      }
      await superAdminService.deleteUser(action.user._id);
      return `${action.user.fullName} was deleted.`;
    },
    onSuccess: (message) => {
      toast.success(message);
      setPending(null);
      void refresh();
    },
    onError: (error: Error) => {
      toast.error(error.message);
      setPending(null);
    },
  });

  const list = users.data?.data.users ?? [];
  const counts = users.data?.data.counts ?? {};

  const onSort = (field: string, order: "asc" | "desc") => set({ sortBy: field, sortOrder: order });

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">User & Role Management</h1>
          <p className="text-muted">Manage accounts, access status and role permissions.</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <UserPlus className="h-4 w-4" /> Create admin
        </Button>
      </div>

      <div className="flex gap-2">
        {(
          [
            { id: "users", label: "Users" },
            { id: "roles", label: "Roles & permissions" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => set({ view: tab.id })}
            className={cn(
              "rounded-full px-4 py-2 text-sm font-semibold",
              values.view === tab.id ? "bg-brand-600 text-white" : "bg-white text-muted ring-1 ring-line",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {values.view === "roles" ? (
        <PermissionsMatrix />
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {roleTabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => set({ role: tab.id })}
                className={cn(
                  "rounded-full px-4 py-2 text-sm font-semibold",
                  role === tab.id ? "bg-brand-100 text-brand-700" : "bg-white text-muted ring-1 ring-line",
                )}
              >
                {tab.label} ({counts[tab.id] ?? "–"})
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
            <DebouncedInput
              value={values.search}
              onCommit={(value) => set({ search: value.trim() })}
              placeholder="Search by name or email"
              aria-label="Search users"
              className="rounded-full border border-line bg-white px-4 py-2.5 text-sm outline-none focus:border-brand-400"
            />
            <Select
              className="py-2.5"
              value={values.status}
              onChange={(e) => set({ status: e.target.value })}
              aria-label="Filter by status"
            >
              <option value="">All statuses</option>
              {statuses.map((item) => (
                <option key={item} value={item}>
                  {titleCase(item)}
                </option>
              ))}
            </Select>
          </div>

          {users.isLoading ? <Spinner label="Loading users" /> : null}
          {users.isError ? (
            <ErrorState message={(users.error as Error).message} onRetry={() => void users.refetch()} />
          ) : null}

          {users.data ? (
            <div
              className={cn(
                "overflow-hidden rounded-3xl bg-white ring-1 ring-line transition-opacity",
                users.isPlaceholderData && "opacity-60",
              )}
            >
              <div className="hidden grid-cols-[2fr_1fr_1fr_1fr_230px] gap-3 border-b border-line px-5 py-3 md:grid">
                <SortHeader label="User" field="fullName" sortBy={values.sortBy} sortOrder={sortOrder} onSort={onSort} />
                <SortHeader label="Status" field="status" sortBy={values.sortBy} sortOrder={sortOrder} onSort={onSort} />
                <SortHeader label="Last login" field="lastLogin" sortBy={values.sortBy} sortOrder={sortOrder} onSort={onSort} />
                <SortHeader label="Joined" field="createdAt" sortBy={values.sortBy} sortOrder={sortOrder} onSort={onSort} />
                <span className="text-xs font-bold text-muted">Actions</span>
              </div>

              {list.map((user) => {
                const isMe = user._id === me?._id;
                const isSuper = user.role === "superAdmin";
                const isAdminTier = user.role === "admin" || isSuper;
                const busy = run.isPending && run.variables?.user._id === user._id;

                return (
                  <div
                    key={user._id}
                    className="grid items-center gap-3 border-b border-line px-5 py-4 last:border-0 md:grid-cols-[2fr_1fr_1fr_1fr_230px]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={user.fullName} src={user.profileImage} />
                      <div className="min-w-0">
                        <p className="truncate font-bold">{user.fullName}</p>
                        <p className="truncate text-xs text-muted">{user.email}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone={statusTone[user.status]}>{titleCase(user.status)}</Badge>
                      <Badge tone={roleTone[user.role]}>{titleCase(user.role)}</Badge>
                    </div>
                    <p className="text-sm text-muted">{user.lastLogin ? timeAgo(user.lastLogin) : "Never"}</p>
                    <p className="text-sm text-muted">{formatDate(user.createdAt)}</p>

                    {isMe ? (
                      <p className="flex items-center gap-1.5 text-xs text-muted">
                        <Lock className="h-3.5 w-3.5" /> Your account
                      </p>
                    ) : (
                      <div className="flex items-center gap-2">
                        {isSuper ? (
                          <p className="flex items-center gap-1.5 text-xs text-muted">
                            <Lock className="h-3.5 w-3.5" /> Protected
                          </p>
                        ) : (
                          <Select
                            className="w-32 px-3 py-1.5"
                            value={user.status}
                            disabled={busy}
                            aria-label={`Status for ${user.fullName}`}
                            onChange={(e) =>
                              setPending({ kind: "status", user, next: e.target.value as UserStatus })
                            }
                          >
                            {statuses.map((item) => (
                              <option key={item} value={item}>
                                {titleCase(item)}
                              </option>
                            ))}
                          </Select>
                        )}
                        {isAdminTier ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            aria-label={`Change role for ${user.fullName}`}
                            title={isSuper ? "Demote to admin" : "Promote to super admin"}
                            onClick={() =>
                              setPending({ kind: "role", user, next: isSuper ? "admin" : "superAdmin" })
                            }
                          >
                            <ShieldCheck className="h-4 w-4" />
                          </Button>
                        ) : null}
                        {!isSuper ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            aria-label={`Delete ${user.fullName}`}
                            onClick={() => setPending({ kind: "delete", user })}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        ) : null}
                      </div>
                    )}
                  </div>
                );
              })}

              {list.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    title="No users found"
                    description="Try a different search term or clear the status filter."
                  />
                </div>
              ) : null}
              <Pagination meta={users.data.meta} onPage={(p) => set({ page: String(p) })} />
            </div>
          ) : null}
        </>
      )}

      <CreateAdminModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => void refresh()}
      />

      <ConfirmDialog
        open={pending !== null}
        pending={run.isPending}
        tone={pending?.kind === "status" && pending.next === "active" ? "primary" : pending?.kind === "role" ? "primary" : "danger"}
        title={confirmTitle(pending)}
        description={confirmDescription(pending)}
        confirmLabel={confirmLabel(pending)}
        onCancel={() => setPending(null)}
        onConfirm={() => pending && run.mutate(pending)}
      />
    </motion.div>
  );
}

function confirmTitle(p: Pending | null) {
  if (!p) return "";
  if (p.kind === "delete") return `Delete ${p.user.fullName}?`;
  if (p.kind === "role") return p.next === "admin" ? "Demote to admin?" : "Promote to super admin?";
  return `Set ${p.user.fullName} to ${p.next}?`;
}

function confirmDescription(p: Pending | null) {
  if (!p) return "";
  if (p.kind === "delete")
    return "This permanently removes the account, their profile, saved jobs and notifications. This can't be undone.";
  if (p.kind === "role")
    return p.next === "admin"
      ? `${p.user.fullName} will lose super admin access. Existing sessions keep the old role for up to 15 minutes.`
      : `${p.user.fullName} will gain full control of the platform, including this console.`;
  return p.next === "active"
    ? "The user will be able to sign in again."
    : "The user will no longer be able to sign in. Existing sessions expire within 15 minutes.";
}

function confirmLabel(p: Pending | null) {
  if (!p) return "Confirm";
  if (p.kind === "delete") return "Delete user";
  if (p.kind === "role") return "Change role";
  return "Update status";
}

const createSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(100),
  email: z.email("Enter a valid email"),
  password: z
    .string()
    .min(8, "At least 8 characters")
    .regex(/[A-Za-z]/, "Include a letter")
    .regex(/\d/, "Include a number"),
  role: z.enum(["admin", "superAdmin"]),
});
type CreateValues = z.infer<typeof createSchema>;

function CreateAdminModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const form = useForm<CreateValues>({
    resolver: zodResolver(createSchema),
    defaultValues: { fullName: "", email: "", password: "", role: "admin" },
  });

  const create = useMutation({
    mutationFn: (values: CreateValues) => superAdminService.createAdmin(values),
    onSuccess: (_res, values) => {
      toast.success(`${values.fullName} was added as ${values.role === "admin" ? "an admin" : "a super admin"}.`);
      form.reset();
      onCreated();
      onClose();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const errors = form.formState.errors;

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={create.isPending}
      title="Create admin account"
      description="The new admin can sign in immediately with these credentials."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={create.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="create-admin-form" disabled={create.isPending}>
            {create.isPending ? "Creating…" : "Create account"}
          </Button>
        </>
      }
    >
      <form
        id="create-admin-form"
        className="space-y-4"
        onSubmit={form.handleSubmit((values) => create.mutate(values))}
      >
        <Field label="Full name" error={errors.fullName?.message}>
          <Input {...form.register("fullName")} />
        </Field>
        <Field label="Email address" error={errors.email?.message}>
          <Input type="email" autoComplete="off" {...form.register("email")} />
        </Field>
        <Field label="Temporary password" error={errors.password?.message}>
          <Input type="password" autoComplete="new-password" {...form.register("password")} />
        </Field>
        <Field label="Role" error={errors.role?.message}>
          <Select {...form.register("role")}>
            <option value="admin">Admin</option>
            <option value="superAdmin">Super admin</option>
          </Select>
        </Field>
      </form>
    </Modal>
  );
}

function PermissionsMatrix() {
  return (
    <div className="space-y-4">
      <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-700">
        This matrix is read-only. It reflects the route guards currently enforced by the API.
      </p>
      <div className="overflow-x-auto rounded-3xl bg-white ring-1 ring-line">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-line text-xs font-bold text-muted">
              <th className="px-5 py-3">Capability</th>
              {roleTabs.map((tab) => (
                <th key={tab.id} className="px-3 py-3 text-center">
                  {titleCase(tab.id)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.map((row) => (
              <tr key={row.label} className="border-b border-line last:border-0">
                <td className="px-5 py-3">
                  <p className="font-semibold">{row.label}</p>
                  <p className="text-xs text-muted">{row.hint}</p>
                </td>
                {roleTabs.map((tab) => (
                  <td key={tab.id} className="px-3 py-3 text-center">
                    {row.roles.includes(tab.id) ? (
                      <Check className="mx-auto h-4 w-4 text-emerald-600" aria-label="Allowed" />
                    ) : (
                      <Minus className="mx-auto h-4 w-4 text-slate-300" aria-label="Not allowed" />
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
