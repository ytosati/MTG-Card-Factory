// Status screen view: providers, models, key presence, settings to fix, the connection test, database readiness
// and data sources.
// Details: specs/spec.md, RN-01, RN-05, RN-08, CA-08, CA-25, CA-77 and "Screens" (Status); frontend/DESIGN.md.
import { useId } from "react";
import type { ReactNode, RefObject } from "react";

import type { SettingIssue, SourceInfo, StatusResponse } from "../../api/types";
import { cx } from "../../components/classNames";
import { StarGlyph } from "../../components/Marks";
import { Screen, screenStyles } from "../../components/Screen";
import { StatusIcon } from "../../components/StatusIcon";
import { ConnectionTest } from "./ConnectionTest";
import type { ConnectionTestState } from "./ConnectionTest";
import { statusCopy as copy } from "./copy";
import styles from "./StatusView.module.css";

/** What the Status screen shows: the status being read, the read that failed, or the status. */
export type StatusViewState =
  | { kind: "loading" }
  | { kind: "error"; message: string; setting: string | null }
  | { kind: "ready"; status: StatusResponse };

interface StatusViewProps {
  state: StatusViewState;
  headingRef?: RefObject<HTMLHeadingElement | null> | undefined;
  onReload: () => void;
  /** The connection test, shown with the readouts once the status is known. */
  connection: ConnectionTestState;
  onTestConnection: () => void;
}

/** The settings item that names the configuration file itself when it cannot be read (spec CA-77). */
const CONFIGURATION_FILE = ".env";

/** The setting that holds the text key; only its name is ever shown, never a value. */
const TEXT_KEY_SETTING = "LLM_API_KEY";

// dateStyle and timeStyle cannot be combined with timeZoneName, so the parts are listed one by one.
const DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});

const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T/;

function providerName(provider: string | null): string | null {
  if (provider === null) return null;
  return copy.providerNames[provider] ?? provider;
}

/**
 * The Status screen for one state of its read. The heading keeps its place in every state, so the focus it
 * holds survives the end of a read; the readouts take the right-hand column once the status is known.
 */
export function StatusView({ state, headingRef, onReload, connection, onTestConnection }: StatusViewProps) {
  const ready = state.kind === "ready";
  return (
    <Screen>
      <div className={cx(styles.layout, ready && styles.layoutSplit)}>
        <div className={styles.intro}>
          <h1 ref={headingRef} tabIndex={-1}>
            {copy.title}
          </h1>
          <p className={cx(screenStyles.summary, styles.summary)}>{copy.summary}</p>
          {state.kind === "loading" && (
            <p className={styles.loading} role="status">
              {copy.loading}
            </p>
          )}
          {state.kind === "error" && (
            <div className={cx(screenStyles.errorPanel, styles.error)}>
              <div className={styles.alert} role="alert">
                <StatusIcon tone="danger" />
                <div className={styles.alertBody}>
                  <p>{state.message}</p>
                  {state.setting !== null && (
                    <p>
                      {copy.settingLabel} <code>{state.setting}</code>
                    </p>
                  )}
                </div>
              </div>
              <button type="button" onClick={onReload}>
                {copy.tryAgain}
              </button>
            </div>
          )}
          {state.kind === "ready" && <Verdict status={state.status} onCheckAgain={onReload} />}
        </div>
        {state.kind === "ready" && (
          <Readouts status={state.status} connection={connection} onTestConnection={onTestConnection} />
        )}
      </div>
    </Screen>
  );
}

function settingsToFix(status: StatusResponse): SettingIssue[] {
  return status.settings.filter((item) => item.code === "config_invalid");
}

/** The count of settings to fix, marked by its tone, and the action that reads the status again. */
function Verdict({ status, onCheckAgain }: { status: StatusResponse; onCheckAgain: () => void }) {
  const count = settingsToFix(status).length;
  return (
    <>
      <p className={cx(styles.verdict, count > 0 && styles.verdictToFix)}>
        {count > 0 ? <StatusIcon tone="danger" /> : <StarGlyph size={10} className={styles.verdictStar} />}
        <span>{copy.settingsSummary(count)}</span>
      </p>
      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={onCheckAgain}>
          <StarGlyph size={10} className={styles.primaryStar} />
          {copy.checkAgain}
        </button>
      </div>
    </>
  );
}

