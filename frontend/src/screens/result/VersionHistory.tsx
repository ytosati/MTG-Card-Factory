// The versions of a card as ruled rows, newest first: its number, name and type line, cost, verdict and origin, when
// it was saved, the current one marked and a restore on each earlier one. Details: specs/spec.md, RN-25, CA-13;
// frontend/DESIGN.md, "Lists and tables".
import type { CSSProperties } from "react";

import type { CardVersion } from "../../api/types";
import { ManaCost } from "../../components/ManaCost";
import { Orbit, StarGlyph } from "../../components/Marks";
import { Notice } from "../../components/Notice";
import { StatusIcon } from "../../components/StatusIcon";
import { VisuallyHidden } from "../../components/VisuallyHidden";
import type { Activity, ChangeProblem, VersionsState } from "./changes";
import { resultCopy as copy } from "./copy";
import { ProblemNotice } from "./parts";
import styles from "./VersionHistory.module.css";

interface VersionHistoryProps {
  /** The id of the section heading that names the list. */
  labelledBy: string;
  currentNumber: number;
  versions: VersionsState;
  activity: Activity;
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
  const { labelledBy, currentNumber, versions, activity, problem, onRestore, onReload } = props;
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
            index={index}
            current={version.number === currentNumber}
            waiting={activity.kind !== "idle"}
            restoring={restoring === version.number}
            onRestore={onRestore}
          />
        ))}
      </ul>{" "}
      {list.length > 1 && <p className={styles.hint}>{copy.versionsHint}</p>}
      {problem !== null && <ProblemNotice problem={problem} />}
    </>
  );
}

interface VersionRowProps {
  version: CardVersion;
  index: number;
  current: boolean;
  waiting: boolean;
  restoring: boolean;
  onRestore: (number: number) => void;
}

// The spaces between blocks keep words apart when the list is copied or read as one string.
function VersionRow({ version, index, current, waiting, restoring, onRestore }: VersionRowProps) {
  const number = version.number;
  return (
    <li
      className={styles.row}
      data-current={current ? "true" : undefined}
      style={{ "--row-index": Math.min(index, 8) } as CSSProperties}
    >
      <span className={styles.numeral} aria-hidden="true">
        {String(number).padStart(2, "0")}
      </span>
      <div className={styles.identity}>
        <p className={styles.name}>
          <VisuallyHidden>{copy.versionName(number)}: </VisuallyHidden>
          {version.name}
        </p>{" "}
        <p className={styles.typeLine}>{version.type_line}</p>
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
          </button>
        )}
      </div>
    </li>
  );
}
