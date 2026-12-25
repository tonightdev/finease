import { type RefObject, useLayoutEffect } from "react";

/**
 * Keeps a full-screen layer inside the part of the screen that can be seen.
 * Phones draw their keyboard on top of the page, which would otherwise hide
 * the lower half of a centred popup.
 */
export function useVisibleArea(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
) {
  useLayoutEffect(() => {
    const view = window.visualViewport;
    if (!active || !view) return;
    const fit = () => {
      const layer = ref.current;
      // Zoomed in by hand: leave the popup where it is.
      if (!layer || view.scale > 1.01) return;
      const keyboard = window.innerHeight - view.height > 100;
      layer.style.top = keyboard ? `${view.offsetTop}px` : "";
      layer.style.bottom = keyboard ? "auto" : "";
      layer.style.height = keyboard ? `${view.height}px` : "";
      const field = document.activeElement;
      if (keyboard && field && layer.contains(field)) {
        field.scrollIntoView({ block: "nearest" });
      }
    };
    fit();
    view.addEventListener("resize", fit);
    view.addEventListener("scroll", fit);
    return () => {
      view.removeEventListener("resize", fit);
      view.removeEventListener("scroll", fit);
    };
  }, [ref, active]);
}