/** The ruled readouts: settings to fix, configuration, connection test, reference database and ignored settings. */
function Readouts({
  status,
  connection,
  onTestConnection,
}: {
  status: StatusResponse;
  connection: ConnectionTestState;
  onTestConnection: () => void;
}) {
  const toFix = settingsToFix(status);
  const ignored = status.settings.filter((item) => item.code === "ignored");
  const invalid = new Set(toFix.map((item) => item.setting));
  // An unreadable file leaves every value empty; showing them as unset would point at the wrong fix.
  const fileUnreadable = invalid.has(CONFIGURATION_FILE);

  return (
    <div className={styles.readouts}>
      {toFix.length > 0 && (
        <Section id="status-settings-to-fix" title={copy.settingsToFixHeading} tone="danger">
          <SettingList items={toFix} variant="to-fix" />
          <p className={styles.hint}>{copy.settingsToFixHint}</p>
        </Section>
      )}

      <Section id="status-configuration" title={copy.configurationHeading}>
        {fileUnreadable ? (
          <p className={styles.issue}>
            <StatusIcon tone="danger" className={styles.issueIcon} />
            <span className={styles.issueBody}>
              <code className={styles.setting}>{CONFIGURATION_FILE}</code>
              <span>{copy.fileUnreadable}</span>
            </span>
          </p>
        ) : (
          <>
            <ConfigurationFields status={status} invalid={invalid} />
            {!status.text_key_configured && !invalid.has(TEXT_KEY_SETTING) && (
              <p className={styles.hint}>
                {copy.noTextKeyBefore} <code>{TEXT_KEY_SETTING}</code> {copy.noTextKeyAfter}
              </p>
            )}
          </>
        )}
        {status.next_start_port !== null && (
          <p className={cx(styles.issue, styles.issueNotice)}>
            <StatusIcon tone="notice" className={styles.issueIcon} />
            <span>{copy.nextStartPort(status.next_start_port)}</span>
          </p>
        )}
      </Section>

      <Section id="status-connection" title={copy.connectionHeading}>
        <ConnectionTest state={connection} onTest={onTestConnection} />
      </Section>

      <Database ready={status.database_ready} sources={status.sources} />

      {ignored.length > 0 && (
        <Section id="status-ignored-settings" title={copy.ignoredHeading}>
          <SettingList items={ignored} variant="ignored" />
        </Section>
      )}
    </div>
  );
}

/** A readout: its name in the margin, in small tracked capitals, and its rows beside it. */
function Section({ id, title, tone, children }: { id: string; title: string; tone?: "danger"; children: ReactNode }) {
  return (
    <section className={cx(styles.section, tone === "danger" && styles.sectionDanger)} aria-labelledby={id}>
      <h2 id={id} className={styles.sectionHeading}>
        <StarGlyph size={8} className={styles.sectionStar} />
        {title}
      </h2>
      <div className={styles.sectionBody}>{children}</div>
    </section>
  );
}

function ConfigurationFields({ status, invalid }: { status: StatusResponse; invalid: Set<string> }) {
  return (
    <dl className={styles.facts}>
      <Field label={copy.textProvider} value={providerName(status.text_provider)} invalid={invalid.has("LLM_PROVIDER")} />
      <Field label={copy.textModel} value={status.text_model} invalid={invalid.has("LLM_MODEL")} mono />
      <Field
        label={copy.textModelFast}
        value={status.text_model_fast}
        invalid={invalid.has("LLM_MODEL_FAST")}
        unset={copy.textModelFastUnset}
        mono
      />
      <div className={styles.fact}>
        <dt>{copy.textKeyConfigured}</dt>
        <dd>
          <span className={styles.answer} data-yes={status.text_key_configured ? "true" : "false"}>
            {status.text_key_configured ? (
              <StarGlyph size={10} className={styles.answerStar} />
            ) : (
              <span className={styles.answerRing} aria-hidden="true" />
            )}
            {status.text_key_configured ? copy.yes : copy.no}
          </span>
        </dd>
      </div>
      <Field label={copy.imageProvider} value={providerName(status.image_provider)} invalid={invalid.has("IMAGE_PROVIDER")} />
      <Field label={copy.imageModel} value={status.image_model} invalid={invalid.has("IMAGE_MODEL")} mono />
    </dl>
  );
}

