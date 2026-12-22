import cn from "../../utils/cn";
import { BrandMark } from "../landing/LandingNavbar.jsx";

/**
 * CampusCare AI brand mark, matching the landing-page logo.
 * `light` renders the on-dark variant used inside the ink sidebar.
 */
export default function Logo({ compact = false, light = false, className }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
          light
            ? "bg-white/10 text-teal-soft"
            : "bg-ink-deep text-teal-soft shadow-sm",
        )}
      >
        <BrandMark className="h-5.5 w-5.5" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <p
            className={cn(
              "text-sm font-bold",
              light ? "text-white" : "text-ink",
            )}
          >
            CampusCare AI
          </p>
          <p
            className={cn(
              "text-[10px] font-medium uppercase tracking-wider",
              light ? "text-slate-300/70" : "text-ink-soft",
            )}
          >
            Smart Maintenance
          </p>
        </div>
      )}
    </div>
  );
}
