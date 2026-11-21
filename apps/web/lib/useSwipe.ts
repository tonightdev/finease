"use client";

import { useRef, useCallback } from "react";
import { haptics } from "./haptics";

interface UseSwipeOptions {
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  onSwipeUp?: () => void;
  onSwipeDown?: () => void;
  threshold?: number; // Minimum distance in pixels required to trigger swipe
  triggerHaptic?: boolean;
}

export function useSwipe({
  onSwipeLeft,
  onSwipeRight,
  onSwipeUp,
  onSwipeDown,
  threshold = 70,
  triggerHaptic = true,
}: UseSwipeOptions) {
  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const touchEndX = useRef(0);
  const touchEndY = useRef(0);
  const touchStartTime = useRef(0);

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    // Ignore horizontal swipe if gesture originated inside a horizontally scrollable container,
    // marked element, or interactive input/button
    const target = e.target as HTMLElement | null;
    if (
      target?.closest(
        "[data-no-swipe], .overflow-x-auto, [data-tab-scroll], [data-prevent-swipe], button, a, input, select, textarea, [role='button'], [role='slider']",
      )
    ) {
      touchStartX.current = 0;
      touchEndX.current = 0;
      touchStartTime.current = 0;
      return;
    }

    const touch = e.targetTouches[0];
    if (!touch) return;
    touchStartX.current = touch.clientX;
    touchStartY.current = touch.clientY;
    touchEndX.current = touch.clientX;
    touchEndY.current = touch.clientY;
    touchStartTime.current = Date.now();
  }, []);

  const onTouchMove = useCallback((e: React.TouchEvent) => {
    if (touchStartX.current === 0) return;
    const touch = e.targetTouches[0];
    if (!touch) return;
    touchEndX.current = touch.clientX;
    touchEndY.current = touch.clientY;
  }, []);

  const onTouchEnd = useCallback(() => {
    if (touchStartX.current === 0) return;
    const duration = Date.now() - touchStartTime.current;
    const deltaX = touchStartX.current - touchEndX.current;
    const deltaY = touchStartY.current - touchEndY.current;

    const absDeltaX = Math.abs(deltaX);
    const absDeltaY = Math.abs(deltaY);

    // Reset touch tracking
    touchStartX.current = 0;
    touchEndX.current = 0;
    touchStartTime.current = 0;

    // Disregard gestures that took longer than 500ms (slow drags/scrolling reading)
    // unless the distance is exceptionally large (> 150px)
    if (duration > 500 && absDeltaX < 150) {
      return;
    }

    // Require strict horizontal dominance (horizontal distance must be at least 1.75x vertical distance)
    // to prevent diagonal scrolling from accidentally triggering tab changes
    if (absDeltaX > absDeltaY * 1.75 && absDeltaX > threshold) {
      if (deltaX > 0) {
        // Swiped Left
        if (triggerHaptic) haptics.tick();
        onSwipeLeft?.();
      } else {
        // Swiped Right
        if (triggerHaptic) haptics.tick();
        onSwipeRight?.();
      }
    } else if (absDeltaY > absDeltaX * 1.75 && absDeltaY > threshold) {
      if (deltaY > 0) {
        // Swiped Up
        if (triggerHaptic) haptics.tick();
        onSwipeUp?.();
      } else {
        // Swiped Down
        if (triggerHaptic) haptics.tick();
        onSwipeDown?.();
      }
    }
  }, [
    onSwipeLeft,
    onSwipeRight,
    onSwipeUp,
    onSwipeDown,
    threshold,
    triggerHaptic,
  ]);

  return {
    onTouchStart,
    onTouchMove,
    onTouchEnd,
  };
}
