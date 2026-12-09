import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowUpRight,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Code2,
  Compass,
  HeartPulse,
  Layers,
  LineChart,
  Palette,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Zap,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { JobCard } from "../components/jobs/JobCard";
import { Button } from "../components/ui/Button";
import { Spinner } from "../components/ui/States";
import { queryKeys } from "../lib/queryKeys";
import { catalogService, jobsService } from "../services/jobs.service";

const chips = [
  {
    label: "Software",
    icon: Code2,
    badge: "bg-violet-50 text-violet-700 border-violet-200/80",
    activeHover: "hover:border-violet-600 hover:bg-violet-600 hover:text-white",
  },
  {
    label: "Design",
    icon: Palette,
    badge: "bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200/80",
    activeHover:
      "hover:border-fuchsia-600 hover:bg-fuchsia-600 hover:text-white",
  },
  {
    label: "Marketing",
    icon: Sparkles,
    badge: "bg-amber-50 text-amber-700 border-amber-200/80",
    activeHover: "hover:border-amber-500 hover:bg-amber-500 hover:text-white",
  },
  {
    label: "Finance",
    icon: LineChart,
    badge: "bg-sky-50 text-sky-700 border-sky-200/80",
    activeHover: "hover:border-sky-600 hover:bg-sky-600 hover:text-white",
  },
  {
    label: "Healthcare",
    icon: HeartPulse,
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    activeHover:
      "hover:border-emerald-600 hover:bg-emerald-600 hover:text-white",
  },
];

const companies = ["Google", "Microsoft", "Meta", "Amazon", "Netflix"];

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const staggerContainer = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.09,
    },
  },
};

const fadeUpItem = {
  hidden: { opacity: 0, y: 22 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.55,
      ease: EASE_OUT,
    },
  },
};

