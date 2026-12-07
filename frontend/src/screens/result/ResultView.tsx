// Result screen view: the generated card as the center of a card page, its text in rules format beside it with its
// edit and quick adjustments, the validation, power indicator and comparables around it, then the versions, the
// design and the text usage.
// Details: specs/spec.md, RN-09, RN-12–RN-15, RN-22–RN-25, RN-48, RN-53 and "Screens" (Result, Adjustments and
// versions); frontend/DESIGN.md, "The card presentation".
import { useEffect, useId } from "react";
import type { ReactNode, RefObject } from "react";

import type { CardResponse, CardVersion, PowerIndicator, RevisionFailure, TextUsageRecord } from "../../api/types";
import { ChartCard, ChartInProgress, colorsOfCost } from "../../components/card/NightCard";
import { CardStage } from "../../components/CardStage";
import { CardText } from "../../components/CardText";
import { cx } from "../../components/classNames";
import { StarGlyph } from "../../components/Marks";
import { Screen, screenStyles } from "../../components/Screen";
import { StatusIcon, toneStyles } from "../../components/StatusIcon";
import { VisuallyHidden } from "../../components/VisuallyHidden";
import { useStarfieldWarp } from "../../hooks/useStarfieldWarp";
import { CardEditor } from "./CardEditor";
import { previewOf } from "./changes";
import type { ChangeOutcome, ResultChanges } from "./changes";
import { resultCopy as copy } from "./copy";
import { ProblemNotice, Rubric } from "./parts";
import { QuickAdjustments } from "./QuickAdjustments";
import styles from "./ResultView.module.css";
import { VersionHistory } from "./VersionHistory";

/** What the Result screen shows: the card being read, the read that failed, or the card. */
export type ResultViewState =
  | { kind: "loading" }
  | { kind: "failed"; message: string }
  | { kind: "loaded"; card: CardResponse };

interface ResultViewProps {
  state: ResultViewState;
  headingRef?: RefObject<HTMLHeadingElement | null> | undefined;
  onReload: () => void;
  /** The changes under way and the actions that make them: edit, quick adjustment, restore. */
  changes: ResultChanges;
}

const POWER_SCALE: PowerIndicator[] = ["too_weak", "in_range", "too_strong"];

const COUNT_FORMAT = new Intl.NumberFormat("en-US");

/** See spec RN-09: the seconds of a call are shown with one decimal. */
function secondsOf(value: number): string {
  return value.toFixed(1);
}

/** The forging card's step while an adjustment runs: the runes write the card again (the draft step of RN-55). */
const ADJUSTING_STEP = 2;

/** The Result screen for one state of its read. */
export function ResultView({ state, headingRef, onReload, changes }: ResultViewProps) {
  const { focus } = changes;
  useEffect(() => {
    if (focus === null) return;
    document.querySelector<HTMLElement>(`[data-focus="${focus.target}"]`)?.focus();
  }, [focus]);
  const shown = state.kind === "loaded" ? state.card.current_version : null;

  return (
    <Screen>
      {/* Every card shown here is saved in the Library, so the way up leads there. */}
      <a className={styles.back} href="#/library">
        <span className={styles.backArrow} aria-hidden="true">
          ←
        </span>
        {copy.backToLibrary}
      </a>{" "}
      <h1 ref={headingRef} tabIndex={-1}>
        {copy.title}
      </h1>{" "}
      <p className={screenStyles.summary}>{copy.summary(shown?.number ?? null, shown?.origin ?? "")}</p>{" "}
      {state.kind === "loading" && <p role="status">{copy.loading}</p>}
      {state.kind === "failed" && (
        <div className={screenStyles.errorPanel}>
          <div role="alert">
            <p>{state.message}</p>
          </div>
          <button type="button" onClick={onReload}>
            {copy.tryAgain}
          </button>
        </div>
      )}
      {state.kind === "loaded" && <CardResult card={state.card} changes={changes} />}
    </Screen>
  );
}