/** Database readiness and, for each source, its origin, publication date and download date (spec RN-01, CA-08). */
function Database({ ready, sources }: { ready: boolean; sources: SourceInfo[] }) {
  const sourcesLabelId = useId();
  return (
    <Section id="status-database" title={copy.databaseHeading}>
      {ready ? (
        <p className={cx(styles.readiness, styles.readinessReady)}>
          <StatusIcon tone="success" className={styles.readinessIcon} />
          <span>{copy.databaseReady}</span>
        </p>
      ) : (
        <p className={cx(styles.readiness, styles.readinessMissing)}>
          <StatusIcon tone="notice" className={styles.readinessIcon} />
          <span>
            {copy.databaseMissingBefore} <a href="#/setup">{copy.databaseMissingLink}</a> {copy.databaseMissingAfter}
          </span>
        </p>
      )}
      {sources.length > 0 ? (
        <>
          <p id={sourcesLabelId} className={styles.subhead}>
            {copy.dataSources}
          </p>
          <ul className={styles.sources} aria-labelledby={sourcesLabelId}>
            {sources.map((source, index) => (
              <li key={`${source.source}-${index}`} className={styles.source}>
                <h3 className={styles.sourceName}>{copy.sourceNames[source.source] ?? source.source}</h3>
                <dl className={cx(styles.facts, styles.sourceFacts)}>
                  <div className={styles.fact}>
                    <dt>{copy.origin}</dt>
                    <dd className={styles.url}>{source.url}</dd>
                  </div>
                  <div className={styles.fact}>
                    <dt>{copy.published}</dt>
                    <dd>
                      <DateValue iso={source.published_at} />
                    </dd>
                  </div>
                  <div className={styles.fact}>
                    <dt>{copy.downloaded}</dt>
                    <dd>
                      <DateValue iso={source.downloaded_at} />
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </>
      ) : (
        ready && <p className={styles.hint}>{copy.noSources}</p>
      )}
    </Section>
  );
}

/** A date from the response, formatted for people; a value that is not a date reads "Unknown". */
function DateValue({ iso }: { iso: string }) {
  const time = ISO_DATE_TIME.test(iso) ? Date.parse(iso) : Number.NaN;
  if (Number.isNaN(time)) return <span>{copy.unknownDate}</span>;
  return <time dateTime={iso}>{DATE_FORMAT.format(time)}</time>;
}

/** A configuration value; a value whose setting must be fixed says so instead of looking merely unset. */
function Field({
  label,
  value,
  invalid,
  unset = copy.notSet,
  mono = false,
}: {
  label: string;
  value: string | null;
  invalid: boolean;
  /** What an unset value reads as; "Not set" unless the setting has a meaning of its own when empty. */
  unset?: string;
  mono?: boolean;
}) {
  if (invalid && value === null) {
    return (
      <div className={styles.fact}>
        <dt>{label}</dt>
        <dd className={styles.valueDanger}>{copy.invalid}</dd>
      </div>
    );
  }
  return (
    <div className={styles.fact}>
      <dt>{label}</dt>
      <dd className={cx(value === null && styles.valueUnset, mono && value !== null && styles.mono)}>
        {value ?? unset}
        {invalid && <span className={styles.valueDanger}> ({copy.invalid})</span>}
      </dd>
    </div>
  );
}

function SettingList({ items, variant }: { items: SettingIssue[]; variant: "to-fix" | "ignored" }) {
  const toFix = variant === "to-fix";
  return (
    <ul className={cx(styles.settings, !toFix && styles.settingsIgnored)}>
      {items.map((item, index) => (
        <li key={`${item.setting}-${index}`} className={styles.issue}>
          {toFix ? (
            <StatusIcon tone="danger" className={styles.issueIcon} />
          ) : (
            <span className={styles.ignoredMark} aria-hidden="true" />
          )}
          <span className={styles.issueBody}>
            <code className={styles.setting}>{item.setting}</code> <span>{item.message}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
