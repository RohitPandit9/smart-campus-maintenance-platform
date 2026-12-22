import cn from "../../utils/cn";

/** Responsive table wrapper with horizontal scroll on small screens. */
export function TableWrapper({ children, className }) {
  return (
    <div className={cn("w-full max-w-full overflow-x-auto", className)}>
      <table className="w-full min-w-[640px] border-collapse text-left text-sm">
        {children}
      </table>
    </div>
  );
}

export function THead({ columns }) {
  return (
    <thead>
      <tr className="border-b border-line bg-cream/60">
        {columns.map((col) => (
          <th
            key={col.key}
            scope="col"
            className={cn(
              "whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide text-ink-soft",
              col.align === "right" && "text-right",
              col.className,
            )}
          >
            {col.label}
          </th>
        ))}
      </tr>
    </thead>
  );
}

export function TRow({ children, onClick, className }) {
  return (
    <tr
      onClick={onClick}
      onKeyDown={(event) => {
        if (
          onClick &&
          event.target === event.currentTarget &&
          (event.key === "Enter" || event.key === " ")
        ) {
          event.preventDefault();
          onClick(event);
        }
      }}
      tabIndex={onClick ? 0 : undefined}
      className={cn(
        "border-b border-line/50 transition-colors last:border-b-0",
        onClick &&
          "cursor-pointer hover:bg-cream/70 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal",
        className,
      )}
    >
      {children}
    </tr>
  );
}

export function TCell({ children, className, align }) {
  return (
    <td
      className={cn(
        "px-4 py-3 text-ink-soft",
        align === "right" && "text-right",
        className,
      )}
    >
      {children}
    </td>
  );
}
