"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

export default function NavigationCursor() {
  const pathname = usePathname();

  useEffect(() => {
    const clearCursor = () => {
      document.documentElement.classList.remove("kakidoki-navigating");
    };

    const handleClick = (event: MouseEvent) => {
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

      const target = event.target;
      if (!(target instanceof Element)) return;

      const link = target.closest("a[href]");
      if (!(link instanceof HTMLAnchorElement)) return;
      if (link.target === "_blank" || link.hasAttribute("download")) return;

      const destination = new URL(link.href, window.location.href);
      if (destination.origin !== window.location.origin) return;
      if (
        destination.pathname === window.location.pathname &&
        destination.search === window.location.search
      ) {
        return;
      }

      document.documentElement.classList.add("kakidoki-navigating");
      window.setTimeout(clearCursor, 15000);
    };

    document.addEventListener("click", handleClick, true);

    return () => {
      document.removeEventListener("click", handleClick, true);
      clearCursor();
    };
  }, [pathname]);

  return null;
}