/** The failed automatic revision saved with the current version (spec RN-15, CA-11). */
function RevisionNotice({ failure }: { failure: RevisionFailure }) {
  return (
    <div className={cx(styles.revisionFailure, toneStyles.tone)} role="alert">
      <StatusIcon tone="notice" />
      <div className={toneStyles.toneBody}>
        <p className={styles.revisionFailureTitle}>{copy.revisionFailureTitle}</p>
        <p>{failure.message}</p>
      </div>
    </div>
  );
}

// The card holds the place it had on Request: its text on the left with the ways to change it, the verdicts on the
// right, the versions, the design and the text usage along the bottom. The spaces between blocks keep words apart
// when the screen text is copied or read as one string.
function CardResult({ card, changes }: { card: CardResponse; changes: ResultChanges }) {
  const version = card.current_version;
  const failure = version.revision_failure;
  const { activity, problem } = changes;
  const editing = activity.kind === "editing" ? activity : null;
  const adjusting = activity.kind === "adjusting";
  // An adjustment is a text generation: the sky travels while the card is written again (frontend/DESIGN.md).
  useStarfieldWarp(adjusting);
  const shown = editing !== null ? previewOf(version, editing.draft) : version;
  return (
    <CardStage
      phase={adjusting ? "generating" : "result"}
      holdCard
      draft={editing !== null}
      card={
        adjusting ? (
          <div className={cx(styles.figure, styles.forging)} role="img" aria-label={`${copy.cardLabel}: ${version.name}`}>
            <ChartInProgress step={ADJUSTING_STEP} colors={colorsOfCost(version.mana_cost).filter((color) => color !== "C")} />
          </div>
        ) : (
          // Keyed by the version, so a new version settles into the slot. The face repeats the words beside it, so
          // only the text is read aloud.
          <div key={version.number} className={styles.figure}>
            {editing !== null && (
              <p className={styles.draftRubric}>
                <StarGlyph size={8} className={styles.draftStar} />
                {copy.draftPreview}
              </p>
            )}
            <div role="img" aria-label={`${copy.cardLabel}: ${shown.name}`}>
              <ChartCard version={shown} image={null} textHidden className={styles.face} />
            </div>
          </div>
        )
      }
      left={
        <div className={styles.text}>
          {editing === null && (
            <>
              <div className={styles.toolbar}>
                <p className={styles.versionLine}>
                  <StarGlyph size={8} className={styles.versionStar} />
                  {copy.versionLine(version.number, version.origin)}
                </p>{" "}
                {/* aria-disabled, not disabled: focus stays on the button while another change runs. */}
                <button
                  type="button"
                  className={styles.editButton}
                  data-focus="edit-open"
                  aria-disabled={activity.kind !== "idle" || undefined}
                  onClick={activity.kind !== "idle" ? undefined : changes.onEdit}
                >
                  <PenGlyph />
                  {copy.edit}
                </button>
              </div>{" "}
            </>
          )}
          <Outcome outcome={changes.outcome} />
          {problem?.area === "edit" && <ProblemNotice problem={problem} />}
          {editing !== null ? (
            <CardEditor
              version={version}
              editing={editing}
              onChange={changes.onDraftChange}
              onSave={changes.onSaveEdit}
              onCancel={changes.onCancelEdit}
            />
          ) : (
            <CardText version={version} />
          )}{" "}
          {version.rarity !== "" && (
            <dl className={styles.facts}>
              <div>
                <dt>{copy.rarityLabel}</dt> <dd className={styles.capital}>{version.rarity}</dd>
              </div>
            </dl>
          )}{" "}
          <QuickAdjustments
            version={version}
            activity={activity}
            outcome={changes.outcome?.kind === "adjusted" ? changes.outcome : null}
            problem={problem?.area === "adjust" ? problem : null}
            onAdjust={changes.onAdjust}
          />
        </div>
      }
      right={
        <aside className={styles.side} aria-label={copy.validationHeading}>
          {failure !== null && <RevisionNotice failure={failure} />} <Verdict version={version} />{" "}
          <PowerLine version={version} /> <Comparables version={version} />
        </aside>
      }
      bottom={
        <>
          <section className={cx(styles.section, styles.versions)} aria-labelledby="result-versions">
            <h2 id="result-versions" className={styles.sectionHeading}>
              {copy.versionsHeading}
            </h2>{" "}
            <div className={styles.sectionBody}>
              <VersionHistory
                labelledBy="result-versions"
                currentNumber={version.number}
                versions={changes.versions}
                activity={activity}
                outcome={changes.outcome?.kind === "restored" ? changes.outcome : null}
                problem={problem?.area === "restore" ? problem : null}
                onRestore={changes.onRestore}
                onReload={changes.onReloadVersions}
              />
            </div>
          </section>{" "}
          <section className={styles.section} aria-labelledby="result-design">
            <h2 id="result-design" className={styles.sectionHeading}>
              {copy.designHeading}
            </h2>{" "}
            <div className={styles.sectionBody}>
              <Row title={copy.intentHeading}>
                <TextOrMissing text={version.design_intent} missing={copy.noIntent} />
              </Row>{" "}
              <Row title={copy.rationaleHeading}>
                <TextOrMissing text={version.rationale} missing={copy.noRationale} />
              </Row>
              {version.design_notes.trim() !== "" && (
                <>
                  {" "}
                  <DesignNotes notes={version.design_notes} outdated={version.design_notes_outdated} />
                </>
              )}
            </div>
          </section>{" "}
          <Usage records={card.usage.text} />
        </>
      }
      under={
        <div className={styles.actions}>
          <a className={styles.action} href={`#/request/from/${card.id}`} aria-describedby="result-from-card-hint">
            <StarGlyph size={10} className={styles.actionStar} />
            {copy.requestFromCard}
          </a>{" "}
          <p id="result-from-card-hint" className={styles.actionHint}>
            {copy.requestFromCardHint}
          </p>{" "}
          <a className={styles.quietAction} href="#/request">
            {copy.newRequest}
          </a>
        </div>
      }
    />
  );
}

