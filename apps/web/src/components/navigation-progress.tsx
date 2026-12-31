"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

const activeClass = "kakidoki-navigating";

// Shows the bar at the top of the page from a click or search until the new
// address is on screen. The bar itself is styled in globals.css.
export default function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    let timeout: number | undefined;

    const stop = () => {
      window.clearTimeout(timeout);
      document.documentElement.classList.remove(activeClass);
    };

    const start = (destination: URL) => {
      const { origin, pathname, search } = window.location;
      if (destination.origin !== origin) return;
      if (destination.pathname === pathname && destination.search === search) {
        return;
      }

      window.clearTimeout(timeout);
      document.documentElement.classList.add(activeClass);
      timeout = window.setTimeout(stop, 15000);
    };

    const handleClick = (event: MouseEvent) => {
      if (
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        !(event.target instanceof Element)
      ) {
        return;
      }

      const link = event.target.closest("a[href]");
      if (!(link instanceof HTMLAnchorElement)) return;
      if (link.target === "_blank" || link.hasAttribute("download")) return;

      start(new URL(link.href));
    };

    const handleSubmit = (event: SubmitEvent) => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement)) return;
      if (!form.dataset.navigates) return;

      const destination = new URL(form.action, window.location.href);
      const values = new FormData(form);
      destination.search = new URLSearchParams(
        [...values].map(([key, value]) => [key, String(value)])
      ).toString();
      start(destination);
    };

    document.addEventListener("click", handleClick, true);
    document.addEventListener("submit", handleSubmit, true);

    return () => {
      document.removeEventListener("click", handleClick, true);
      document.removeEventListener("submit", handleSubmit, true);
      stop();
    };
  }, [pathname, searchParams]);

  return <div aria-hidden="true" className="navigation-progress" />;
}
