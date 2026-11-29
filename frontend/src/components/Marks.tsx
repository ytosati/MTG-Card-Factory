// The small drawn marks of the interface: the four-pointed star of rubrics and places, and the orbit of a choice
// (frontend/DESIGN.md, "Type" and "Forms"). Decorative: hidden from assistive technology.

/** A four-pointed star, the marker of rubrics, sections and the current place. */
export function StarGlyph({ size = 10, className }: { size?: number; className?: string | undefined }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 10 10" aria-hidden="true" focusable="false">
      <path d="M5 0 L5.9 4.1 L10 5 L5.9 5.9 L5 10 L4.1 5.9 L0 5 L4.1 4.1 Z" fill="currentColor" />
    </svg>
  );
}

/**
 * The selection mark of a choice: a small body that, when chosen, gains a violet core and a tilted orbit with a
 * cyan moon. Styled by the caller through data-checked.
 */
export function Orbit({ checked, className }: { checked: boolean; className?: string | undefined }) {
  return (
    <svg className={className} data-checked={checked ? "true" : "false"} width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" focusable="false">
      <circle cx="13" cy="13" r="5.5" fill="none" stroke="currentColor" strokeWidth="1" data-part="body" />
      <circle cx="13" cy="13" r="3" fill="var(--color-accent)" data-part="core" />
      <g data-part="ring">
        <ellipse cx="13" cy="13" rx="12" ry="4.6" fill="none" stroke="var(--color-accent-ink)" strokeWidth="0.9" transform="rotate(-24 13 13)" />
        <circle cx="21.6" cy="6.7" r="1.4" fill="var(--color-highlight)" />
      </g>
    </svg>
  );
}
