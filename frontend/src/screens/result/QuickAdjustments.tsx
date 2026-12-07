// The quick adjustments of a card along their three axes: power (weaker, stronger), cost (cheaper, more expensive) and
// text (simplify), the one running, and the cause when one fails. Details: specs/spec.md, RN-24, RN-50, CA-30.
import { useId } from "react";

import type { AdjustmentKind } from "../../api/types";
import type { Activity, ChangeProblem } from "./changes";
import { resultCopy as copy } from "./copy";
import { ProblemNotice, Rubric } from "./parts";
import styles from "./QuickAdjustments.module.css";

type Axis = keyof typeof copy.adjustAxes;

/** Each axis reads from less to more, like the power indicator's line: the lowering move first. */
const AXES: Array<{ axis: Axis; moves: AdjustmentKind[] }> = [
  { axis: "power", moves: ["weaker", "stronger"] },
  { axis: "cost", moves: ["cheaper", "more_expensive"] },
  { axis: "text", moves: ["simplify_text"] },
];

const LOWERING: readonly AdjustmentKind[] = ["weaker", "cheaper"];

interface QuickAdjustmentsProps {
  activity: Activity;
  problem: ChangeProblem | null;
  onAdjust: (kind: AdjustmentKind) => void;
}

/** The five adjustments; while any change is under way they wait, and the running one is marked. */
export function QuickAdjustments({ activity, problem, onAdjust }: QuickAdjustmentsProps) {
  const id = useId();
  const running = activity.kind === "adjusting" ? activity.adjustment : null;
  const waiting = activity.kind !== "idle";
  const editing = activity.kind === "editing";
  return (
    <section className={styles.adjust} aria-labelledby={`${id}-heading`} data-running={running !== null ? "true" : undefined}>
      <Rubric id={`${id}-heading`}>{copy.adjustHeading}</Rubric>{" "}
      <div className={styles.axes}>
        {AXES.map(({ axis, moves }) => (
          <div key={axis} className={styles.axis} role="group" aria-labelledby={`${id}-${axis}`}>
            <span id={`${id}-${axis}`} className={styles.axisName}>
              {copy.adjustAxes[axis]}
            </span>{" "}
            <div className={styles.moves} data-single={moves.length === 1 ? "true" : undefined}>
              {moves.map((kind) => {
                const side = moves.length === 1 ? "single" : LOWERING.includes(kind) ? "lower" : "raise";
                return (
                  // aria-disabled, not disabled: the pressed button keeps its focus while its adjustment runs.
                  <button
                    key={kind}
                    type="button"
                    className={styles.move}
                    data-side={side}
                    data-running={kind === running ? "true" : undefined}
                    aria-disabled={waiting || undefined}
                    aria-describedby={editing ? `${id}-hint` : undefined}
                    onClick={waiting ? undefined : () => onAdjust(kind)}
                  >
                    <MoveGlyph kind={kind} running={kind === running} />
                    <span>{copy.adjustmentName(kind)}</span>{" "}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div role="status">
        {running !== null && (
          <p className={styles.working}>
            <span className={styles.workingStar} aria-hidden="true" />
            <span className={styles.workingText}>
              <span className={styles.workingTitle}>{copy.adjusting(running)}…</span>{" "}
              <span className={styles.workingDetail}>{copy.adjustingDetail}</span>
            </span>
          </p>
        )}
      </div>
      <p id={`${id}-hint`} className={styles.hint}>
        {editing ? copy.adjustBusyEditing : copy.adjustHint}
      </p>
      {problem !== null && <ProblemNotice problem={problem} />}
    </section>
  );
}

/** The mark of a move: a minus to lower, a plus to raise, shortening lines to simplify; a waiting star while it runs. */
function MoveGlyph({ kind, running }: { kind: AdjustmentKind; running: boolean }) {
  if (running) return <span className={styles.runningStar} aria-hidden="true" />;
  const path =
    kind === "simplify_text" ? "M1 3h10M1 6h6.5M1 9h3" : LOWERING.includes(kind) ? "M2 6h8" : "M2 6h8M6 2v8";
  return (
    <svg className={styles.glyph} width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
      <path d={path} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
