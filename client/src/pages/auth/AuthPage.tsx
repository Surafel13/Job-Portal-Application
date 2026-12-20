import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Code2,
  Eye,
  EyeOff,
  Info,
  Loader2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router";
import { z } from "zod";
import { Logo } from "../../components/layout/Logo";
import { Button } from "../../components/ui/Button";
import { Field, Input, Select } from "../../components/ui/Input";
import { dashboardPath } from "../../hooks/useAuth";
import { authService } from "../../services/auth.service";
import { useAuthStore } from "../../store/authStore";

const loginSchema = z.object({
  email: z.email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

const registerSchema = z
  .object({
    fullName: z.string().min(2, "Full name is required"),
    email: z.email("Enter a valid email"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    role: z.enum(["worker", "employer"]),
    companyName: z.string().optional(),
  })
  .refine((data) => data.role !== "employer" || Boolean(data.companyName?.trim()), {
    message: "Company name is required for employers",
    path: ["companyName"],
  });

type LoginValues = z.infer<typeof loginSchema>;
type RegisterValues = z.infer<typeof registerSchema>;

const HIGHLIGHTS = [
  {
    icon: Sparkles,
    title: "Smart role matching",
    description: "Connect with opportunities aligned to your skills and goals.",
  },
  {
    icon: Briefcase,
    title: "Built for workers & teams",
    description: "Streamlined workflows for job seekers and hiring employers.",
  },
  {
    icon: ShieldCheck,
    title: "Verified & secure",
    description: "Trusted accounts and protected application pipelines.",
  },
];

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const [tab, setTab] = useState<"login" | "register">(mode);
  const [notice, setNotice] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);

  const setSession = useAuthStore((s) => s.setSession);
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const registerForm = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      role: "worker",
      companyName: "",
    },
  });

  const login = useMutation({
    mutationFn: (values: LoginValues) => authService.login(values),
    onSuccess: async (res) => {
      setSession(res.data.user, res.data.accessToken, res.data.refreshToken);
      await navigate(from ?? dashboardPath(res.data.user.role));
    },
  });

  const registerMut = useMutation({
    mutationFn: (values: RegisterValues) =>
      authService.register({
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        role: values.role,
        companyName: values.role === "employer" ? values.companyName : undefined,
      }),
    onSuccess: async (res) => {
      setSession(res.data.user, res.data.accessToken, res.data.refreshToken);
      await navigate(dashboardPath(res.data.user.role));
    },
  });

  const role = useWatch({ control: registerForm.control, name: "role" });

  const handleTabChange = (nextTab: "login" | "register") => {
    setTab(nextTab);
    setNotice("");
  };

  return (
    <div className="grid min-h-screen bg-surface lg:grid-cols-12 lg:bg-white">
      {/* Left Brand Showcase Panel */}
      <aside className="auth-panel relative hidden overflow-hidden p-10 text-white lg:col-span-5 lg:flex lg:flex-col lg:justify-between xl:col-span-6 xl:p-14">
        {/* Subtle decorative ambient layers */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-white/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-black/15 blur-3xl"
        />

        <div className="relative z-10">
          <Logo light />
        </div>

        <div className="relative z-10 my-auto max-w-lg py-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-medium tracking-wide text-white/95 backdrop-blur-md">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {tab === "login" ? "Welcome back to JobVerse" : "Start your next chapter"}
          </div>

          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-white xl:text-5xl xl:leading-[1.12]">
            {tab === "login" ? "Welcome Back!" : "Join JobVerse"}
          </h1>

          <p className="mt-4 text-base leading-relaxed text-white/80 xl:text-lg">
            {tab === "login"
              ? "Continue your journey with JobVerse. Pick up right where you left off with your applications and matches."
              : "Create an account to start matching with the right roles or discovering top talent for your team."}
          </p>

          <div className="mt-10 space-y-3.5">
            {HIGHLIGHTS.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="flex items-start gap-4 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md transition-colors duration-200 hover:bg-white/15"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white shadow-inner">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-white">{title}</h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-white/75">{description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-6 text-xs text-white/70">
          <span>JobVerse Career Platform</span>
          <span>Secure authentication</span>
        </div>
      </aside>

      {/* Right Authentication Form Panel */}
      <main className="flex items-center justify-center p-4 sm:p-8 lg:col-span-7 lg:bg-white lg:p-12 xl:col-span-6">
        <div className="w-full max-w-md rounded-3xl border border-line bg-white p-6 shadow-sm sm:p-8 lg:rounded-none lg:border-0 lg:p-0 lg:shadow-none">
          {/* Mobile Logo */}
          <div className="mb-8 flex justify-center lg:hidden">
            <Logo />
          </div>

          {/* Header */}
          <div className="mb-7 text-center lg:text-left">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {tab === "login" ? "Sign in to your account" : "Create your account"}
            </h2>
            <p className="mt-1.5 text-sm text-muted">
              {tab === "login"
                ? "Enter your credentials below to access your dashboard."
                : "Fill in your details to get started in seconds."}
            </p>
          </div>

          {/* Segmented Tab Switcher */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="mb-7 grid grid-cols-2 rounded-xl bg-surface p-1 ring-1 ring-inset ring-line"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "login"}
              className={`rounded-lg py-2.5 text-sm font-semibold transition-all duration-200 ${
                tab === "login"
                  ? "bg-white text-slate-900 shadow-sm ring-1 ring-black/5"
                  : "text-muted hover:text-slate-800"
              }`}
              onClick={() => handleTabChange("login")}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "register"}
              className={`rounded-lg py-2.5 text-sm font-semibold transition-all duration-200 ${
                tab === "register"
                  ? "bg-white text-slate-900 shadow-sm ring-1 ring-black/5"
                  : "text-muted hover:text-slate-800"
              }`}
              onClick={() => handleTabChange("register")}
            >
              Sign Up
            </button>
          </div>

          {/* Forms */}
          {tab === "login" ? (
            <form
              className="space-y-4"
              onSubmit={loginForm.handleSubmit((values) => login.mutate(values))}
            >
              <Field label="Email address" error={loginForm.formState.errors.email?.message}>
                <Input
                  type="email"
                  autoComplete="email"
                  placeholder="you@email.com"
                  {...loginForm.register("email")}
                />
              </Field>

              <Field label="Password" error={loginForm.formState.errors.password?.message}>
                <div className="relative">
                  <Input
                    type={showLoginPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    className="pr-10"
                    {...loginForm.register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    aria-label={showLoginPassword ? "Hide password" : "Show password"}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted transition-colors hover:text-slate-700"
                  >
                    {showLoginPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </Field>

              <div className="flex items-center justify-between pt-0.5 text-sm">
                <label className="flex cursor-pointer items-center gap-2 text-muted transition-colors hover:text-slate-700">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-line accent-brand-700"
                  />
                  <span>Remember me</span>
                </label>
                <Link
                  to="/forgot-password"
                  className="font-medium text-brand-700 transition-opacity hover:underline hover:opacity-85"
                >
                  Forgot password?
                </Link>
              </div>

              {login.error ? (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                  <span>{(login.error as Error).message}</span>
                </div>
              ) : null}

              <Button
                type="submit"
                className="mt-2 flex w-full items-center justify-center gap-2 py-2.5 transition-all duration-200"
                disabled={login.isPending}
              >
                {login.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Signing in…
                  </>
                ) : (
                  <>
                    Sign In
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </form>
          ) : (
            <form
              className="space-y-4"
              onSubmit={registerForm.handleSubmit((values) => registerMut.mutate(values))}
            >
              <Field label="Full name" error={registerForm.formState.errors.fullName?.message}>
                <Input
                  autoComplete="name"
                  placeholder="Jane Doe"
                  {...registerForm.register("fullName")}
                />
              </Field>

              <Field label="Email address" error={registerForm.formState.errors.email?.message}>
                <Input
                  type="email"
                  autoComplete="email"
                  placeholder="you@email.com"
                  {...registerForm.register("email")}
                />
              </Field>

              <Field label="Password" error={registerForm.formState.errors.password?.message}>
                <div className="relative">
                  <Input
                    type={showRegisterPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    className="pr-10"
                    {...registerForm.register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegisterPassword((prev) => !prev)}
                    aria-label={showRegisterPassword ? "Hide password" : "Show password"}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted transition-colors hover:text-slate-700"
                  >
                    {showRegisterPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </Field>

              <Field label="I am a" error={registerForm.formState.errors.role?.message}>
                <Select {...registerForm.register("role")}>
                  <option value="worker">Worker / Job seeker</option>
                  <option value="employer">Employer</option>
                </Select>
              </Field>

              {role === "employer" ? (
                <Field
                  label="Company name"
                  error={registerForm.formState.errors.companyName?.message}
                >
                  <Input
                    autoComplete="organization"
                    placeholder="Acme Corp"
                    {...registerForm.register("companyName")}
                  />
                </Field>
              ) : null}

              {registerMut.error ? (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                  <span>{(registerMut.error as Error).message}</span>
                </div>
              ) : null}

              <Button
                type="submit"
                className="mt-2 flex w-full items-center justify-center gap-2 py-2.5 transition-all duration-200"
                disabled={registerMut.isPending}
              >
                {registerMut.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Creating account…
                  </>
                ) : (
                  <>
                    Create account
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </form>
          )}

          {/* Divider */}
          <div className="my-7 flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-muted">
            <span className="h-px flex-1 bg-line" />
            <span>Or continue with</span>
            <span className="h-px flex-1 bg-line" />
          </div>

          {/* Social Auth Buttons */}
          <div className="grid grid-cols-2 gap-3">
            <Button
              type="button"
              variant="secondary"
              className="flex items-center justify-center gap-2 py-2.5 transition-all duration-200 hover:-translate-y-0.5"
              onClick={() => setNotice("Social login is not enabled on this API.")}
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.24-.92 2.29-1.97 3v2.49h3.18c1.86-1.71 2.93-4.24 2.93-7.24 0-.42-.04-.83-.11-1.23Z"
                />
                <path
                  fill="currentColor"
                  d="M12.17 22c2.65 0 4.88-.88 6.51-2.39l-3.18-2.49c-.88.59-2 .94-3.33.94-2.56 0-4.73-1.73-5.51-4.05H3.38v2.57A9.83 9.83 0 0 0 12.17 22Z"
                />
                <path
                  fill="currentColor"
                  d="M6.66 14.01a5.9 5.9 0 0 1 0-3.79V7.65H3.38a9.84 9.84 0 0 0 0 8.93l3.28-2.57Z"
                />
                <path
                  fill="currentColor"
                  d="M12.17 6.17c1.44 0 2.74.5 3.76 1.47l2.82-2.82C17.04 3.22 14.82 2.23 12.17 2.23a9.83 9.83 0 0 0-8.79 5.42l3.28 2.57c.78-2.32 2.95-4.05 5.51-4.05Z"
                />
              </svg>
              Google
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="flex items-center justify-center gap-2 py-2.5 transition-all duration-200 hover:-translate-y-0.5"
              onClick={() => setNotice("Social login is not enabled on this API.")}
            >
              <Code2 className="h-4 w-4" />
              GitHub
            </Button>
          </div>

          {notice ? (
            <div
              role="status"
              className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-xs text-muted"
            >
              <Info className="h-3.5 w-3.5 shrink-0" />
              <span>{notice}</span>
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
