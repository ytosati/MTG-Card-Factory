// The slow field of stars behind every screen; decorative only (frontend/DESIGN.md, "Motion").
import { useStarfield, type StarfieldSpeed } from "../hooks/useStarfield";

/** The starfield canvas; it fills its box, so the page decides its size and place. */
export function Starfield({ speed = "rest", className }: { speed?: StarfieldSpeed; className?: string | undefined }) {
  const ref = useStarfield(speed);
  return <canvas ref={ref} className={className} aria-hidden="true" data-speed={speed} />;
}