export function LandingPage() {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();

  const [keyword, setKeyword] = useState("");
  const [categoryId, setCategoryId] = useState("");

  const categories = useQuery({
    queryKey: queryKeys.categories,
    queryFn: () => catalogService.categories().then((r) => r.data ?? []),
  });

  const jobs = useQuery({
    queryKey: queryKeys.jobs({ page: 1, limit: 4 }),
    queryFn: () => jobsService.search({ page: 1, limit: 4 }),
  });

  const sectionReveal = shouldReduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 26 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.12 },
        transition: { duration: 0.6, ease: EASE_OUT },
      };

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const params = new URLSearchParams();

    if (keyword.trim()) {
      params.set("keyword", keyword.trim());
    }

    if (categoryId) {
      params.set("categoryId", categoryId);
    }

    void navigate(`/jobs${params.size ? `?${params.toString()}` : ""}`);
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-[#f8f8fc] text-ink">
      {/* ─── HERO & INTEGRATED SEARCH DOCK ─── */}
      <section className="relative isolate border-b border-slate-200/70 bg-white">
        {/* Architectural grid + ambient violet glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_right,#6d28d908_1px,transparent_1px),linear-gradient(to_bottom,#6d28d908_1px,transparent_1px)] bg-[size:32px_32px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[560px] bg-[radial-gradient(ellipse_75%_55%_at_50%_-10%,rgba(124,58,237,0.14),transparent)]"
        />

        <div className="mx-auto max-w-7xl px-4 pt-12 pb-16 sm:px-6 lg:px-8 lg:pt-20 lg:pb-24">
          {/* Top Split Grid */}
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
            {/* Left Editorial Column (7 cols) */}
            <motion.div
              variants={staggerContainer}
              initial="hidden"
              animate="visible"
              className="lg:col-span-7"
            >
              <motion.div variants={fadeUpItem}>
                <span className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50/90 px-3.5 py-1.5 text-xs font-bold tracking-wide text-violet-700 shadow-2xs">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-violet-500 opacity-50" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-violet-600" />
                  </span>
                  AI-Powered Career Discovery
                </span>
              </motion.div>

              <motion.h1
                variants={fadeUpItem}
                className="mt-6 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl lg:text-6xl lg:leading-[1.06]"
              >
                Your next career move starts{" "}
                <span className="relative inline-block bg-gradient-to-r from-violet-700 via-violet-600 to-indigo-600 bg-clip-text text-transparent">
                  here.
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 220 12"
                    fill="none"
                    className="absolute -bottom-2 left-0 w-full text-violet-500/45"
                  >
                    <path
                      d="M2 9.5C58 3.2 156 2.8 218 9.5"
                      stroke="currentColor"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </motion.h1>

              <motion.p
                variants={fadeUpItem}
                className="mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8"
              >
                Discover opportunities that match your skills and ambitions. Let
                AI help you find the right job, connect with employers, and
                build a career you love.
              </motion.p>

              {/* Primary & Secondary Action Bar */}
              <motion.div
                variants={fadeUpItem}
                className="mt-8 flex flex-wrap items-center gap-3.5"
              >
                <Link to="/jobs">
                  <Button
                    size="lg"
                    className="group h-12 rounded-xl bg-violet-600 px-7 text-sm font-bold text-white shadow-lg shadow-violet-600/25 transition-all duration-200 hover:-translate-y-0.5 hover:bg-violet-700 hover:shadow-xl hover:shadow-violet-600/30"
                  >
                    Explore Jobs
                    <ArrowRight className="ml-2 h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </Button>
                </Link>

                <Link to="/register">
                  <Button
                    size="lg"
                    variant="secondary"
                    className="group h-12 rounded-xl border border-slate-200 bg-white px-7 text-sm font-bold text-slate-800 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50/60 hover:text-violet-700"
                  >
                    Get Started
                    <ArrowUpRight className="ml-1.5 h-4 w-4 text-slate-400 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-violet-600" />
                  </Button>
                </Link>
              </motion.div>

              {/* Trust Indicators & Metrics Strip */}
              <motion.div
                variants={fadeUpItem}
                className="mt-10 grid max-w-xl grid-cols-3 divide-x divide-slate-200/80 rounded-2xl border border-slate-200/80 bg-slate-50/70 py-4 backdrop-blur-xs"
              >
                <MetricPill value="AI" label="Smart matching" icon={Sparkles} />
                <MetricPill value="24/7" label="Job discovery" icon={Compass} />
                <MetricPill
                  value="1 Place"
                  label="Career growth"
                  icon={Layers}
                />
              </motion.div>
            </motion.div>

            {/* Right Showcase Card Deck (5 cols) */}
            <motion.div
              initial={
                shouldReduceMotion ? false : { opacity: 0, y: 24, scale: 0.97 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.7, ease: EASE_OUT }}
              className="lg:col-span-5"
            >
              <div className="relative mx-auto max-w-md lg:max-w-none">
                {/* Decorative Offset Frame */}
                <div
                  aria-hidden="true"
                  className="absolute -inset-3 rounded-[2rem] bg-gradient-to-tr from-violet-600/15 via-indigo-500/10 to-fuchsia-500/15 blur-xl"
                />

                {/* Main Showcase Frame */}
                <div className="relative overflow-hidden rounded-[1.75rem] border border-slate-200/90 bg-white p-3 shadow-2xl shadow-violet-950/10">
                  <div className="relative overflow-hidden rounded-2xl">
                    <img
                      src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=1000&q=85"
                      alt="Professional exploring career opportunities"
                      fetchPriority="high"
                      className="h-[340px] w-full object-cover object-center sm:h-[400px]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />

                    {/* Top Glass Status Pill */}
                    <div className="absolute top-3.5 right-3.5 left-3.5 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-slate-950/55 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md">
                        <Zap className="h-3.5 w-3.5 text-violet-300" />
                        AI Career Assistant
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/90 px-2.5 py-1 text-[11px] font-bold text-white shadow-xs">
                        <CheckCircle2 className="h-3 w-3" /> Verified
                      </span>
                    </div>

                    {/* Bottom Integrated Telemetry Overlay */}
                    <div className="absolute inset-x-3.5 bottom-3.5 rounded-2xl border border-white/15 bg-white/12 p-4 text-white backdrop-blur-xl">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-violet-200">
                            Your future is waiting
                          </p>
                          <p className="mt-0.5 text-base font-bold sm:text-lg">
                            Find work that matters.
                          </p>
                        </div>
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white shadow-md">
                          <TrendingUp className="h-5 w-5" />
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/15 pt-3 text-[11px] text-white/90">
                        <span className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-0.5 font-medium">
                          <CheckCircle2 className="h-3 w-3 text-emerald-300" />
                          Personalized recommendations
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-0.5 font-medium">
                          <ShieldCheck className="h-3 w-3 text-violet-200" />
                          Secure applications
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>

          {/* ─── INTEGRATED COMMAND SEARCH BAR ─── */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.25, ease: EASE_OUT }}
            className="mt-14 lg:mt-16"
          >
            <div className="rounded-3xl border border-slate-200/90 bg-white p-4 shadow-xl shadow-violet-950/5 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
                    <Search className="h-3.5 w-3.5" />
                  </span>
                  <h2 className="text-sm font-bold text-slate-900 sm:text-base">
                    Find your next opportunity
                  </h2>
                </div>
                <p className="text-xs text-slate-500">
                  Search roles by title, skill, company, or category
                </p>
              </div>

              <form
                onSubmit={handleSearch}
                className="grid gap-3 rounded-2xl bg-slate-50 p-2 ring-1 ring-slate-200/80 md:grid-cols-[1fr_230px_auto]"
              >
                <label className="flex min-w-0 items-center gap-3 rounded-xl bg-white px-4 shadow-2xs ring-1 ring-slate-200/60 transition-all focus-within:ring-2 focus-within:ring-violet-500">
                  <Search className="h-4 w-4 shrink-0 text-violet-600" />
                  <input
                    value={keyword}
                    onChange={(event) => setKeyword(event.target.value)}
                    placeholder="Job title, skills, or company"
                    aria-label="Search by job title, skills, or company"
                    className="h-12 w-full min-w-0 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
                  />
                </label>

                <select
                  value={categoryId}
                  onChange={(event) => setCategoryId(event.target.value)}
                  aria-label="Select job category"
                  className="h-12 rounded-xl bg-white px-4 text-sm font-medium text-slate-700 shadow-2xs ring-1 ring-slate-200/60 outline-none transition-all focus:ring-2 focus:ring-violet-500"
                >
                  <option value="">All Categories</option>
                  {(categories.data ?? []).map((category) => (
                    <option key={category._id} value={category._id}>
                      {category.name}
                    </option>
                  ))}
                </select>

                <Button
                  type="submit"
                  className="h-12 rounded-xl bg-violet-600 px-7 text-sm font-bold text-white shadow-md shadow-violet-600/20 transition-all duration-200 hover:bg-violet-700"
                >
                  Search Jobs
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </form>

              {/* Quick Category Pills */}
              <div className="mt-4 flex flex-wrap items-center gap-2 pt-1">
                <span className="mr-1 text-xs font-semibold text-slate-400">
                  Popular:
                </span>
                {chips.map((chip) => {
                  const Icon = chip.icon;
                  return (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() =>
                        void navigate(
                          `/jobs?${new URLSearchParams({
                            keyword: chip.label,
                          }).toString()}`,
                        )
                      }
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 hover:-translate-y-0.5 ${chip.badge} ${chip.activeHover}`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ─── TRUSTED INDUSTRY STRIP ─── */}
      <section className="border-b border-slate-200/70 bg-white/70 py-7">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-5 px-4 sm:px-6 md:flex-row lg:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
            Discover opportunities across the industry
          </p>

          <div className="flex flex-wrap items-center justify-center gap-x-9 gap-y-3 sm:gap-x-12">
            {companies.map((company) => (
              <span
                key={company}
                className="text-sm font-extrabold tracking-tight text-slate-400 transition-colors duration-200 hover:text-violet-700 sm:text-base"
              >
                {company}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ─── LATEST OPPORTUNITIES ─── */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <motion.div
          {...sectionReveal}
          className="mb-10 flex flex-col justify-between gap-4 border-b border-slate-200/80 pb-6 sm:flex-row sm:items-end"
        >
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200/70">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
              Fresh opportunities
            </div>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
              Latest opportunities
            </h2>
            <p className="mt-1.5 max-w-xl text-sm leading-6 text-slate-500 sm:text-base">
              Discover published roles from employers looking for their next
              great team members.
            </p>
          </div>

          <Link
            to="/jobs"
            className="group inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 shadow-2xs transition-all hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 sm:self-auto"
          >
            Explore all jobs
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        </motion.div>

        {jobs.isLoading ? (
          <div className="flex min-h-56 items-center justify-center rounded-3xl border border-slate-200/80 bg-white">
            <Spinner />
          </div>
        ) : null}

        {jobs.isError ? (
          <div className="rounded-3xl border border-rose-200/70 bg-white p-10 text-center shadow-2xs">
            <p className="text-base font-bold text-slate-900">
              We couldn&apos;t load the latest jobs.
            </p>
            <p className="mt-1.5 text-sm text-slate-500">
              Please try again in a moment or explore all job listings.
            </p>
            <Link
              to="/jobs"
              className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-violet-50 px-4 py-2 text-sm font-bold text-violet-700 transition-colors hover:bg-violet-100"
            >
              Browse jobs
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : null}

        {!jobs.isLoading && !jobs.isError ? (
          <>
            <motion.div
              variants={staggerContainer}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.08 }}
              className="grid gap-5 md:grid-cols-2"
            >
              {(jobs.data?.jobs ?? []).map((job) => (
                <motion.div
                  key={job._id}
                  variants={fadeUpItem}
                  whileHover={shouldReduceMotion ? undefined : { y: -4 }}
                  transition={{ duration: 0.2 }}
                  className="min-w-0"
                >
                  <JobCard job={job} />
                </motion.div>
              ))}
            </motion.div>

            {(jobs.data?.jobs.length ?? 0) === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
                  <Briefcase className="h-7 w-7" />
                </div>

                <h3 className="mt-5 text-lg font-bold text-slate-900">
                  Your next opportunity is coming
                </h3>

                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                  There are no published jobs available right now. Check back
                  soon to discover new opportunities.
                </p>

                <Link to="/jobs" className="mt-6 inline-block">
                  <Button variant="secondary">
                    Explore Jobs
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </Link>
              </div>
            ) : null}
          </>
        ) : null}
      </section>

      {/* ─── BENTO PLATFORM HIGHLIGHTS ─── */}
      <section className="border-t border-slate-200/70 bg-white py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div {...sectionReveal} className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1 text-xs font-bold text-violet-700 ring-1 ring-violet-200/70">
              <Sparkles className="h-3.5 w-3.5" />
              Built for modern careers
            </span>
            <h2 className="mt-3.5 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
              Everything you need to land your next role
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-500 sm:text-base">
              Purpose-built tools that connect your profile directly to high-fit
              opportunities.
            </p>
          </motion.div>

          {/* 12-Column Asymmetric Bento Grid */}
          <motion.div
            variants={staggerContainer}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.1 }}
            className="mt-10 grid gap-5 lg:grid-cols-12"
          >
            {/* Primary Wide Bento Card (7 cols) */}
            <motion.div
              variants={fadeUpItem}
              className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-br from-violet-50/80 via-white to-indigo-50/70 p-7 shadow-2xs transition-all duration-300 hover:border-violet-200 hover:shadow-lg hover:shadow-violet-900/5 sm:p-9 lg:col-span-7"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-600 text-white shadow-md shadow-violet-600/20">
                    <Sparkles className="h-6 w-6" />
                  </div>
                  <span className="rounded-full border border-violet-200 bg-white px-3 py-1 text-xs font-extrabold tracking-wider text-violet-700">
                    01 · AI ENGINE
                  </span>
                </div>

                <h3 className="mt-6 text-xl font-extrabold tracking-tight text-slate-950 sm:text-2xl">
                  AI-powered discovery
                </h3>

                <p className="mt-3 max-w-lg text-sm leading-7 text-slate-600 sm:text-base">
                  Find relevant opportunities with semantic search and
                  personalized recommendations tailored to your experience and
                  ambitions.
                </p>
              </div>

              {/* Mini Visual UI Preview inside Bento */}
              <div className="mt-8 grid gap-2.5 rounded-2xl border border-violet-100 bg-white/90 p-4 shadow-2xs sm:grid-cols-2">
                <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span className="text-xs font-semibold text-slate-800">
                    Semantic skill alignment
                  </span>
                </div>
                <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                  <Zap className="h-4 w-4 shrink-0 text-violet-600" />
                  <span className="text-xs font-semibold text-slate-800">
                    Real-time role recommendations
                  </span>
                </div>
              </div>
            </motion.div>

            {/* Right Stacked Bento Column (5 cols) */}
            <div className="flex flex-col gap-5 lg:col-span-5">
              <motion.div
                variants={fadeUpItem}
                className="group flex-1 rounded-3xl border border-slate-200/80 bg-white p-7 shadow-2xs transition-all duration-300 hover:border-violet-200 hover:shadow-lg hover:shadow-violet-900/5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-50 text-violet-700 transition-colors group-hover:bg-violet-600 group-hover:text-white">
                    <Briefcase className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-extrabold tracking-widest text-slate-300">
                    02
                  </span>
                </div>

                <h3 className="mt-5 text-lg font-bold tracking-tight text-slate-950">
                  Smart job matching
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Discover opportunities aligned with your worker profile,
                  skills, and career preferences.
                </p>
              </motion.div>

              <motion.div
                variants={fadeUpItem}
                className="group flex-1 rounded-3xl border border-slate-200/80 bg-white p-7 shadow-2xs transition-all duration-300 hover:border-violet-200 hover:shadow-lg hover:shadow-violet-900/5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-50 text-violet-700 transition-colors group-hover:bg-violet-600 group-hover:text-white">
                    <HeartPulse className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-extrabold tracking-widest text-slate-300">
                    03
                  </span>
                </div>

                <h3 className="mt-5 text-lg font-bold tracking-tight text-slate-950">
                  Your career, organized
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Manage saved jobs, applications, interviews, and career
                  progress from one dashboard.
                </p>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ─── FINAL CTA BANNER ─── */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <motion.div
          {...sectionReveal}
          className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-violet-700 via-violet-800 to-indigo-900 p-8 text-white shadow-2xl shadow-violet-950/20 sm:p-12 lg:p-16"
        >
          {/* Geometric background accents */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-white/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 -left-20 h-80 w-80 rounded-full bg-indigo-400/20 blur-3xl"
          />

          <div className="relative grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-bold tracking-wide text-violet-100 backdrop-blur-md">
                <Sparkles className="h-3.5 w-3.5" />
                Ready when you are
              </span>

              <h2 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12]">
                Your next chapter starts today.
              </h2>

              <p className="mt-4 max-w-xl text-sm leading-7 text-violet-100/90 sm:text-base">
                Create your profile, discover opportunities that match your
                ambitions, and take the next step in your career with JobVerse.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link to="/jobs">
                  <Button
                    size="lg"
                    className="h-12 rounded-xl bg-white px-7 text-sm font-bold text-violet-700 shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:bg-violet-50"
                  >
                    Find Your Next Job
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </Link>

                <Link to="/register">
                  <Button
                    size="lg"
                    variant="secondary"
                    className="h-12 rounded-xl border border-white/25 bg-white/10 px-7 text-sm font-bold text-white backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/20"
                  >
                    Join JobVerse
                  </Button>
                </Link>
              </div>
            </div>

            {/* Right Quick-Start Checklist Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur-xl">
                <p className="text-xs font-bold uppercase tracking-wider text-violet-200">
                  How JobVerse works
                </p>
                <ul className="mt-4 space-y-3.5 text-sm">
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                    <span className="text-white/95">
                      Build your worker or employer profile in minutes
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                    <span className="text-white/95">
                      Get AI-powered matches tailored to your skills
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                    <span className="text-white/95">
                      Message directly and track every application in one place
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </motion.div>
      </section>
    </div>
  );
}

function MetricPill({
  value,
  label,
  icon: Icon,
}: {
  value: string;
  label: string;
  icon: typeof Sparkles;
}) {
  return (
    <div className="px-4 text-center sm:px-5 sm:text-left">
      <div className="flex items-center justify-center gap-1.5 sm:justify-start">
        <Icon className="h-4 w-4 text-violet-600" />
        <p className="text-lg font-extrabold tracking-tight text-slate-950 sm:text-xl">
          {value}
        </p>
      </div>
      <p className="mt-0.5 text-xs font-medium text-slate-500">{label}</p>
    </div>
  );
}
