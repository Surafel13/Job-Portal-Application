import { Wrench } from "lucide-react";
import { usePublicSettings } from "../../hooks/usePublicSettings";
import { useAuthStore } from "../../store/authStore";

export function MaintenanceBanner() {
  const settings = usePublicSettings();
  const role = useAuthStore((s) => s.user?.role);

  if (!settings.data?.maintenanceMode) return null;

  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 bg-amber-100 px-4 py-2 text-center text-sm font-semibold text-amber-900"
    >
      <Wrench className="h-4 w-4 shrink-0" />
      {role === "superAdmin"
        ? "Maintenance mode is on. Only super admins can use the platform."
        : settings.data.maintenanceMessage}
    </div>
  );
}
