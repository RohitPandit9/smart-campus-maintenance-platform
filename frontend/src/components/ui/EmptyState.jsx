import Card from "./Card.jsx";

/** Friendly empty state with an icon, message and optional action. */
export default function EmptyState({
  icon: Icon,
  title,
  message,
  action,
  className,
}) {
  return (
    <Card className={className}>
      <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
        {Icon && (
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-mist text-teal">
            <Icon className="h-6 w-6" aria-hidden="true" />
          </div>
        )}
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        {message && (
          <p className="mt-1 max-w-sm text-sm text-ink-soft">{message}</p>
        )}
        {action && <div className="mt-4">{action}</div>}
      </div>
    </Card>
  );
}
