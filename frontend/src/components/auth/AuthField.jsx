import { ArrowRight, ChevronDown, Eye, EyeOff } from "lucide-react";
import cn from "../../utils/cn";

const INPUT_BASE =
  "w-full rounded-lg border bg-white/80 py-3 text-sm text-ink placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-teal/25 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400";

function fieldBorder(error) {
  return error
    ? "border-red-400 focus:border-red-400"
    : "border-slate-300/80 focus:border-teal";
}

/** Input with an optional leading icon and trailing control (password toggle). */
export function AuthInput({ icon: Icon, trailing, error, className, ...rest }) {
  return (
    <div className="relative">
      {Icon && (
        <Icon
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft"
          aria-hidden="true"
        />
      )}
      <input
        className={cn(
          INPUT_BASE,
          fieldBorder(error),
          Icon && "pl-9",
          trailing && "pr-10",
          className,
        )}
        {...rest}
      />
      {trailing && (
        <div className="absolute right-2 top-1/2 -translate-y-1/2">
          {trailing}
        </div>
      )}
    </div>
  );
}

/** Select styled to match AuthInput, with leading icon and chevron. */
export function AuthSelect({
  icon: Icon,
  error,
  className,
  children,
  ...rest
}) {
  return (
    <div className="relative">
      {Icon && (
        <Icon
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft"
          aria-hidden="true"
        />
      )}
      <select
        className={cn(
          INPUT_BASE,
          "cursor-pointer appearance-none pr-9",
          fieldBorder(error),
          Icon && "pl-9",
          className,
        )}
        {...rest}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft"
        aria-hidden="true"
      />
    </div>
  );
}

/** Eye toggle used by the password fields. */
export function PasswordToggle({ shown, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={shown ? "Hide password" : "Show password"}
      className="cursor-pointer rounded-md p-1.5 text-slate-400 transition-colors hover:text-ink"
    >
      {shown ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
    </button>
  );
}

/** Full-width dark teal submit CTA with loading spinner and forward arrow. */
export function AuthSubmitButton({ loading = false, children }) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-ink-deep px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal disabled:cursor-not-allowed disabled:opacity-60"
    >
      {loading && (
        <svg
          className="h-4 w-4 animate-spin"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-90"
            fill="currentColor"
            d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z"
          />
        </svg>
      )}
      <span>{children}</span>
      {!loading && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
    </button>
  );
}
