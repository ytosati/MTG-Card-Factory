// Whether motion is off for an element: by the system setting, or by the preview gallery's switch on an ancestor.
import { useEffect, useRef, useState, type RefObject } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function systemReduced(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(QUERY).matches;
}

/** Whether motion is off at this element right now, for a one-off movement such as a scroll. */
export function motionOffAt(element: Element): boolean {
  return systemReduced() || element.closest('[data-reduced-motion="true"]') != null;
}

/** A ref for the element to check and whether motion is reduced there. */
export function useMotionOff<T extends HTMLElement>(): [RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [off, setOff] = useState(systemReduced);
  useEffect(() => {
    const next = ref.current !== null ? motionOffAt(ref.current) : systemReduced();
    setOff((current) => (current === next ? current : next));
  });
  return [ref, off];
}
