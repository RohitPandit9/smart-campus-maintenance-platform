import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  BookOpen,
  Clock,
  GraduationCap,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  User,
  Users,
} from "lucide-react";
import toast from "react-hot-toast";
import AuthLayout from "./AuthLayout.jsx";
import { FormField } from "../../components/ui/FormField.jsx";
import {
  AuthInput,
  AuthSelect,
  AuthSubmitButton,
  PasswordToggle,
} from "../../components/auth/AuthField.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { ROLES } from "../../constants";
import { IMAGES } from "../../constants/images";

const BENEFITS = [
  { icon: Sparkles, text: "AI-assisted complaint triage" },
  { icon: Clock, text: "Clear status and SLA tracking" },
  { icon: Users, text: "Workflows for students, staff and admins" },
];

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirm: "",
    role: ROLES.STUDENT,
    course: "",
    phone: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  function validate() {
    const next = {};
    if (!form.name.trim()) next.name = "Full name is required.";
    else if (form.name.trim().length < 2 || form.name.trim().length > 80)
      next.name = "Use 2 to 80 characters.";
    if (form.phone.length > 30) next.phone = "Use at most 30 characters.";
    if (form.course.trim().length > 120)
      next.course = "Use at most 120 characters.";
    if (!form.email.trim()) next.email = "Email is required.";
    else if (!/^\S+@\S+\.\S+$/.test(form.email))
      next.email = "Enter a valid email address.";
    if (!form.password) next.password = "Password is required.";
    else if (form.password.length < 8)
      next.password = "Password must be at least 8 characters.";
    else if (form.password.length > 72)
      next.password = "Password must be at most 72 characters.";
    if (form.confirm !== form.password)
      next.confirm = "Passwords do not match.";
    if (form.role === ROLES.STUDENT && !form.course.trim())
      next.course = "Course is required for students.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      const user = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        course: form.course.trim(),
        phone: form.phone,
      });
      toast.success("Account created. Welcome!");
      navigate(user.role === ROLES.STAFF ? "/staff" : "/student", {
        replace: true,
      });
    } catch (err) {
      toast.error(err.message || "Registration failed.");
    } finally {
      setLoading(false);
    }
  }

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <AuthLayout
      tone="dark"
      photo={IMAGES.problem}
      headline={
        <>
          Keep your campus running,
          <br />
          one issue at a time.
        </>
      }
      description="Report campus issues, follow every update, and help your community get things fixed."
      benefits={BENEFITS}
      eyebrow="Get started"
      title="Create your account"
      subtitle="Join CampusCare AI to report and track campus issues."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <FormField
          label="Full name"
          htmlFor="reg-name"
          required
          error={errors.name}
        >
          <AuthInput
            id="reg-name"
            icon={User}
            autoComplete="name"
            placeholder="Your full name"
            value={form.name}
            error={errors.name}
            onChange={set("name")}
          />
        </FormField>

        <FormField
          label="Email address"
          htmlFor="reg-email"
          required
          error={errors.email}
        >
          <AuthInput
            id="reg-email"
            icon={Mail}
            type="email"
            autoComplete="email"
            placeholder="name@example.edu"
            value={form.email}
            error={errors.email}
            onChange={set("email")}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <FormField
            label="Password"
            htmlFor="reg-password"
            required
            error={errors.password}
          >
            <AuthInput
              id="reg-password"
              icon={Lock}
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Create a password"
              value={form.password}
              error={errors.password}
              onChange={set("password")}
              trailing={
                <PasswordToggle
                  shown={showPassword}
                  onToggle={() => setShowPassword((v) => !v)}
                />
              }
            />
          </FormField>
          <FormField
            label="Confirm password"
            htmlFor="reg-confirm"
            required
            error={errors.confirm}
          >
            <AuthInput
              id="reg-confirm"
              icon={Lock}
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Repeat your password"
              value={form.confirm}
              error={errors.confirm}
              onChange={set("confirm")}
              trailing={
                <PasswordToggle
                  shown={showPassword}
                  onToggle={() => setShowPassword((v) => !v)}
                />
              }
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <FormField label="Account type" htmlFor="reg-role" required>
            <AuthSelect
              id="reg-role"
              icon={GraduationCap}
              value={form.role}
              onChange={set("role")}
            >
              <option value={ROLES.STUDENT}>Student</option>
            </AuthSelect>
          </FormField>
          <FormField
            label="Phone (optional)"
            htmlFor="reg-phone"
            error={errors.phone}
          >
            <AuthInput
              id="reg-phone"
              error={errors.phone}
              icon={Phone}
              type="tel"
              autoComplete="tel"
              placeholder="+91 ..."
              value={form.phone}
              onChange={set("phone")}
            />
          </FormField>
        </div>

        {form.role === ROLES.STUDENT && (
          <FormField
            label="Course"
            htmlFor="reg-course"
            required
            error={errors.course}
          >
            <AuthInput
              id="reg-course"
              icon={BookOpen}
              placeholder="e.g. B.Tech CSE — Year 2"
              value={form.course}
              error={errors.course}
              onChange={set("course")}
            />
          </FormField>
        )}

        <AuthSubmitButton loading={loading}>Create account</AuthSubmitButton>

        <p className="text-center text-sm text-ink-soft">
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-semibold text-teal transition-colors hover:text-ink"
          >
            Sign in
          </Link>
        </p>
      </form>

      <p className="mt-6 flex items-start gap-2 text-xs text-ink-soft">
        <ShieldCheck
          className="mt-0.5 h-4 w-4 shrink-0 text-ink-deep"
          aria-hidden="true"
        />
        Your details are used only to manage your campus account.
      </p>
    </AuthLayout>
  );
}
