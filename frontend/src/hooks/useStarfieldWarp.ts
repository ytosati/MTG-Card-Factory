// The starfield's travel speed, set by the screen on show: a screen asks for the warp while a card is generated
// (frontend/DESIGN.md, "Motion").
import { createContext, useContext, useEffect } from "react";

/** Turns the warp of the sky behind the screens on or off; the shell provides it. */
export const StarfieldWarpContext = createContext<(on: boolean) => void>(() => undefined);

/** While `on` is true the starfield travels at the generating speed; it eases back to rest after. */
export function useStarfieldWarp(on: boolean): void {
  const setWarp = useContext(StarfieldWarpContext);
  useEffect(() => {
    if (!on) return undefined;
    setWarp(true);
    return () => setWarp(false);
  }, [on, setWarp]);
}
