// The versions of a card as ruled rows, newest first: its number, what changed from the version before it, its cost,
// verdict and origin, when it was saved, the current one marked and a restore on each earlier one. Details:
// specs/spec.md, RN-25, CA-13; frontend/DESIGN.md, "Lists and tables".
import type { CSSProperties } from "react";

import type { CardVersion } from "../../api/types";
import { ManaCost } from "../../components/ManaCost";
import { Orbit, StarGlyph } from "../../components/Marks";
import { Notice } from "../../components/Notice";
import { StatusIcon } from "../../components/StatusIcon";
import { VisuallyHidden } from "../../components/VisuallyHidden";
import { sameAsOf, versionChangesOf } from "./changes";
import type { Activity, ChangeOutcome, ChangeProblem, VersionChange, VersionsState } from "./changes";
import { resultCopy as copy } from "./copy";
import { ProblemNotice } from "./parts";
import styles from "./VersionHistory.module.css";

interface VersionHistoryProps {
  /** The id of the section heading that names the list. */
  labelledBy: string;
  currentNumber: number;
  versions: VersionsState;
  activity: Activity;
  /** The restore just saved, said under the list. */
  outcome: Extract<ChangeOutcome, { kind: "restored" }> | null;
  problem: ChangeProblem | null;
  onRestore: (number: number) => void;
  onReload: () => void;
}

// dateStyle and timeStyle keep the date and time short and in the reader's own time zone.
const SAVED_FORMAT = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });

function savedAt(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : SAVED_FORMAT.format(date);
}

/** The version list; while any change is under way the restores wait (spec RN-50). */
export function VersionHistory(props: VersionHistoryProps) {
  const { labelledBy, currentNumber, versions, activity, outcome, problem, onRestore, onReload } = props;
  if (versions.kind === "loading") {
    return (
      <p className={styles.loading} role="status">
        {copy.versionsLoading}
      </p>
    );
  }
  if (versions.kind === "failed") {
    return (
      <div className={styles.failed}>
        <Notice tone="danger">
          <p>{versions.message}</p>
        </Notice>
        <button type="button" className={styles.quiet} onClick={onReload}>
          {copy.tryAgain}
        </button>
      </div>
    );
  }
  const list = versions.versions;
  const restoring = activity.kind === "restoring" ? activity.number : null;
  return (
    <>
      <p className={styles.count}>
        <StarGlyph size={8} className={styles.countStar} />
        {copy.versionCount(list.length)}
      </p>{" "}
      <ul className={styles.rows} aria-labelledby={labelledBy}>
        {list.map((version, index) => (
          <VersionRow
            key={version.number}
            version={version}
            previous={list[index + 1] ?? null}
            sameAs={version.origin === "restored" ? sameAsOf(version, list) : null}
            index={index}
            current={version.number === currentNumber}
            waiting={activity.kind !== "idle"}
            restoring={restoring === version.number}
            onRestore={onRestore}
          />
        ))}
      </ul>{" "}
      {/* Read out once, by the outcome over the card text; here it is shown where the person pressed. */}
      {outcome !== null && <RestoredLine outcome={outcome} />}
      {problem !== null && <ProblemNotice problem={problem} />}
      {list.length > 1 && <p className={styles.hint}>{copy.versionsHint}</p>}
    </>
  );
}

/** What the restore saved, in the tone of its verdict. */
function RestoredLine({ outcome }: { outcome: Extract<ChangeOutcome, { kind: "restored" }> }) {
  const { number, status, validation } = outcome.version;
  return (
    <p className={styles.saved} data-tone={status}>
      <StatusIcon tone={status === "approved" ? "success" : "danger"} />
      <span>{copy.restoredHere(outcome.from, number, status, validation.causes.length)}</span>
    </p>
  );
}

interface VersionRowProps {
  version: CardVersion;
  /** The version saved before this one, or null for the first. */
  previous: CardVersion | null;
  /** For a restored version, the earlier version it repeats. */
  sameAs: number | null;
  index: number;
  current: boolean;
  waiting: boolean;
  restoring: boolean;
  onRestore: (number: number) => void;
}

