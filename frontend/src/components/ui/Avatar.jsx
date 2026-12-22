import StoredImage from "./StoredImage";
import cn from "../../utils/cn";

const COLORS = [
  "bg-teal text-white",
  "bg-ink text-white",
  "bg-teal-soft text-teal",
  "bg-mist text-ink",
  "bg-amber-100 text-amber-700",
  "bg-rose-100 text-rose-600",
];

function initials(name) {
  if (!name) return "?";
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

function colorFor(name) {
  let hash = 0;
  for (let i = 0; i < (name || "").length; i += 1)
    hash = (hash * 31 + name.charCodeAt(i)) % 997;
  return COLORS[hash % COLORS.length];
}

/** Initials avatar with a deterministic colour. */
export default function Avatar({ name, src, size = "md", className }) {
  const sizes = {
    sm: "h-7 w-7 text-xs",
    md: "h-9 w-9 text-sm",
    lg: "h-11 w-11 text-base",
    xl: "h-20 w-20 text-2xl",
  };
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full font-semibold",
        sizes[size] || sizes.md,
        colorFor(name),
        className,
      )}
      aria-hidden="true"
    >
      {src ? (
        <StoredImage
          src={src}
          alt=""
          className="h-full w-full rounded-full object-cover"
        />
      ) : (
        initials(name)
      )}
    </div>
  );
}
