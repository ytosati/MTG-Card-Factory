// The card stage shared by Request and Result: the card held in one place at the centre, the parts of the screen
// to its left and right, the action under it and the wide sections along the bottom (frontend/DESIGN.md, "The card
// presentation"). The card's slot has the same size and place on every screen that uses the stage.
import type { ReactNode } from "react";

import styles from "./CardStage.module.css";

/** The moment the stage shows; the layout of the narrow stage and the light round the card follow it. */
export type StagePhase = "compose" | "generating" | "result";

interface CardStageProps {
  phase: StagePhase;
  card: ReactNode;
  left: ReactNode;
  right: ReactNode;
  bottom?: ReactNode;
  under?: ReactNode;
  /** On a wide window the card and the action under it stay in view while the columns beside them scroll. */
  holdCard?: boolean;
  /** The card shows a draft, not a saved version: the stage's corner marks turn violet. */
  draft?: boolean;
}

/** The three-column stage on a wide window; on a narrower one the card comes first and the parts stack under it. */
export function CardStage({ phase, card, left, right, bottom, under, holdCard = false, draft = false }: CardStageProps) {
  const slot = (
    <div className={styles.slot} data-card-slot="true">
      <span className={styles.orbit} aria-hidden="true" />
      {card}
    </div>
  );
  const below = under !== undefined ? <div className={styles.under}>{under}</div> : null;
  return (
    <div className={styles.stage} data-phase={phase} data-hold={holdCard ? "true" : undefined} data-draft={draft ? "true" : undefined}>
      {holdCard ? (
        // The outer box spans the columns' height and the inner one sticks inside it, so the held card never
        // slides over the sections along the bottom.
        <div className={styles.hold}>
          <div className={styles.held}>
            {slot}
            {below}
          </div>
        </div>
      ) : (
        slot
      )}
      <div className={styles.left}>{left}</div>
      <div className={styles.right}>{right}</div>
      {bottom !== undefined && <div className={styles.bottom}>{bottom}</div>}
      {!holdCard && below}
    </div>
  );
}