/** A pen, the mark of the edit action. */
function PenGlyph() {
  return (
    <svg className={styles.pen} width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
      <path
        d="M9.6 1.9 12.1 4.4 5 11.5 1.8 12.2 2.5 9Z M8.3 3.2 10.8 5.7"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** What the last change saved, said in one line where the card text is, and read out as it appears. */
function Outcome({ outcome }: { outcome: ChangeOutcome | null }) {
  const tone = outcome === null || outcome.kind === "unchanged" ? null : outcome.version.status;
  return (
    <p className={styles.outcome} role="status" data-tone={tone ?? undefined}>
      {outcome !== null && (
        <>
          {tone !== null ? (
            <StatusIcon tone={tone === "approved" ? "success" : "danger"} className={styles.outcomeIcon} />
          ) : (
            <StarGlyph size={8} className={styles.outcomeStar} />
          )}
          <span>{outcomeMessage(outcome)}</span>
        </>
      )}
    </p>
  );
}

function outcomeMessage(outcome: ChangeOutcome): string {
  if (outcome.kind === "unchanged") return copy.nothingChanged;
  const { number, status, validation } = outcome.version;
  const causes = validation.causes.length;
  if (outcome.kind === "edited") return copy.edited(number, status, causes);
  if (outcome.kind === "adjusted") return copy.adjusted(outcome.adjustment, number, status, causes);
  return copy.restored(outcome.from, number, status, causes);
}

/** One ruled row of a section: its name in the margin, its text beside it. */
function Row({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className={styles.row}>
      <h3 className={styles.rowTitle}>{title}</h3> <div className={styles.rowBody}>{children}</div>
    </div>
  );
}

/** The validation result: approved, or rejected with every cause (spec RN-14, RN-15). */
function Verdict({ version }: { version: CardVersion }) {
  const id = useId();
  const { validation } = version;
  const approved = version.status === "approved";
  return (
    <section className={styles.verdict} aria-labelledby={id} data-status={version.status}>
      <Rubric id={id}>{copy.validationHeading}</Rubric>{" "}
      <div className={cx(styles.verdictLine, toneStyles.tone)}>
        <StatusIcon tone={approved ? "success" : "danger"} />
        <p className={styles.verdictWord}>{approved ? copy.approved : copy.rejected}</p>
      </div>{" "}
      {approved ? (
        <>
          <p className={styles.quiet}>{copy.checksPassed(validation.checks_run.length)}</p>{" "}
          {validation.checks_run.length > 0 && (
            <ul className={styles.checks} aria-label={copy.checksRun}>
              {validation.checks_run.map((check) => (
                <li key={check}>{copy.checkName(check)} </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <>
          <p className={styles.quiet}>{copy.causesCount(validation.causes.length)}</p>{" "}
          {validation.causes.length > 0 && (
            <ul className={styles.causes}>
              {validation.causes.map((cause, index) => (
                <li key={`${cause.check}-${cause.code}-${index}`}>{cause.message} </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

/**
 * The power indicator as one line: the three states with the assessed one lit, said in words, then the reason; after
 * an edit it carries the possibly-outdated mark until a quick adjustment assesses it again (spec RN-23, CA-55).
 */
function PowerLine({ version }: { version: CardVersion }) {
  const id = useId();
  const indicator = version.power_indicator;
  const outdated = version.power_outdated;
  return (
    <section className={styles.power} aria-labelledby={id} data-outdated={outdated ? "true" : undefined}>
      <Rubric id={id}>{copy.powerHeading}</Rubric>{" "}
      {outdated && (
        <>
          <OutdatedMark hint={copy.powerOutdatedHint} />{" "}
        </>
      )}
      <p className={styles.scale}>
        <span className={styles.scaleSteps} aria-hidden="true">
          {POWER_SCALE.map((step) => (
            <span key={step} data-on={step === indicator ? "true" : "false"}>
              {step === indicator && <StarGlyph size={8} className={styles.scaleStar} />}
              {copy.powerScale[step]}
            </span>
          ))}
        </span>
        <VisuallyHidden>{copy.powerAssessed(copy.powerWords[indicator])}</VisuallyHidden>
      </p>{" "}
      <TextOrMissing text={version.power_justification} missing={copy.noJustification} className={styles.justification} />{" "}
      <p className={styles.quiet}>{copy.powerHint}</p>
    </section>
  );
}

/** The existing cards the text model compared the card against, with the role each played. */
function Comparables({ version }: { version: CardVersion }) {
  const id = useId();
  return (
    <section className={styles.compared} aria-labelledby={id}>
      <Rubric id={id}>{copy.comparablesHeading}</Rubric>{" "}
      {version.comparables.length > 0 ? (
        <ul className={styles.comparedList}>
          {version.comparables.map((comparable, index) => (
            <li key={`${comparable.oracle_id}-${index}`}>
              <span className={styles.comparedName}>{comparable.name}</span>{" "}
              {comparable.role !== "" && (
                <span className={styles.comparedRole}>
                  <StarGlyph size={7} className={styles.comparedStar} />
                  {comparable.role}
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.quiet}>{copy.noComparables}</p>
      )}
    </section>
  );
}

/** The design notes of a high-effort card (spec RN-53), marked when an edit may have left them behind. */
function DesignNotes({ notes, outdated }: { notes: string; outdated: boolean }) {
  return (
    <div className={styles.row} data-outdated={outdated ? "true" : undefined}>
      <h3 className={styles.rowTitle}>{copy.notesHeading}</h3>{" "}
      <div className={styles.rowBody}>
        {outdated && <OutdatedMark hint={copy.notesOutdatedHint} />}{" "}
        <p className={cx(styles.prose, styles.notes)}>{notes}</p>
      </div>
    </div>
  );
}

/** The mark of something an edit may have left behind: the notice tone as a small tracked word, then its reason. */
function OutdatedMark({ hint }: { hint: string }) {
  return (
    <p className={styles.outdated}>
      <StatusIcon tone="notice" className={styles.outdatedIcon} />
      {copy.outdated}
      <span className={styles.outdatedHint}> {hint}</span>
    </p>
  );
}

function TextOrMissing({ text, missing, className }: { text: string; missing: string; className?: string | undefined }) {
  if (text.trim() === "") return <p className={styles.quiet}>{missing}</p>;
  return <p className={cx(styles.prose, className)}>{text}</p>;
}

/**
 * A column name of the usage table: the full name, and a short one a phone shows in its place. The full name stays
 * the accessible name on every width; the short one is drawn only.
 */
function ColumnName({ full, short }: { full: string; short: string }) {
  return (
    <>
      <span className={styles.fullName}>{full}</span>
      <span className={styles.shortName} aria-hidden="true">
        {short}
      </span>
    </>
  );
}

/** The text usage of the card, one row per provider call (spec RN-09, CA-16). */
function Usage({ records }: { records: TextUsageRecord[] }) {
  const input = records.reduce((sum, record) => sum + record.input_tokens, 0);
  const output = records.reduce((sum, record) => sum + record.output_tokens, 0);
  const seconds = records.reduce((sum, record) => sum + record.seconds, 0);
  return (
    <section className={styles.section} aria-labelledby="result-usage">
      <h2 id="result-usage" className={styles.sectionHeading}>
        {copy.usageHeading}
      </h2>{" "}
      <div className={styles.sectionBody}>
        {records.length === 0 ? (
          <p className={styles.quiet}>{copy.noUsage}</p>
        ) : (
          <div className={styles.usageFrame}>
            <table className={styles.usageTable}>
              <thead>
                <tr>
                  <th scope="col">
                    <ColumnName full={copy.usageCall} short={copy.usageShort.call} />
                  </th>
                  <th scope="col">
                    <ColumnName full={copy.usageProviderModel} short={copy.usageShort.model} />
                  </th>
                  <th scope="col" className={styles.number}>
                    <ColumnName full={copy.usageInput} short={copy.usageShort.input} />
                  </th>
                  <th scope="col" className={styles.number}>
                    <ColumnName full={copy.usageOutput} short={copy.usageShort.output} />
                  </th>
                  <th scope="col" className={styles.number}>
                    <ColumnName full={copy.usageSeconds} short={copy.usageShort.seconds} />
                  </th>
                </tr>
              </thead>
              <tbody>
                {records.map((record, index) => (
                  <tr key={index} data-failed={record.outcome === "failed" ? "true" : undefined}>
                    <th scope="row" className={styles.callNumber}>
                      {String(index + 1).padStart(2, "0")}
                      {record.outcome === "failed" && <span className={styles.usageFailed}> {copy.usageFailed}</span>}{" "}
                    </th>
                    <td className={styles.usageModel}>
                      <span className={styles.provider}>{record.provider}</span>{" "}
                      <span className={styles.model}>{record.model}</span>{" "}
                    </td>
                    <td className={styles.number}>{COUNT_FORMAT.format(record.input_tokens)} </td>
                    <td className={styles.number}>{COUNT_FORMAT.format(record.output_tokens)} </td>
                    <td className={cx(styles.number, styles.seconds)}>{secondsOf(record.seconds)} </td>
                  </tr>
                ))}
              </tbody>
              {records.length > 1 && (
                <tfoot>
                  <tr>
                    <th scope="row" colSpan={2}>
                      {copy.usageTotal}{" "}
                    </th>
                    <td className={styles.number}>{COUNT_FORMAT.format(input)} </td>
                    <td className={styles.number}>{COUNT_FORMAT.format(output)} </td>
                    <td className={styles.number}>{secondsOf(seconds)} </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
