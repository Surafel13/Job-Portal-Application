import { zodResolver } from "@hookform/resolvers/zod";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { DebouncedInput } from "../../components/ui/DebouncedInput";
import { Field, Input, Select, Textarea } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import { Pagination } from "../../components/ui/Pagination";
import { SortHeader } from "../../components/ui/SortHeader";
import { EmptyState, ErrorState, Spinner } from "../../components/ui/States";
import { Switch } from "../../components/ui/Switch";
import { useListParams } from "../../hooks/useListParams";
import { cn } from "../../lib/cn";
import { formatDate } from "../../lib/format";
import { superAdminKeys, superAdminService } from "../../services/superAdmin.service";
import { toast } from "../../store/toastStore";
import type { CategoryRow } from "../../types/superAdmin";

const PAGE_SIZE = 10;
const DEFAULTS = { search: "", isActive: "", sortBy: "name", sortOrder: "asc" };

const slugify = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const schema = z.object({
  name: z.string().trim().min(2, "At least 2 characters").max(100),
  slug: z
    .string()
    .trim()
    .min(2, "At least 2 characters")
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers and hyphens only"),
  description: z.string().trim().max(500, "Max 500 characters"),
  isActive: z.boolean(),
});
type FormValues = z.infer<typeof schema>;

