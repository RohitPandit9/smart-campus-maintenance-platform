import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const WARNING = "You have unsaved changes. Leave this page and discard them?";

export default function useUnsavedChanges(isDirty) {
  const location = useLocation();

  useEffect(() => {
    if (!isDirty) return undefined;

    function warnBeforeUnload(event) {
      event.preventDefault();
      event.returnValue = "";
    }

    function confirmInternalNavigation(event) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const eventTarget = event.target instanceof Element ? event.target : null;
      const link = eventTarget?.closest("a[href]");
      const explicitNavigation = eventTarget?.closest(
        "[data-unsaved-navigation]",
      );
      const target = link || explicitNavigation;
      if (
        !target ||
        (link &&
          ((link.target && link.target !== "_self") ||
            link.hasAttribute("download")))
      ) {
        return;
      }

      if (link) {
        const destination = new URL(link.href, window.location.href);
        if (
          destination.origin !== window.location.origin ||
          `${destination.pathname}${destination.search}${destination.hash}` ===
            `${location.pathname}${location.search}${location.hash}`
        ) {
          return;
        }
      }

      if (!window.confirm(WARNING)) {
        event.preventDefault();
        event.stopPropagation();
      }
    }

    window.addEventListener("beforeunload", warnBeforeUnload);
    document.addEventListener("click", confirmInternalNavigation, true);
    return () => {
      window.removeEventListener("beforeunload", warnBeforeUnload);
      document.removeEventListener("click", confirmInternalNavigation, true);
    };
  }, [isDirty, location.hash, location.pathname, location.search]);
}
