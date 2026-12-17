import {
  Bell,
  Briefcase,
  ChevronRight,
  FileText,
  Flag,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  PlusCircle,
  Settings,
  Shield,
  Sparkles,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import { NavLink, Outlet, useLocation } from "react-router";
import { superAdminNav } from "../../config/superAdminNav";
import { useLogout } from "../../hooks/useAuth";
import { cn } from "../../lib/cn";
import { useAuthStore } from "../../store/authStore";
import type { UserRole } from "../../types/models";
import { SupportLauncher } from "../support/SupportLauncher";
import { Avatar } from "../ui/Avatar";
import { Logo } from "./Logo";
import { Toaster } from "../ui/Toaster";
import { MaintenanceBanner } from "./MaintenanceBanner";

interface NavItem {
  to: string;
  icon: LucideIcon;
  label: string;
  /** Page exists but is still a placeholder */
  soon?: boolean;
}

const ROOT_PATHS = ["/worker", "/employer", "/admin", "/super-admin"];

const ROLE_LABELS: Record<UserRole, string> = {
  worker: "Worker",
  employer: "Employer",
  admin: "Admin",
  superAdmin: "Super Admin",
};

function itemsFor(role?: UserRole): NavItem[] {
  if (role === "employer") {
    return [
      { to: "/employer", icon: LayoutDashboard, label: "Dashboard" },
      { to: "/employer/jobs/new", icon: PlusCircle, label: "Post a Job" },
      { to: "/employer/applicants", icon: Users, label: "Applicants" },
      { to: "/messages", icon: MessageSquare, label: "Messages" },
      { to: "/employer/support", icon: Sparkles, label: "AI Assistant" },
      { to: "/employer/settings", icon: Settings, label: "Settings" },
    ];
  }
  if (role === "superAdmin") {
    return superAdminNav.map((item) => ({
      to: item.to,
      icon: item.icon,
      label: item.label,
      soon: !item.ready,
    }));
  }
  if (role === "admin") {
    return [
      { to: "/admin", icon: LayoutDashboard, label: "Dashboard" },
      { to: "/admin/users", icon: Users, label: "Users" },
      { to: "/admin/companies", icon: Briefcase, label: "Employers" },
      { to: "/admin/jobs", icon: Briefcase, label: "Jobs" },
      { to: "/admin/reports", icon: Flag, label: "Reports" },
      { to: "/admin/moderation", icon: Shield, label: "AI moderation" },
      { to: "/messages", icon: Bell, label: "Alerts" },
      { to: "/admin/settings", icon: Shield, label: "Settings" },
    ];
  }
  return [
    { to: "/worker", icon: LayoutDashboard, label: "Dashboard" },
    { to: "/worker/profile", icon: UserRound, label: "My Profile" },
    { to: "/jobs", icon: Briefcase, label: "Find Jobs" },
    { to: "/worker/applications", icon: FileText, label: "Applications" },
    { to: "/messages", icon: MessageSquare, label: "Messages" },
    { to: "/worker/support", icon: Sparkles, label: "AI Assistant" },
    { to: "/worker/settings", icon: Settings, label: "Settings" },
  ];
}

export function DashboardLayout() {
  const user = useAuthStore((s) => s.user);
  const logout = useLogout();
  const location = useLocation();
  const items = itemsFor(user?.role);

  const activeItem =
    items.find((item) =>
      ROOT_PATHS.includes(item.to)
        ? location.pathname === item.to
        : location.pathname.startsWith(item.to),
    ) ?? items[0];

  const roleLabel = user?.role ? ROLE_LABELS[user.role] : "Workspace";

  return (
    <div className="flex min-h-screen bg-surface/45 text-ink">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[268px] shrink-0 flex-col overflow-hidden border-r border-white/10 bg-[#110e2e] text-white shadow-2xl lg:flex">
        {/* Subtle top ambient glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-16 h-60 w-60 rounded-full bg-brand-600/25 blur-3xl"
        />

        {/* Brand Header */}
        <div className="relative z-10 border-b border-white/10 px-6 py-5">
          <Logo light />
          <div className="mt-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-white/8 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-white/75 ring-1 ring-white/10">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {roleLabel} Portal
            </span>
          </div>
        </div>

        {/* Navigation Section */}
        <div className="relative z-10 flex flex-1 flex-col overflow-hidden px-4 pt-5 pb-4">
          <p className="px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white/40">
            Menu
          </p>

          <nav
            aria-label="Dashboard navigation"
            className="scrollbar-thin mt-2.5 flex-1 space-y-1 overflow-y-auto pr-0.5"
          >
            {items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={ROOT_PATHS.includes(item.to)}
                className={({ isActive }) =>
                  cn(
                    "group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-white/70 transition-all duration-150 hover:bg-white/8 hover:text-white",
                    isActive &&
                      "bg-white/14 text-white shadow-sm ring-1 ring-white/15",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive ? (
                      <span
                        aria-hidden="true"
                        className="absolute top-2 bottom-2 left-1 w-1 rounded-full bg-brand-400"
                      />
                    ) : null}

                    <span
                      className={cn(
                        "grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-colors duration-150",
                        isActive
                          ? "bg-brand-600 text-white shadow-xs"
                          : "bg-white/5 text-white/70 group-hover:bg-white/10 group-hover:text-white",
                      )}
                    >
                      <item.icon className="h-4 w-4" />
                    </span>

                    <span className="truncate">{item.label}</span>

                    {item.soon ? (
                      <span className="ml-auto rounded-full bg-white/12 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white/80 ring-1 ring-white/10">
                        Soon
                      </span>
                    ) : null}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Sidebar Footer / Account & Logout */}
        <div className="relative z-10 border-t border-white/10 bg-black/15 p-4">
          <button
            type="button"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-rose-300/85 transition-all duration-150 hover:bg-rose-500/15 hover:text-rose-200 disabled:opacity-60"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-rose-500/10 text-rose-300">
              <LogOut className="h-4 w-4" />
            </span>
            <span>{logout.isPending ? "Signing out..." : "Logout"}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <MaintenanceBanner />
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-line/80 bg-white/85 px-4 shadow-[0_1px_3px_0_rgba(15,23,42,0.03)] backdrop-blur-xl sm:px-6 lg:px-8">
          {/* Mobile Brand Logo */}
          <div className="flex items-center gap-3 lg:hidden">
            <Logo />
          </div>

          {/* Desktop Current Section Breadcrumb */}
          <div className="hidden items-center gap-2 text-xs font-medium text-muted lg:flex">
            <span className="font-semibold text-muted">{roleLabel}</span>
            {activeItem ? (
              <>
                <ChevronRight className="h-3.5 w-3.5 text-muted/60" />
                <span className="font-bold text-ink">{activeItem.label}</span>
              </>
            ) : null}
          </div>

          {/* Right Header Controls */}
          <div className="ml-auto flex items-center gap-2.5 sm:gap-3.5">
            <NavLink
              to="/messages"
              className={({ isActive }) =>
                cn(
                  "relative grid h-9 w-9 place-items-center rounded-full border border-line/80 bg-white text-muted shadow-2xs transition-all duration-150 hover:border-brand-200 hover:bg-brand-50/60 hover:text-brand-700",
                  isActive && "border-brand-200 bg-brand-50 text-brand-700",
                )
              }
              aria-label="View messages and alerts"
              title="Messages & Alerts"
            >
              <Bell className="h-4 w-4" />
            </NavLink>

            <div className="h-6 w-px bg-line/80" />

            <div className="flex items-center gap-2.5 rounded-full border border-line/80 bg-surface/40 py-1 pr-3 pl-1">
              <Avatar
                name={user?.fullName}
                src={user?.profileImage}
                className="h-8 w-8 shadow-2xs"
              />
              <div className="hidden sm:block">
                <p className="max-w-[140px] truncate text-xs font-extrabold leading-tight text-ink">
                  {user?.fullName}
                </p>
                <p className="mt-0.5 text-[11px] font-semibold text-brand-700">
                  {roleLabel}
                </p>
              </div>
            </div>

            {/* Mobile Quick Logout Button */}
            <button
              type="button"
              onClick={() => logout.mutate()}
              disabled={logout.isPending}
              aria-label="Logout"
              title="Logout"
              className="grid h-9 w-9 place-items-center rounded-full border border-line/80 bg-white text-rose-600 shadow-2xs transition-colors hover:bg-rose-50 lg:hidden"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Mobile Scrollable Horizontal Navigation */}
        <nav
          aria-label="Mobile dashboard navigation"
          className="scrollbar-thin flex gap-2 overflow-x-auto border-b border-line/80 bg-white/95 px-4 py-2.5 backdrop-blur-md sm:px-6 lg:hidden"
        >
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={ROOT_PATHS.includes(item.to)}
              className={({ isActive }) =>
                cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-all duration-150",
                  isActive
                    ? "bg-brand-600 text-white shadow-xs"
                    : "border border-line/70 bg-surface/60 text-muted hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700",
                )
              }
            >
              <item.icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
              {item.soon ? (
                <span className="rounded-full bg-black/10 px-1.5 py-0.2 text-[10px] opacity-85">
                  Soon
                </span>
              ) : null}
            </NavLink>
          ))}
        </nav>

        {/* Page Content Outlet */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-[1440px]">
            <Outlet />
          </div>
        </main>
      </div>

      <SupportLauncher />
      <Toaster />
    </div>
  );
}