export function CategoriesPage() {
  const queryClient = useQueryClient();
  const { values, page, set } = useListParams(DEFAULTS);
  const [editing, setEditing] = useState<CategoryRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<CategoryRow | null>(null);
  const sortOrder = values.sortOrder as "asc" | "desc";

  const params = {
    search: values.search,
    isActive: values.isActive,
    sortBy: values.sortBy,
    sortOrder,
    page,
    limit: PAGE_SIZE,
  };

  const categories = useQuery({
    queryKey: superAdminKeys.categories(params),
    queryFn: () => superAdminService.categories(params),
    placeholderData: keepPreviousData,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: superAdminKeys.all });

  const toggle = useMutation({
    mutationFn: (category: CategoryRow) =>
      superAdminService.updateCategory(category._id, { isActive: !category.isActive }),
    onSuccess: (_res, category) => {
      toast.success(`${category.name} ${category.isActive ? "deactivated" : "activated"}.`);
      void refresh();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: (category: CategoryRow) => superAdminService.deleteCategory(category._id),
    onSuccess: (_res, category) => {
      toast.success(`${category.name} was deleted.`);
      setDeleting(null);
      void refresh();
    },
    onError: (error: Error) => {
      toast.error(error.message);
      setDeleting(null);
    },
  });

  const rows = categories.data?.data.categories ?? [];
  const counts = categories.data?.data.counts ?? {};
  const onSort = (field: string, order: "asc" | "desc") => set({ sortBy: field, sortOrder: order });

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">Categories</h1>
          <p className="text-muted">
            {(counts.true ?? 0) + (counts.false ?? 0)} total · {counts.true ?? 0} active · {counts.false ?? 0} inactive
          </p>
        </div>
        <Button onClick={() => setEditing("new")}>
          <Plus className="h-4 w-4" /> New category
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
        <DebouncedInput
          value={values.search}
          onCommit={(v) => set({ search: v.trim() })}
          placeholder="Search by name or slug"
          aria-label="Search categories"
          className="rounded-full border border-line bg-white px-4 py-2.5 text-sm outline-none focus:border-brand-400"
        />
        <Select
          className="py-2.5"
          value={values.isActive}
          onChange={(e) => set({ isActive: e.target.value })}
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </Select>
      </div>

      {categories.isLoading ? <Spinner label="Loading categories" /> : null}
      {categories.isError ? (
        <ErrorState message={(categories.error as Error).message} onRetry={() => void categories.refetch()} />
      ) : null}

      {categories.data ? (
        <div className={cn("overflow-hidden rounded-3xl bg-white ring-1 ring-line", categories.isPlaceholderData && "opacity-60")}>
          <div className="hidden grid-cols-[2fr_1fr_1fr_1fr_1fr_110px] gap-3 border-b border-line px-5 py-3 md:grid">
            <SortHeader label="Category" field="name" sortBy={values.sortBy} sortOrder={sortOrder} onSort={onSort} />
            <SortHeader label="Jobs" field="jobCount" sortBy={values.sortBy} sortOrder={sortOrder} onSort={onSort} />
            <span className="text-xs font-bold text-muted">Worker profiles</span>
            <span className="text-xs font-bold text-muted">Active</span>
            <SortHeader label="Created" field="createdAt" sortBy={values.sortBy} sortOrder={sortOrder} onSort={onSort} />
            <span className="text-xs font-bold text-muted">Actions</span>
          </div>

          {rows.map((category) => (
            <div
              key={category._id}
              className="grid items-center gap-3 border-b border-line px-5 py-4 last:border-0 md:grid-cols-[2fr_1fr_1fr_1fr_1fr_110px]"
            >
              <div className="min-w-0">
                <p className="truncate font-bold">{category.name}</p>
                <p className="truncate text-xs text-muted">
                  /{category.slug}
                  {category.description ? ` · ${category.description}` : ""}
                </p>
              </div>
              <p className="text-sm text-muted">{category.jobCount}</p>
              <p className="text-sm text-muted">{category.workerCount}</p>
              <div className="flex items-center gap-2">
                <Switch
                  checked={category.isActive}
                  label={`${category.isActive ? "Deactivate" : "Activate"} ${category.name}`}
                  disabled={toggle.isPending && toggle.variables?._id === category._id}
                  onChange={() => toggle.mutate(category)}
                />
                <Badge tone={category.isActive ? "green" : "slate"}>{category.isActive ? "Active" : "Inactive"}</Badge>
              </div>
              <p className="text-sm text-muted">{formatDate(category.createdAt)}</p>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" aria-label={`Edit ${category.name}`} onClick={() => setEditing(category)}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="outline" aria-label={`Delete ${category.name}`} onClick={() => setDeleting(category)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}

          {rows.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No categories found"
                description="Try a different search, or create a new category."
                action={<Button onClick={() => setEditing("new")}>New category</Button>}
              />
            </div>
          ) : null}
          <Pagination meta={categories.data.meta} onPage={(p) => set({ page: String(p) })} />
        </div>
      ) : null}

      {editing ? (
        <CategoryFormModal
          category={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => void refresh()}
        />
      ) : null}

      <ConfirmDialog
        open={deleting !== null}
        pending={remove.isPending}
        title={`Delete ${deleting?.name ?? "category"}?`}
        description={
          deleting && (deleting.jobCount > 0 || deleting.workerCount > 0)
            ? `This category is used by ${deleting.jobCount} job(s) and ${deleting.workerCount} worker profile(s), so it can't be deleted. Deactivate it instead.`
            : "This permanently removes the category. This can't be undone."
        }
        confirmLabel="Delete category"
        confirmDisabled={Boolean(deleting && (deleting.jobCount > 0 || deleting.workerCount > 0))}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </motion.div>
  );
}

function CategoryFormModal({
  category,
  onClose,
  onSaved,
}: {
  category: CategoryRow | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = category !== null;
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: category?.name ?? "",
      slug: category?.slug ?? "",
      description: category?.description ?? "",
      isActive: category?.isActive ?? true,
    },
  });

  const name = useWatch({ control: form.control, name: "name" });
  const isActive = useWatch({ control: form.control, name: "isActive" });
  const slugTouched = form.formState.dirtyFields.slug;
  useEffect(() => {
    if (!isEdit && !slugTouched) form.setValue("slug", slugify(name));
  }, [name, isEdit, slugTouched, form]);

  const save = useMutation({
    mutationFn: (v: FormValues) => {
      const payload = { ...v, description: v.description || undefined };
      return isEdit
        ? superAdminService.updateCategory(category._id, {
            name: v.name,
            slug: v.slug,
            description: v.description,
            isActive: v.isActive,
          })
        : superAdminService.createCategory({ ...payload, isActive: v.isActive });
    },
    onSuccess: (_res, v) => {
      toast.success(`${v.name} ${isEdit ? "updated" : "created"}.`);
      onSaved();
      onClose();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const errors = form.formState.errors;

  return (
    <Modal
      open
      onClose={onClose}
      busy={save.isPending}
      title={isEdit ? "Edit category" : "New category"}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="category-form" disabled={save.isPending}>
            {save.isPending ? "Saving…" : isEdit ? "Save changes" : "Create category"}
          </Button>
        </>
      }
    >
      <form id="category-form" className="space-y-4" onSubmit={form.handleSubmit((v) => save.mutate(v))}>
        <Field label="Name" error={errors.name?.message}>
          <Input {...form.register("name")} />
        </Field>
        <Field label="Slug" error={errors.slug?.message}>
          <Input {...form.register("slug")} />
        </Field>
        <Field label="Description" error={errors.description?.message}>
          <Textarea rows={3} {...form.register("description")} />
        </Field>
        <div className="flex items-center justify-between rounded-2xl border border-line px-4 py-3">
          <div>
            <p className="text-sm font-semibold">Active</p>
            <p className="text-xs text-muted">Inactive categories are hidden from job and profile forms.</p>
          </div>
          <Switch
            checked={isActive}
            label="Active"
            onChange={(v) => form.setValue("isActive", v, { shouldDirty: true })}
          />
        </div>
      </form>
    </Modal>
  );
}
