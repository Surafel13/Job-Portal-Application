import { Sparkles } from "lucide-react";
import { Link, useLocation } from "react-router";
import { useAuthStore } from "../../store/authStore";

/** Floating "Ask AI" shortcut for worker and employer dashboards. */
export function SupportLauncher() {
  const role = useAuthStore((s) => s.user?.role);
  const { pathname } = useLocation();

  if (role !== "worker" && role !== "employer") return null;

  const to = `/${role}/support`;
  if (pathname === to) return null;

  return (
    <Link
      to={to}
      aria-label="Ask the AI assistant"
      className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-brand-600 to-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-600/30 transition hover:-translate-y-0.5 hover:shadow-xl"
    >
      <Sparkles className="h-4 w-4" />
      <span className="hidden sm:inline">Ask AI</span>
    </Link>
  );
}
