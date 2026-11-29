// Result screen view: the generated card as the center of a card page, its text in rules format beside it, the
// validation, power indicator and comparables around it, then the design and the text usage.
// Details: specs/spec.md, RN-09, RN-12–RN-15, RN-22, RN-48, RN-53 and "Screens" (Result); frontend/DESIGN.md, "The
// card presentation".
import { useId } from "react";
import type { ReactNode, RefObject } from "react";

import type { CardResponse, CardVersion, PowerIndicator, RevisionFailure, TextUsageRecord } from "../../api/types";
import { ChartCard } from "../../components/card/NightCard";
import { CardStage } from "../../components/CardStage";
import { CardText } from "../../components/CardText";
import { cx } from "../../components/classNames";
import { StarGlyph } from "../../components/Marks";
import { Screen, screenStyles } from "../../components/Screen";
import { StatusIcon, toneStyles } from "../../components/StatusIcon";
import { VisuallyHidden } from "../../components/VisuallyHidden";
import { resultCopy as copy } from "./copy";
import styles from "./ResultView.module.css";

/** What the Result screen shows: the card being read, the read that failed, or the card. */
export type ResultViewState =
  | { kind: "loading" }
  | { kind: "failed"; message: string }
  | { kind: "loaded"; card: CardResponse };

interface ResultViewProps {
  state: ResultViewState;
  headingRef?: RefObject<HTMLHeadingElement | null> | undefined;
  onReload: () => void;
}

const POWER_SCALE: PowerIndicator[] = ["too_weak", "in_range", "too_strong"];

const COUNT_FORMAT = new Intl.NumberFormat("en-US");

/** See spec RN-09: the seconds of a call are shown with one decimal. */
function secondsOf(value: number): string {
  return value.toFixed(1);
}

/** The Result screen for one state of its read. */
export function ResultView({ state, headingRef, onReload }: ResultViewProps) {
  return (
    <Screen>
      <h1 ref={headingRef} tabIndex={-1}>
        {copy.title}
      </h1>{" "}
      <p className={screenStyles.summary}>{copy.summary}</p>{" "}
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
      {state.kind === "loaded" && <CardResult card={state.card} />}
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

// The card holds the place it had on Request: its text on the left, the verdicts on the right, the design and the
// text usage along the bottom. The spaces between blocks keep words apart when the screen text is copied or read as
// one string.
function CardResult({ card }: { card: CardResponse }) {
  const version = card.current_version;
  const failure = version.revision_failure;
  return (
    <CardStage
      phase="result"
      card={
        // The card face repeats the words of the card text beside it, so only the text is read aloud.
        <div className={styles.figure} role="img" aria-label={`${copy.cardLabel}: ${version.name}`}>
          <ChartCard version={version} image={null} textHidden className={styles.face} />
        </div>
      }
      left={
        <div className={styles.text}>
          <CardText version={version} />{" "}
          {version.rarity !== "" && (
            <dl className={styles.facts}>
              <div>
                <dt>{copy.rarityLabel}</dt> <dd className={styles.capital}>{version.rarity}</dd>
              </div>
            </dl>
          )}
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

/** A small tracked heading led by its star, for the parts around the card. */
function Rubric({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className={styles.rubric}>
      <StarGlyph size={8} className={styles.rubricStar} />
      {children}
    </h2>
  );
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

/** The power indicator as one line: the three states with the assessed one lit, said in words, then the reason. */
function PowerLine({ version }: { version: CardVersion }) {
  const id = useId();
  const indicator = version.power_indicator;
  return (
    <section className={styles.power} aria-labelledby={id}>
      <Rubric id={id}>{copy.powerHeading}</Rubric>{" "}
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
        {outdated && (
          <p className={styles.outdated}>
            <StatusIcon tone="notice" className={styles.outdatedIcon} />
            {copy.notesOutdated}
            <span className={styles.outdatedHint}>
              {" "}
              {copy.notesOutdatedHint}
            </span>
          </p>
        )}{" "}
        <p className={cx(styles.prose, styles.notes)}>{notes}</p>
      </div>
    </div>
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
