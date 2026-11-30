// The connection test of the Status screen: the action, the wait, and one result row per text model tried.
// Details: specs/spec.md, RN-08, RN-49, CA-25, CA-76; specs/plan.md, section 6 (Connection test); frontend/DESIGN.md.
import type { ModelConnectionResult } from "../../api/types";
import { cx } from "../../components/classNames";
import { StarGlyph } from "../../components/Marks";
import { StatusIcon } from "../../components/StatusIcon";
import { VisuallyHidden } from "../../components/VisuallyHidden";
import { statusCopy as copy } from "./copy";
import styles from "./ConnectionTest.module.css";

/**
 * Where the connection test stands: not run, waiting for its answer, answered with one entry per model tried, or
 * refused as a whole (a setting to fix stops it before any call, `sent` false; or the application was not reached).
 */
export type ConnectionTestState =
  | { kind: "idle" }
  | { kind: "running" }
  | { kind: "done"; results: ModelConnectionResult[] }
  | { kind: "failed"; message: string; setting: string | null; sent: boolean };

const SECONDS_FORMAT = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** The action and its outcome; the outcome is a live region, so the wait and each answer are announced. */
export function ConnectionTest({ state, onTest }: { state: ConnectionTestState; onTest: () => void }) {
  const running = state.kind === "running";
  return (
    <div className={styles.connection}>
      <p className={styles.intro}>{copy.connectionIntro}</p>
      {/* aria-disabled keeps the focus on the button during the wait, where disabled would drop it to the page. */}
      <button
        type="button"
        className={styles.test}
        aria-disabled={running || undefined}
        onClick={() => {
          if (!running) onTest();
        }}
      >
        <StarGlyph size={10} className={styles.testStar} />
        {running ? copy.testingConnection : copy.testConnection}
      </button>
      <div className={styles.outcome} aria-live="polite">
        {state.kind === "running" && (
          <p className={styles.running}>
            <span className={styles.signal} aria-hidden="true" />
            <span>{copy.connectionRunning}</span>
          </p>
        )}
        {state.kind === "done" && <Results results={state.results} />}
        {state.kind === "failed" && (
          <p className={styles.refusal}>
            <StatusIcon tone="danger" className={styles.icon} />
            <span className={styles.body}>
              <span className={styles.message}>{state.message}</span>
              {state.setting !== null && <SettingToFix setting={state.setting} />}
              {!state.sent && <span className={styles.note}>{copy.connectionNotSent}</span>}
            </span>
          </p>
        )}
      </div>
    </div>
  );
}

/** The tally in the serif, then the ruled rows: each model with its answer time or its cause and setting to fix. */
function Results({ results }: { results: ModelConnectionResult[] }) {
  const answered = results.filter((result) => result.ok).length;
  return (
    <>
      <p className={cx(styles.tally, answered < results.length && styles.tallyFailed)}>
        {copy.connectionAnswered(answered, results.length)}
      </p>
      <ul className={styles.results}>
        {results.map((result) => (
          <li key={result.setting} className={styles.result} data-ok={result.ok ? "true" : "false"}>
            <StatusIcon tone={result.ok ? "success" : "danger"} className={styles.icon} />
            <span className={styles.body}>
              <span className={styles.role}>{copy.connectionModelNames[result.setting] ?? result.setting}</span>
              <code className={styles.model}>{result.model}</code>
              {!result.ok && (
                <>
                  <span className={styles.message}>{result.message ?? copy.connectionFailed}</span>
                  {result.setting_to_fix !== null && <SettingToFix setting={result.setting_to_fix} />}
                </>
              )}
            </span>
            {result.ok && <Seconds seconds={result.seconds} />}
          </li>
        ))}
      </ul>
    </>
  );
}

/** The answer time as an instrument reading; read out as words. */
function Seconds({ seconds }: { seconds: number }) {
  const value = SECONDS_FORMAT.format(seconds);
  return (
    <span className={styles.time}>
      <span className={styles.answered}>{copy.connectionOk}</span>
      <span className={styles.figure} aria-hidden="true">
        {copy.connectionSeconds(value)}
      </span>
      <VisuallyHidden>{copy.connectionSecondsLabel(value)}</VisuallyHidden>
    </span>
  );
}

/** The name of the setting to fix; only the name, never a value. */
function SettingToFix({ setting }: { setting: string }) {
  return (
    <span className={styles.fix}>
      <span className={styles.fixLabel}>{copy.settingToFix}</span> <code className={styles.setting}>{setting}</code>
    </span>
  );
}
