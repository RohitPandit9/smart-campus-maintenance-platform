import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Clock,
  Cpu,
  GraduationCap,
  Lock,
  Mail,
  ShieldCheck,
  Users,
  Wrench,
} from "lucide-react";
import toast from "react-hot-toast";
import AuthLayout from "./AuthLayout.jsx";
import { FormField } from "../../components/ui/FormField.jsx";
import {
  AuthInput,
  AuthSubmitButton,
  PasswordToggle,
} from "../../components/auth/AuthField.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { ROLES } from "../../constants";
import { IMAGES } from "../../constants/images";
import { USE_MOCK_API } from "../../config";

const DEMO_ACCOUNTS = [
  {
    label: "Student",
    icon: GraduationCap,
    email: "student@campus.edu",
    password: "student123",
    role: ROLES.STUDENT,
  },
  {
    label: "Staff",
    icon: Wrench,
    email: "staff@campus.edu",
    password: "staff123",
    role: ROLES.STAFF,
  },
  {
    label: "Admin",
    icon: ShieldCheck,
    email: "admin@campus.edu",
    password: "admin123",
    role: ROLES.ADMIN,
  },
];

const BENEFITS = [
  { icon: Cpu, text: "AI-assisted issue triage" },
  { icon: Clock, text: "Clear progress and SLA tracking" },
  { icon: Users, text: "Workflows for students, staff and admins" },
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  function validate() {
    const next = {};
    if (!form.email.trim()) next.email = "Email is required.";
    else if (!/^\S+@\S+\.\S+$/.test(form.email))
      next.email = "Enter a valid email address.";
    if (!form.password) next.password = "Password is required.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit(email, password) {
    setLoading(true);
    try {
      const user = await login(email, password);
      toast.success(`Welcome back, ${user.name.split(" ")[0]}!`);
      const home = {
        [ROLES.STUDENT]: "/student",
        [ROLES.STAFF]: "/staff",
        [ROLES.ADMIN]: "/admin",
      }[user.role];
      navigate(home || "/", { replace: true });
    } catch (err) {
      toast.error(err.message || "Login failed.");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;
    submit(form.email, form.password);
  }

  function quickLogin(account) {
    setForm({ email: account.email, password: account.password });
    setErrors({});
    submit(account.email, account.password);
  }

  return (
    <AuthLayout
      tone="light"
      photo={IMAGES.hero}
      headline={
        <>
          A better campus
          <br />
          starts here.
        </>
      }
      description="Report maintenance issues, follow progress, and help your campus run smoothly."
      benefits={BENEFITS}
      title="Welcome back"
      subtitle="Sign in to your CampusCare account."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <FormField
          label="Email address"
          htmlFor="login-email"
          error={errors.email}
        >
          <AuthInput
            id="login-email"
            icon={Mail}
            type="email"
            required
            autoComplete="email"
            placeholder="name@example.edu"
            value={form.email}
            error={errors.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </FormField>

        <FormField
          label="Password"
          htmlFor="login-password"
          error={errors.password}
        >
          <AuthInput
            id="login-password"
            icon={Lock}
            type={showPassword ? "text" : "password"}
            required
            autoComplete="current-password"
            placeholder="Enter your password"
            value={form.password}
            error={errors.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            trailing={
              <PasswordToggle
                shown={showPassword}
                onToggle={() => setShowPassword((v) => !v)}
              />
            }
          />
        </FormField>

        <AuthSubmitButton loading={loading}>Sign in</AuthSubmitButton>

        <p className="text-center text-sm text-ink-soft">
          New here?{" "}
          <Link
            to="/register"
            className="font-semibold text-teal transition-colors hover:text-ink"
          >
            Create an account
          </Link>
        </p>
      </form>

      {/* Demo credentials — mock mode only. In real API mode these seeded
          accounts do not exist on the backend, so they must not be shown. */}
      {USE_MOCK_API && (
        <div className="mt-8 rounded-xl border border-line p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-soft">
              Try the demo
            </p>
            <span className="h-px w-16 bg-line" aria-hidden="true" />
          </div>
          <p className="mt-2 text-xs text-ink-soft">
            Quick access with demo accounts:
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2.5">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.role}
                type="button"
                onClick={() => quickLogin(acc)}
                disabled={loading}
                className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-line bg-white px-2 py-3.5 text-xs font-medium text-ink transition-colors hover:border-teal/60 hover:bg-teal-soft/50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <acc.icon
                  className="h-5 w-5 text-ink-deep"
                  aria-hidden="true"
                />
                {acc.label}
              </button>
            ))}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
            Demo authentication only · Real security will be added by Spring
            Security and JWT.
          </p>
        </div>
      )}
    </AuthLayout>
  );
}
