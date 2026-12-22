import { ChevronLeft, ChevronRight } from "lucide-react";
import Button from "./Button.jsx";

/** Prev / Next pagination with a page indicator. */
export default function Pagination({ page, pageCount, onPageChange }) {
  if (pageCount <= 1) return null;
  return (
    <div className="flex items-center justify-between border-t border-line/60 px-4 py-3">
      <p className="text-xs text-ink-soft">
        Page <span className="tabular font-medium text-ink">{page}</span> of{" "}
        <span className="tabular font-medium text-ink">{pageCount}</span>
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" /> Prev
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= pageCount}
          aria-label="Next page"
        >
          Next <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
