import { ChevronLeft, ChevronRight } from "lucide-react";
import Button from "./Button";
import { Select } from "./FormField";
export default function DirectoryPagination({
  noun,
  current,
  total,
  pages,
  size,
  setSize,
  setPage,
}) {
  const firstPage = Math.max(1, Math.min(current - 1, pages - 2));
  return (
    <footer className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3 border-t border-line px-4 py-3 text-xs text-ink-soft">
      <span
        aria-live="polite"
        className="whitespace-nowrap tabular-nums sm:mr-auto"
      >
        Showing {(current - 1) * size + 1}–{Math.min(current * size, total)} of{" "}
        {total} {total === 1 ? noun : noun + "s"}
      </span>
      <label className="flex items-center gap-2 whitespace-nowrap">
        Rows per page
        <span className="w-16">
          <Select
            className="h-8 py-0! px-2!"
            aria-label="Rows per page"
            value={size}
            onChange={(e) => {
              setSize(Number(e.target.value));
              setPage(1);
            }}
          >
            {[10, 25, 50].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </Select>
        </span>
      </label>
      {pages > 1 && (
        <nav aria-label={noun + " pages"} className="flex items-center gap-1">
          <Button
            size="sm"
            variant="secondary"
            className="w-8 px-0!"
            aria-label="Previous page"
            disabled={current === 1}
            onClick={() => setPage(current - 1)}
          >
            <ChevronLeft size={16} />
          </Button>
          {Array.from(
            { length: Math.min(3, pages) },
            (_, i) => firstPage + i,
          ).map((n) => (
            <button
              key={n}
              type="button"
              aria-label={"Page " + n}
              aria-current={n === current ? "page" : undefined}
              onClick={() => setPage(n)}
              className={
                "h-8 min-w-8 cursor-pointer rounded-lg px-1 font-semibold " +
                (n === current
                  ? "bg-teal text-white"
                  : "text-ink-soft hover:bg-cream-dark")
              }
            >
              {n}
            </button>
          ))}
          <Button
            size="sm"
            variant="secondary"
            className="w-8 px-0!"
            aria-label="Next page"
            disabled={current === pages}
            onClick={() => setPage(current + 1)}
          >
            <ChevronRight size={16} />
          </Button>
        </nav>
      )}
    </footer>
  );
}
