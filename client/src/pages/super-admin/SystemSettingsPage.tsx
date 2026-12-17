import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { Field, Input, Textarea } from "../../components/ui/Input";
import { ErrorState, Spinner } from "../../components/ui/States";
import { Switch } from "../../components/ui/Switch";
import { timeAgo } from "../../lib/format";
import { superAdminKeys, superAdminService } from "../../services/superAdmin.service";
import { toast } from "../../store/toastStore";
import type { AdminSystemSettings, SystemSettings } from "../../types/superAdmin";

export function SystemSettingsPage() {
  const settings = useQuery({
    queryKey: superAdminKeys.settings,
    queryFn: () => superAdminService.settings().then((r) => r.data),
  });

  if (settings.isLoading) return <Spinner label="Loading settings" />;
  if (settings.isError || !settings.data) {
    return (
      <ErrorState
        message={(settings.error as Error | null)?.message ?? "Unable to load settings."}
        onRetry={() => void settings.refetch()}
      />
    );
  }

  return <SettingsForm key={settings.data.updatedAt ?? "default"} initial={settings.data} />;
}

const FIELDS: (keyof SystemSettings)[] = [
  "platformName",
  "supportEmail",
  "maintenanceMode",
  "maintenanceMessage",
  "workerRegistrationOpen",
  "employerRegistrationOpen",
  "aiFeaturesEnabled",
];

function SettingsForm({ initial }: { initial: AdminSystemSettings }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<SystemSettings>({
    platformName: initial.platformName,
    supportEmail: initial.supportEmail,
    maintenanceMode: initial.maintenanceMode,
    maintenanceMessage: initial.maintenanceMessage,
    workerRegistrationOpen: initial.workerRegistrationOpen,
    employerRegistrationOpen: initial.employerRegistrationOpen,
    aiFeaturesEnabled: initial.aiFeaturesEnabled,
  });
  const [confirmOpen, setConfirmOpen] = useState(false);

  const update = <K extends keyof SystemSettings>(key: K, value: SystemSettings[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const changed = FIELDS.filter((key) => form[key] !== initial[key]);
  const dirty = changed.length > 0;

  const errors: Partial<Record<keyof SystemSettings, string>> = {};
  if (form.platformName.trim().length < 2) errors.platformName = "At least 2 characters.";
  if (form.supportEmail && !/^\S+@\S+\.\S+$/.test(form.supportEmail)) errors.supportEmail = "Enter a valid email.";
  if (form.maintenanceMessage.trim().length < 5) errors.maintenanceMessage = "At least 5 characters.";
  const invalid = Object.keys(errors).length > 0;

  const save = useMutation({
    mutationFn: () => {
      const patch = Object.fromEntries(changed.map((key) => [key, form[key]])) as Partial<SystemSettings>;
      return superAdminService.updateSettings(patch);
    },
    onSuccess: () => {
      toast.success("Settings saved.");
      setConfirmOpen(false);
      void queryClient.invalidateQueries({ queryKey: superAdminKeys.all });
      void queryClient.invalidateQueries({ queryKey: ["settings", "public"] });
    },
    onError: (error: Error) => {
      toast.error(error.message);
      setConfirmOpen(false);
    },
  });

  const submit = () => {
    if (invalid) return;
    if (changed.includes("maintenanceMode") && form.maintenanceMode) setConfirmOpen(true);
    else save.mutate();
  };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold">System Settings</h1>
        <p className="text-muted">
          Platform-wide behavior. Changes apply within seconds and are recorded in the audit log.
          {initial.updatedAt
            ? ` Last updated ${timeAgo(initial.updatedAt)}${initial.updatedByName ? ` by ${initial.updatedByName}` : ""}.`
            : ""}
        </p>
      </div>

      <section className="space-y-4 rounded-3xl bg-white p-6 ring-1 ring-line">
        <h2 className="font-bold">General</h2>
        <Field label="Platform name" error={errors.platformName}>
          <Input value={form.platformName} maxLength={60} onChange={(e) => update("platformName", e.target.value)} />
        </Field>
        <Field label="Support email" error={errors.supportEmail}>
          <Input type="email" value={form.supportEmail} placeholder="support@example.com" onChange={(e) => update("supportEmail", e.target.value)} />
        </Field>
      </section>

      <section className="space-y-2 rounded-3xl bg-white p-6 ring-1 ring-line">
        <h2 className="font-bold">Access & features</h2>
        <ToggleRow
          title="Worker registration"
          description="Allow new job seekers to create accounts."
          checked={form.workerRegistrationOpen}
          onChange={(v) => update("workerRegistrationOpen", v)}
        />
        <ToggleRow
          title="Employer registration"
          description="Allow new employers to create accounts."
          checked={form.employerRegistrationOpen}
          onChange={(v) => update("employerRegistrationOpen", v)}
        />
        <ToggleRow
          title="AI features"
          description="Job recommendations, semantic search, job description generator and the support assistant."
          checked={form.aiFeaturesEnabled}
          onChange={(v) => update("aiFeaturesEnabled", v)}
        />
      </section>

      <section className="space-y-4 rounded-3xl bg-white p-6 ring-1 ring-line">
        <h2 className="font-bold">Maintenance</h2>
        <ToggleRow
          title="Maintenance mode"
          description="Blocks everyone except super admins and shows the message below."
          checked={form.maintenanceMode}
          onChange={(v) => update("maintenanceMode", v)}
        />
        <Field label="Maintenance message" error={errors.maintenanceMessage}>
          <Textarea rows={3} maxLength={300} value={form.maintenanceMessage} onChange={(e) => update("maintenanceMessage", e.target.value)} />
        </Field>
      </section>

      <div className="flex items-center gap-3">
        <Button onClick={submit} disabled={!dirty || invalid || save.isPending}>
          {save.isPending ? "Saving…" : "Save changes"}
        </Button>
        <Button
          variant="outline"
          disabled={!dirty || save.isPending}
          onClick={() =>
            setForm({
              platformName: initial.platformName,
              supportEmail: initial.supportEmail,
              maintenanceMode: initial.maintenanceMode,
              maintenanceMessage: initial.maintenanceMessage,
              workerRegistrationOpen: initial.workerRegistrationOpen,
              employerRegistrationOpen: initial.employerRegistrationOpen,
              aiFeaturesEnabled: initial.aiFeaturesEnabled,
            })
          }
        >
          Discard
        </Button>
        {dirty ? <span className="text-sm text-muted">{changed.length} unsaved change{changed.length === 1 ? "" : "s"}</span> : null}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        pending={save.isPending}
        title="Turn on maintenance mode?"
        description="All workers, employers and admins will be blocked immediately. Only super admins can use the platform until you turn it off."
        confirmLabel="Enable maintenance mode"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => save.mutate()}
      />
    </motion.div>
  );
}

function ToggleRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-line px-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold">{title}</p>
        <p className="text-xs text-muted">{description}</p>
      </div>
      <Switch checked={checked} onChange={onChange} label={title} />
    </div>
  );
}
