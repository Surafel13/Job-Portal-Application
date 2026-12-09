import { ArrowUpRight, Sparkles } from "lucide-react";
import { Link } from "react-router";
import { Logo } from "./Logo";

const FOOTER_NAV_LINKS = [
  { label: "Find Jobs", to: "/jobs" },
  { label: "For Employers", to: "/employer" },
  { label: "Pricing & Plans", to: "/pricing" },
];

const FOOTER_LEGAL_LINKS = [
  { label: "Privacy Policy", to: "/privacy" },
  { label: "Terms of Service", to: "/terms" },
  { label: "Support & Help", to: "/support" },
];

export function Footer() {
  return (
    <footer className="mt-16 border-t border-line/80 bg-gradient-to-b from-white to-surface/35">
      <div className="mx-auto max-w-7xl px-4 pt-12 pb-8 sm:px-6 lg:px-8 lg:pt-14 lg:pb-10">
        <div className="grid gap-10 md:grid-cols-12 md:gap-8">
          {/* Brand & Mission Column */}
          <div className="space-y-4 md:col-span-5 lg:col-span-6">
            <Logo />
            <p className="max-w-sm text-sm leading-relaxed text-muted">
              AI-powered career matching platform connecting talented
              professionals with top companies worldwide.
            </p>
            <div className="pt-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 ring-1 ring-brand-100">
                <Sparkles className="h-3.5 w-3.5" />
                AI-Powered Career Matching
              </span>
            </div>
          </div>

          {/* Quick Navigation Links */}
          <div className="grid grid-cols-2 gap-8 sm:max-w-md md:col-span-7 md:ml-auto md:w-full lg:col-span-6">
            <div className="space-y-3.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-ink">
                Platform
              </h3>
              <ul className="space-y-2.5">
                {FOOTER_NAV_LINKS.map((link) => (
                  <li key={link.label}>
                    <Link
                      to={link.to}
                      className="group inline-flex items-center gap-1 text-sm font-medium text-muted transition-colors duration-200 hover:text-brand-700"
                    >
                      <span>{link.label}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 -translate-x-1 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-ink">
                Resources
              </h3>
              <ul className="space-y-2.5">
                {FOOTER_LEGAL_LINKS.map((link) => (
                  <li key={link.label}>
                    <Link
                      to={link.to}
                      className="group inline-flex items-center gap-1 text-sm font-medium text-muted transition-colors duration-200 hover:text-brand-700"
                    >
                      <span>{link.label}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 -translate-x-1 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Bar & Copyright */}
        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-line/70 pt-6 text-xs text-muted sm:flex-row">
          <p>© {new Date().getFullYear()} JobVerse. All rights reserved.</p>
          <p className="inline-flex items-center gap-2 text-xs font-medium text-muted">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-brand-600"
            />
            Designed for seamless hiring and career growth.
          </p>
        </div>
      </div>
    </footer>
  );
}
