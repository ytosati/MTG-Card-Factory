// Setup screen view: the sizes of the build, its action and its progress.
// Details: specs/spec.md, RN-28 and "Screens" (First-run setup); frontend/DESIGN.md.
import { useId } from "react";
import type { RefObject } from "react";

import type { JobResponse, SetupResponse } from "../../api/types";
import { cx } from "../../components/classNames";
import { StarGlyph } from "../../components/Marks";
import { progressOf } from "../../components/ProgressBar";
import { Screen, screenStyles } from "../../components/Screen";
import { StatusIcon } from "../../components/StatusIcon";
import { setupCopy as copy } from "./copy";
import { formatSize } from "./formatSize";
import styles from "./SetupView.module.css";

/** What the action area shows. */
export type SetupAction =
  | { kind: "loading" }
  | { kind: "load-failed"; message: string }
  | { kind: "ready" }
  | { kind: "listing-failed"; message: string }
  | { kind: "start"; problem: { message: string } | null }
  | { kind: "short"; missing: string | null }
  | { kind: "starting" }
  | { kind: "building"; job: JobResponse }
  | { kind: "build-failed"; message: string };

interface SetupViewProps {
  action: SetupAction;
  /** The sizes and settings read on open; null hides the ledger. */
  setup: SetupResponse | null;
  settingsToFix: boolean;
  /** The server refused the build for lack of space. */
  lacksSpace: boolean;
  actionRef?: RefObject<HTMLDivElement | null> | undefined;
  onStart: () => void;
  onReadAgain: () => void;
}

function statusText(action: SetupAction): string {
  switch (action.kind) {
    case "loading":
      return copy.statusReading;
    case "ready":
      return copy.statusOpening;
    case "start":
      return action.problem === null ? copy.statusNothingDownloaded : "";
    case "starting":
      return copy.statusStarting;
    case "building":
      if (action.job.status === "queued") return copy.statusWaiting;
      if (action.job.status === "done") return copy.statusDone;
      return copy.statusRunning;
    case "build-failed":
      return copy.statusStopped;
    case "load-failed":
    case "listing-failed":
    case "short":
      return "";
  }
}

/** True while the screen waits on the server, so the status line shows the waiting star. */
function isWaiting(action: SetupAction): boolean {
  return action.kind === "loading" || action.kind === "starting" || action.kind === "ready";
}

/** The Setup screen for one state of the build: the title on one side, the card database on the other. */
export function SetupView({ action, setup, settingsToFix, lacksSpace, actionRef, onStart, onReadAgain }: SetupViewProps) {
  const panelId = useId();
  return (
    <Screen>
      <div className={styles.layout}>
        <div className={styles.intro}>
          <p className={styles.rubric}>
            <StarGlyph size={8} className={styles.rubricStar} />
            {copy.firstRun}
          </p>
          <h1 tabIndex={-1}>{copy.title}</h1>
          <p className={cx(screenStyles.summary, styles.summary)}>{copy.summary}</p>

          {settingsToFix && (
            <p className={styles.notice}>
              <StatusIcon tone="notice" className={styles.noticeIcon} />
              <span>
                {copy.settingsToFix} <a href="#/status">{copy.settingsToFixLink}</a>
              </span>
            </p>
          )}
        </div>

        <section className={styles.panel} aria-labelledby={panelId}>
          <h2 id={panelId} className={styles.panelLabel}>
            {copy.panelLabel}
          </h2>
          {setup !== null && <SizeLedger setup={setup} lacksSpace={lacksSpace} />}

          {/* The focus target when the control that was used disappears. */}
          <div className={styles.action} data-kind={action.kind} ref={actionRef} tabIndex={-1}>
            <ActionContent action={action} onStart={onStart} onReadAgain={onReadAgain} />
            <p className={cx(styles.status, isWaiting(action) && styles.statusWaiting)} role="status">
              {statusText(action)}
            </p>
          </div>
        </section>
      </div>
    </Screen>
  );
}

interface ActionContentProps {
  action: SetupAction;
  onStart: () => void;
  onReadAgain: () => void;
}

function ActionContent({ action, onStart, onReadAgain }: ActionContentProps) {
  switch (action.kind) {
    case "loading":
    case "ready":
      return null;
    case "load-failed":
    case "listing-failed":
      return <ProblemBlock message={action.message} actionLabel={copy.tryAgain} onAction={onReadAgain} />;
    case "build-failed":
      return <ProblemBlock message={action.message} actionLabel={copy.tryAgain} onAction={onStart} />;
    case "start":
      return action.problem === null ? (
        <div className={styles.start}>
          <StartButton onStart={onStart} />
        </div>
      ) : (
        <ProblemBlock message={action.problem.message} actionLabel={copy.tryAgain} onAction={onStart} />
      );
    case "short":
      return (
        <div className={styles.start}>
          <div className={styles.problem}>
            <StatusIcon tone="danger" />
            <p>
              {copy.shortOfSpace} {copy.freeSpace(action.missing)}
            </p>
          </div>
          <button type="button" onClick={onReadAgain}>
            {copy.checkAgain}
          </button>
        </div>
      );
    case "starting":
      return (
        <div className={styles.start}>
          <StartButton disabled />
        </div>
      );
    case "building":
      return <BuildProgress job={action.job} />;
  }
}

