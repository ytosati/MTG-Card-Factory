// The quick adjustments of a card as three axes: power (weaker, stronger) and cost (cheaper, more expensive), each
// with where the card stands now between its two moves, and text (simplify); the one running, what it saved and the
// cause when one fails. Details: specs/spec.md, RN-22, RN-24, RN-50, CA-30.
import { useId } from "react";
import type { ReactNode } from "react";

import type { AdjustmentKind, CardVersion } from "../../api/types";
import { ManaCostSymbols } from "../../components/mana/ManaSymbol";
import { StatusIcon } from "../../components/StatusIcon";
import { VisuallyHidden } from "../../components/VisuallyHidden";
import type { Activity, ChangeOutcome, ChangeProblem } from "./changes";
import { resultCopy as copy } from "./copy";
import { ProblemNotice, Rubric } from "./parts";
import styles from "./QuickAdjustments.module.css";

type Side = "lower" | "raise";

interface QuickAdjustmentsProps {
  /** The version shown: its power assessment and its cost are where the axes stand now. */
  version: CardVersion;
  activity: Activity;
  /** The adjustment just saved, said beside the moves. */
  outcome: Extract<ChangeOutcome, { kind: "adjusted" }> | null;
  problem: ChangeProblem | null;
  onAdjust: (kind: AdjustmentKind) => void;
}

/** The move the power indicator points to: a card assessed too weak or too strong, unless an edit left it behind. */
function suggestedSide(version: CardVersion): Side | null {
  if (version.power_outdated) return null;
  if (version.power_indicator === "too_weak") return "raise";
  if (version.power_indicator === "too_strong") return "lower";
  return null;
}

/** The five adjustments; while any change is under way they wait, and the running one is marked. */
export function QuickAdjustments({ version, activity, outcome, problem, onAdjust }: QuickAdjustmentsProps) {
  const id = useId();
  const running = activity.kind === "adjusting" ? activity.adjustment : null;
  const waiting = activity.kind !== "idle";
  const editing = activity.kind === "editing";
  const suggested = suggestedSide(version);
  const powerWords = copy.powerWords[version.power_indicator];

  /** One move: a minus or a plus on the side it goes, the words, and the running star while it runs. */
  const move = (kind: AdjustmentKind, side: Side, isSuggested = false) => {
    const described = [editing ? `${id}-hint` : null, isSuggested ? `${id}-suggested` : null].filter((value) => value !== null);
    return (
      // aria-disabled, not disabled: the pressed button keeps its focus while its adjustment runs.
      <button
        type="button"
        className={styles.move}
        data-side={side}
        data-suggested={isSuggested ? "true" : undefined}
        data-running={kind === running ? "true" : undefined}
        aria-disabled={waiting || undefined}
        aria-describedby={described.length > 0 ? described.join(" ") : undefined}
        onClick={waiting ? undefined : () => onAdjust(kind)}
      >
        <MoveGlyph kind={kind} running={kind === running} />
        <span>{copy.adjustmentName(kind)}</span>{" "}
      </button>
    );
  };

  return (
    <section className={styles.adjust} aria-labelledby={`${id}-heading`} data-running={running !== null ? "true" : undefined}>
      <Rubric id={`${id}-heading`}>{copy.adjustHeading}</Rubric>{" "}
      <div className={styles.axes}>
        <Axis id={`${id}-power`} name={copy.adjustAxes.power} suggested={suggested}>
          {move("weaker", "lower", suggested === "lower")}{" "}
          <span className={styles.value} data-outdated={version.power_outdated ? "true" : undefined}>
            <span className={styles.valueText}>
              <VisuallyHidden>{copy.adjustAssessed}</VisuallyHidden> {powerWords}
              {version.power_outdated && (
                <>
                  {" "}
                  <VisuallyHidden>({copy.adjustOutdated})</VisuallyHidden>
                </>
              )}
            </span>
          </span>{" "}
          {move("stronger", "raise", suggested === "raise")}
        </Axis>{" "}
        <Axis id={`${id}-cost`} name={copy.adjustAxes.cost} suggested={null}>
          {move("cheaper", "lower")}{" "}
          <span className={styles.value}>
            {version.mana_cost !== null ? (
              <ManaCostSymbols cost={version.mana_cost} size="var(--mana-symbol-size-compact)" className={styles.valueCost} keepText />
            ) : (
              <span className={styles.valueText}>{copy.costEmpty}</span>
            )}
          </span>{" "}
          {move("more_expensive", "raise")}
        </Axis>{" "}
        <Axis id={`${id}-text`} name={copy.adjustAxes.text} suggested={null} single>
          {move("simplify_text", "lower")}
        </Axis>
      </div>
      {suggested !== null && (
        <VisuallyHidden>
          <span id={`${id}-suggested`}>{copy.adjustSuggested(powerWords)}</span>
        </VisuallyHidden>
      )}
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
      {/* Read out once, by the outcome over the card text; here it is shown where the person pressed. */}
      {outcome !== null && <SavedLine outcome={outcome} />}
      {problem !== null && <ProblemNotice problem={problem} />}
      <p id={`${id}-hint`} className={styles.hint}>
        {editing ? copy.adjustBusyEditing : copy.adjustHint}
      </p>
    </section>
  );
}

interface AxisProps {
  id: string;
  name: string;
  /** The side the power indicator points to, drawn as an arrow along the axis. */
  suggested: Side | null;
  single?: boolean;
  children: ReactNode;
}

/** One axis: its name over a line from the lowering move to the raising one, with where the card stands between. */
function Axis({ id, name, suggested, single = false, children }: AxisProps) {
  return (
    <div
      className={styles.axis}
      role="group"
      aria-labelledby={id}
      data-single={single ? "true" : undefined}
      data-suggested={suggested ?? undefined}
    >
      <span id={id} className={styles.axisName}>
        {name}
      </span>{" "}
      {children}
      {!single && <span className={styles.track} aria-hidden="true" />}
    </div>
  );
}

/** What the adjustment saved, in the tone of its verdict. */
function SavedLine({ outcome }: { outcome: Extract<ChangeOutcome, { kind: "adjusted" }> }) {
  const { number, status, validation } = outcome.version;
  return (
    <p className={styles.saved} data-tone={status}>
      <StatusIcon tone={status === "approved" ? "success" : "danger"} />
      <span>{copy.adjustedHere(outcome.adjustment, number, status, validation.causes.length)}</span>
    </p>
  );
}

/** The mark of a move: a minus to lower, a plus to raise, shortening lines to simplify; a waiting star while it runs. */
function MoveGlyph({ kind, running }: { kind: AdjustmentKind; running: boolean }) {
  if (running) return <span className={styles.runningStar} aria-hidden="true" />;
  const path =
    kind === "simplify_text"
      ? "M1 3h10M1 6h6.5M1 9h3"
      : kind === "weaker" || kind === "cheaper"
        ? "M2 6h8"
        : "M2 6h8M6 2v8";
  return (
    <svg className={styles.glyph} width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
      <path d={path} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
