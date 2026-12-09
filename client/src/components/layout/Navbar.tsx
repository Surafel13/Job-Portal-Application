import {
  ArrowRight,
  Bell,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router";
import { dashboardPath, useLogout } from "../../hooks/useAuth";
import { useAuthStore } from "../../store/authStore";
import { Avatar } from "../ui/Avatar";
import { Button } from "../ui/Button";
import { Logo } from "./Logo";

const links = [
  { to: "/", label: "Home" },
  { to: "/jobs", label: "Jobs" },
  { to: "/jobs#employers", label: "Employers" },
  { to: "/login", label: "For Workers" },
];

export function Navbar() {
  const user = useAuthStore((s) => s.user);
  const logout = useLogout();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (q.trim()) {
      void navigate(`/jobs?keyword=${encodeURIComponent(q.trim())}`);
      setOpen(false);
    }
  };

  const firstName = user?.fullName?.trim().split(/\s+/)[0];

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-white/85 shadow-[0_1px_3px_0_rgba(15,23,42,0.03)] backdrop-blur-xl transition-all">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand Logo & Desktop Nav Links */}
        <div className="flex items-center gap-7 lg:gap-9">
          <Logo />

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 md:flex"
          >
            {links.map((link) => (
              <NavLink
                key={link.label}
                to={link.to}
                end={link.to === "/"}
                className={({ isActive }) => {
                  const active = isActive && !link.to.includes("#");
                  return `rounded-full px-3.5 py-2 text-sm transition-all duration-150 ${
                    active
                      ? "bg-brand-50 font-bold text-brand-700 ring-1 ring-brand-100"
                      : "font-semibold text-muted hover:bg-surface/80 hover:text-ink"
                  }`;
                }}
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Desktop Search Form */}
        <form
          className="hidden max-w-sm flex-1 items-center rounded-full border border-line/90 bg-surface/55 px-3.5 py-2 text-sm shadow-2xs transition-all duration-200 focus-within:border-brand-300 focus-within:bg-white focus-within:ring-4 focus-within:ring-brand-500/10 lg:flex"
          onSubmit={handleSearchSubmit}
        >
          <Search className="h-4 w-4 shrink-0 text-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search jobs, titles, or companies..."
            aria-label="Search jobs, titles, or companies"
            className="ml-2.5 w-full bg-transparent text-sm text-ink outline-none placeholder:text-muted/85"
          />
          {q ? (
            <button
              type="button"
              onClick={() => setQ("")}
              aria-label="Clear search"
              className="ml-1 rounded-full p-0.5 text-muted transition-colors hover:bg-surface hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </form>

        {/* User Actions & Mobile Toggle */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {user ? (
            <div className="flex items-center gap-2 sm:gap-2.5">
              <Link
                to="/messages"
                className="relative grid h-9 w-9 place-items-center rounded-full border border-line/80 bg-white text-muted shadow-2xs transition-all duration-150 hover:border-brand-200 hover:bg-brand-50/60 hover:text-brand-700"
                aria-label="Messages"
                title="Messages"
              >
                <Bell className="h-4 w-4" />
              </Link>

              <Link
                to={dashboardPath(user.role)}
                className="hidden items-center gap-2.5 rounded-full border border-line/80 bg-surface/40 py-1 pr-3.5 pl-1 text-xs font-bold text-ink shadow-2xs transition-all duration-150 hover:border-brand-200 hover:bg-brand-50/50 hover:text-brand-700 sm:inline-flex"
              >
                <Avatar
                  name={user.fullName}
                  src={user.profileImage}
                  className="h-7 w-7 shadow-2xs"
                />
                <span className="max-w-[110px] truncate">
                  {firstName ?? "Dashboard"}
                </span>
              </Link>

              <Button
                variant="ghost"
                size="sm"
                onClick={() => logout.mutate()}
                className="gap-1.5 text-muted hover:text-ink"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2 sm:gap-3">
              <Link
                to="/login"
                className="hidden rounded-full px-4 py-2 text-sm font-bold text-ink transition-colors hover:bg-surface hover:text-brand-700 sm:inline-flex"
              >
                Login
              </Link>
              <Link to="/register">
                <Button
                  size="sm"
                  className="group gap-1.5 rounded-full px-4 shadow-xs transition-all duration-150"
                >
                  <span>Sign Up</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                </Button>
              </Link>
            </div>
          )}

          {/* Mobile Menu Button */}
          <button
            type="button"
            className="grid h-9 w-9 place-items-center rounded-full border border-line/80 bg-white text-muted transition-colors hover:bg-surface hover:text-ink md:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label="Toggle menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {open ? (
        <div className="border-t border-line/80 bg-white/95 px-4 pt-4 pb-5 shadow-lg backdrop-blur-xl md:hidden">
          <div className="mx-auto max-w-7xl space-y-4">
            <form
              className="flex items-center rounded-2xl border border-line bg-surface/60 px-3.5 py-2.5 text-sm transition-all focus-within:border-brand-300 focus-within:bg-white focus-within:ring-2 focus-within:ring-brand-500/20"
              onSubmit={handleSearchSubmit}
            >
              <Search className="h-4 w-4 shrink-0 text-muted" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search jobs, titles, or companies..."
                aria-label="Search jobs"
                className="ml-2.5 w-full bg-transparent text-sm text-ink outline-none placeholder:text-muted"
              />
              {q ? (
                <button
                  type="button"
                  onClick={() => setQ("")}
                  aria-label="Clear search"
                  className="ml-1 rounded-full p-0.5 text-muted hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </form>

            <nav aria-label="Mobile navigation" className="space-y-1">
              {links.map((link) => (
                <NavLink
                  key={link.label}
                  to={link.to}
                  end={link.to === "/"}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) => {
                    const active = isActive && !link.to.includes("#");
                    return `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm transition-colors ${
                      active
                        ? "bg-brand-50 font-bold text-brand-700"
                        : "font-semibold text-ink hover:bg-surface"
                    }`;
                  }}
                >
                  <span>{link.label}</span>
                </NavLink>
              ))}
            </nav>

            {user ? (
              <div className="flex items-center justify-between gap-3 border-t border-line/80 pt-3.5">
                <Link
                  to={dashboardPath(user.role)}
                  onClick={() => setOpen(false)}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-line/80 bg-surface/50 px-3 py-2 text-sm font-bold text-ink transition-colors hover:border-brand-200 hover:bg-brand-50/50"
                >
                  <Avatar
                    name={user.fullName}
                    src={user.profileImage}
                    className="h-8 w-8 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-ink">
                      {user.fullName}
                    </p>
                    <p className="flex items-center gap-1 text-[11px] font-semibold text-brand-700">
                      <LayoutDashboard className="h-3 w-3" />
                      Open Dashboard
                    </p>
                  </div>
                </Link>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setOpen(false);
                    logout.mutate();
                  }}
                  className="shrink-0 gap-1.5 text-muted hover:text-ink"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 border-t border-line/80 pt-3.5">
                <Link
                  to="/login"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-center rounded-xl border border-line bg-white py-2.5 text-sm font-bold text-ink transition-colors hover:bg-surface hover:text-brand-700"
                >
                  Login
                </Link>
                <Link to="/register" onClick={() => setOpen(false)}>
                  <Button size="sm" className="w-full rounded-xl py-2.5">
                    Sign Up
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