function StartButton({ onStart, disabled = false }: { onStart?: () => void; disabled?: boolean }) {
  return (
    <button type="button" className={styles.primary} onClick={onStart} disabled={disabled}>
      <StarGlyph size={10} className={styles.primaryStar} />
      {copy.startBuild}
    </button>
  );
}

function ProblemBlock({ message, actionLabel, onAction }: { message: string; actionLabel: string; onAction: () => void }) {
  return (
    <div className={styles.start}>
      <div className={styles.problem} role="alert">
        <StatusIcon tone="danger" />
        <p>{message}</p>
      </div>
      <button type="button" onClick={onAction}>
        {actionLabel}
      </button>
    </div>
  );
}

function SizeLedger({ setup, lacksSpace }: { setup: SetupResponse; lacksSpace: boolean }) {
  const download = setup.download_size === null ? null : formatSize(setup.download_size);
  const needed = setup.space_needed === null ? null : formatSize(setup.space_needed);
  const free = setup.free_space === null ? null : formatSize(setup.free_space);
  if (download === null && needed === null && free === null) return null;
  const short =
    lacksSpace || (setup.free_space !== null && setup.space_needed !== null && setup.free_space < setup.space_needed);

  return (
    <dl className={styles.ledger}>
      {download !== null && <LedgerItem label={copy.download} size={download} />}
      {needed !== null && <LedgerItem label={copy.spaceNeeded} size={needed} />}
      {free !== null && <LedgerItem label={copy.freeOnDrive} size={free} short={short} />}
    </dl>
  );
}

/** A size as a serif numeral and its unit, for example "300" and "MB". */
function LedgerItem({ label, size, short = false }: { label: string; size: string; short?: boolean }) {
  const split = size.lastIndexOf(" ");
  const value = split < 0 ? size : size.slice(0, split);
  const unit = split < 0 ? "" : size.slice(split + 1);
  return (
    <div className={cx(styles.ledgerItem, short && styles.ledgerShort)}>
      <dt>{label}</dt>
      {/* The trailing space keeps the size apart from the next label when the text is copied or read as one. */}
      <dd>
        <span className={styles.figure}>
          <span className={styles.figureValue}>{value}</span> <span className={styles.figureUnit}>{unit}</span>
        </span>
        {short && <span className={styles.ledgerNote}> {copy.notEnoughSpace}</span>}{" "}
      </dd>
    </div>
  );
}

/** Tick marks round the orbit: one every 15 degrees, longer at each quarter. */
const TICKS = Array.from({ length: 24 }, (_, index) => {
  const angle = (index / 24) * Math.PI * 2;
  const inner = index % 6 === 0 ? 54 : 57;
  return {
    x1: 90 + Math.cos(angle) * 60,
    y1: 90 + Math.sin(angle) * 60,
    x2: 90 + Math.cos(angle) * inner,
    y2: 90 + Math.sin(angle) * inner,
  };
});

/** The build's progress: an orbit closed as the build advances, with a cyan moon at its leading edge. */
function BuildProgress({ job }: { job: JobResponse }) {
  const labelId = useId();
  const { fraction, percent } = progressOf(job.progress);

  return (
    <div className={styles.building}>
      <div
        className={styles.orbit}
        role="progressbar"
        aria-labelledby={labelId}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={`${percent}%`}
      >
        <svg viewBox="0 0 180 180" aria-hidden="true" focusable="false">
          <circle cx="90" cy="90" r="84" className={styles.orbitOuter} />
          <circle cx="90" cy="90" r="72" className={styles.orbitTrack} />
          {TICKS.map((tick, index) => (
            <line key={index} {...tick} className={styles.orbitTick} />
          ))}
          <circle
            cx="90"
            cy="90"
            r="72"
            className={styles.orbitDone}
            pathLength={1}
            style={{ strokeDashoffset: 1 - fraction }}
            transform="rotate(-90 90 90)"
          />
          <g className={styles.orbitArm} style={{ transform: `rotate(${fraction * 360}deg)` }}>
            <circle cx="90" cy="18" r="3.4" className={styles.orbitMoon} />
          </g>
        </svg>
        <span className={styles.percent} aria-hidden="true">
          {percent}
          <span className={styles.percentSign}>%</span>
        </span>
      </div>
      <p id={labelId} className={styles.buildLabel}>
        {copy.progressLabel}
      </p>
    </div>
  );
}