// The first version names the card; each later one says what changed from the one before it, and shows the name
// only when the name changed. The spaces between blocks keep words apart when the list is copied or read as one
// string.
function VersionRow({ version, previous, sameAs, index, current, waiting, restoring, onRestore }: VersionRowProps) {
  const number = version.number;
  const changes = previous === null ? null : versionChangesOf(version, previous);
  const showName = changes === null || changes.some((change) => change.field === "name");
  return (
    <li
      className={styles.row}
      data-current={current ? "true" : undefined}
      style={{ "--row-index": Math.min(index, 8) } as CSSProperties}
    >
      <span className={styles.numeral}>
        <span aria-hidden="true">{copy.plateNumber(number)}</span>
        <VisuallyHidden>{copy.versionName(number)}</VisuallyHidden>
      </span>{" "}
      <div className={styles.identity}>
        {showName && <p className={styles.name}>{version.name}</p>}{" "}
        {changes === null ? (
          <p className={styles.typeLine}>{version.type_line}</p>
        ) : (
          // Lines, not a nested list: each row of the version list stays one list item.
          <div className={styles.changes}>
            {sameAs !== null && (
              <p className={styles.sameAs}>
                <span aria-hidden="true">{copy.sameAs(sameAs)}</span>
                <VisuallyHidden>{copy.sameAsSpoken(sameAs)}</VisuallyHidden>{" "}
              </p>
            )}
            {changes.length === 0 ? (
              <p className={styles.change}>{copy.noTextChange} </p>
            ) : (
              changes.map((change) => <ChangeLine key={change.field} change={change} />)
            )}
          </div>
        )}
      </div>{" "}
      <div className={styles.cost}>
        {version.mana_cost !== null ? (
          <ManaCost cost={version.mana_cost} size="var(--mana-symbol-size-compact)" />
        ) : (
          <VisuallyHidden>{copy.noCost}</VisuallyHidden>
        )}
      </div>{" "}
      <p className={styles.facts}>
        <span className={styles.fact} data-status={version.status}>
          <StatusIcon tone={version.status === "approved" ? "success" : "danger"} className={styles.factIcon} />
          {copy.statusWords[version.status]}
        </span>{" "}
        <span className={styles.fact}>{copy.originWord(version.origin)}</span>
      </p>{" "}
      <p className={styles.when}>
        {copy.savedAt} <time dateTime={version.created_at}>{savedAt(version.created_at)}</time>
      </p>{" "}
      <div className={styles.action}>
        {current ? (
          <span className={styles.current}>
            <Orbit checked className={styles.orbit} />
            {copy.current}
          </span>
        ) : (
          // aria-disabled, not disabled: the pressed button keeps its focus while the restore is saved.
          <button
            type="button"
            className={styles.restore}
            data-restoring={restoring ? "true" : undefined}
            aria-disabled={waiting || undefined}
            onClick={waiting ? undefined : () => onRestore(number)}
          >
            {restoring ? copy.restoring : copy.restore} <VisuallyHidden>{copy.versionName(number).toLowerCase()}</VisuallyHidden>
            {restoring && "…"}
          </button>
        )}
      </div>
    </li>
  );
}

/** One change from the version before: the part of the card, then its old and new value, or that it changed. */
function ChangeLine({ change }: { change: VersionChange }) {
  const name = copy.changeNames[change.field];
  if (!("from" in change)) {
    return (
      <p className={styles.change}>
        <span className={styles.changeName}>{name}</span> {copy.changed}{" "}
      </p>
    );
  }
  const cost = (value: string | null) =>
    value === null ? copy.noValue : <ManaCost cost={value} size="var(--mana-symbol-size-compact)" />;
  return (
    <p className={styles.change}>
      <span className={styles.changeName}>{name}</span>{" "}
      <span className={styles.changeValue}>{change.field === "mana_cost" ? cost(change.from) : change.from}</span>{" "}
      <span className={styles.arrow} aria-hidden="true">
        →
      </span>
      <VisuallyHidden>{copy.changeTo}</VisuallyHidden>{" "}
      <span className={styles.changeValue}>{change.field === "mana_cost" ? cost(change.to) : change.to}</span>{" "}
    </p>
  );
}
