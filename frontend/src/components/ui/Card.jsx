import cn from "../../utils/cn";

/** White rounded surface card used across all dashboards. */
export default function Card({ children, className, ...rest }) {
  return (
    <div
      className={cn(
        "rounded-xl border border-line bg-white shadow-sm",
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, className }) {
  return (
    <div
      className={cn(
        "flex items-start justify-between gap-3 border-b border-line/60 px-5 py-4",
        className,
      )}
    >
      <div>
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-ink-soft">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function CardBody({ children, className }) {
  return <div className={cn("px-5 py-4", className)}>{children}</div>;
}
