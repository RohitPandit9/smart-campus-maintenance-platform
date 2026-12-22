import { Children, cloneElement, isValidElement, useId } from "react";
import { AlertCircle } from "lucide-react";
import cn from "../../utils/cn";

const INPUT_BASE =
  "w-full rounded-lg border bg-white px-3 py-2 text-sm text-ink placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-teal/25 focus:border-teal disabled:cursor-not-allowed disabled:bg-cream disabled:text-slate-400";

function fieldBorder(error) {
  return error
    ? "border-red-400 focus:border-red-400 focus:ring-red-100"
    : "border-slate-300/80";
}

/** Label + control + error wrapper. Keeps forms consistent and accessible. */
export function FormField({
  label,
  htmlFor,
  required,
  error,
  helper,
  children,
}) {
  const generated = useId();
  const id = htmlFor || generated;
  const messageId = id + (error ? "-error" : "-helper");
  const controls = Children.map(children, (child) => {
    if (!isValidElement(child) || (child.props.id && child.props.id !== id))
      return child;
    if (
      typeof child.type === "string" &&
      !["input", "select", "textarea"].includes(child.type)
    )
      return child;
    return cloneElement(child, {
      id,
      "aria-invalid": error ? true : child.props["aria-invalid"],
      "aria-required": required || child.props["aria-required"],
      "aria-describedby":
        [child.props["aria-describedby"], (helper || error) && messageId]
          .filter(Boolean)
          .join(" ") || undefined,
    });
  });
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
        {required && (
          <span className="ml-0.5 text-red-500" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {controls}
      {helper && !error && (
        <p id={messageId} className="mt-1 text-xs text-ink-soft/70">
          {helper}
        </p>
      )}
      {error && (
        <p
          id={messageId}
          className="mt-1 flex items-center gap-1 text-xs text-red-600"
          role="alert"
        >
          <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}

export function TextInput({ error, className, ...rest }) {
  return (
    <input
      className={cn(INPUT_BASE, fieldBorder(error), className)}
      {...rest}
    />
  );
}

export function TextArea({ error, className, ...rest }) {
  return (
    <textarea
      className={cn(
        INPUT_BASE,
        "min-h-24 resize-y",
        fieldBorder(error),
        className,
      )}
      {...rest}
    />
  );
}

export function Select({ error, className, children, ...rest }) {
  return (
    <select
      className={cn(
        INPUT_BASE,
        "cursor-pointer",
        fieldBorder(error),
        className,
      )}
      {...rest}
    >
      {children}
    </select>
  );
}
