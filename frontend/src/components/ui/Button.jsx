import cn from "../../utils/cn";

const VARIANTS = {
  primary:
    "bg-ink-deep text-white hover:bg-ink active:bg-ink shadow-sm disabled:bg-ink/30",
  secondary:
    "bg-white text-ink border border-slate-300 hover:border-ink/40 hover:bg-cream active:bg-cream-dark disabled:text-slate-400 disabled:border-slate-200",
  ghost:
    "text-ink-soft hover:bg-cream-dark hover:text-ink active:bg-line/60 disabled:text-slate-300",
  danger:
    "bg-red-600 text-white hover:bg-red-700 active:bg-red-800 shadow-sm disabled:bg-red-300",
  success:
    "bg-emerald-600 text-white hover:bg-emerald-700 active:bg-emerald-800 shadow-sm disabled:bg-emerald-300",
};

const SIZES = {
  sm: "h-8 px-3 text-xs gap-1.5 rounded-lg",
  md: "h-10 px-4 text-sm gap-2 rounded-lg",
  lg: "h-11 px-5 text-sm gap-2 rounded-lg",
};

/** Reusable button with variants, sizes and a loading spinner. */
export default function Button({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  className,
  type = "button",
  ...rest
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center font-medium transition-colors duration-150 cursor-pointer select-none",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal",
        VARIANTS[variant],
        SIZES[size],
        (disabled || loading) && "cursor-not-allowed",
        className,
      )}
      {...rest}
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
      {children}
    </button>
  );
}
