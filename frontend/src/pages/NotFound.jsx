import { Link } from "react-router-dom";
import { Compass } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-cream px-4 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-mist text-teal">
        <Compass className="h-8 w-8" aria-hidden="true" />
      </div>
      <h1 className="font-serif text-4xl font-semibold text-ink">404</h1>
      <p className="mt-2 text-lg text-ink">Page not found</p>
      <p className="mt-1 max-w-sm text-sm text-ink-soft">
        The page you're looking for doesn't exist or has been moved.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex items-center justify-center gap-2 rounded-lg bg-teal px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-teal-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal/40 focus-visible:ring-offset-2"
      >
        Back to Home
      </Link>
    </main>
  );
}
