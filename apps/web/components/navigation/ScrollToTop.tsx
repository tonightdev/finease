"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * Opens every page at its top. Next.js leaves short pages slightly scrolled,
 * with the title under the header. Going back keeps the old position.
 */
export function ScrollToTop() {
  const pathname = usePathname();
  const lastPath = useRef(pathname);
  const wentBack = useRef(false);

  useEffect(() => {
    const onPopState = () => {
      wentBack.current = true;
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (lastPath.current === pathname) {
      return;
    }
    lastPath.current = pathname;
    if (!wentBack.current && !window.location.hash) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    wentBack.current = false;
  }, [pathname]);

  return null;
}
