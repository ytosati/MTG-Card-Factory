// Request screen view: the card to come held at the centre of the stage, the request written round it, and the card
// forged in the same place while the generation runs. Details: specs/spec.md, RN-11, RN-49, RN-53 to RN-56, CA-26,
// CA-80 and "Screens" (Request); frontend/DESIGN.md, "Forms" and "The card presentation".
import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent, ReactNode, RefObject } from "react";

import type { ColorLetter, GenerationEffort, JobResponse, PowerLevel } from "../../api/types";
import { ChartInProgress, OutlineCard } from "../../components/card/NightCard";
import { CardStage } from "../../components/CardStage";
import { cx } from "../../components/classNames";
import { ManaPick } from "../../components/mana/ManaPick";
import { ManaSymbol } from "../../components/mana/ManaSymbol";
import type { ManaColor } from "../../components/mana/manaSymbols";
import { Orbit, StarGlyph } from "../../components/Marks";
import { ProgressBar, progressOf, progressStyles } from "../../components/ProgressBar";
import { Screen, screenStyles } from "../../components/Screen";
import { StatusIcon, toneStyles } from "../../components/StatusIcon";
import { StepConstellation } from "../../components/StepConstellation";
import { motionOffAt } from "../../hooks/useMotionOff";
import { useStarfieldWarp } from "../../hooks/useStarfieldWarp";
import { requestCopy as copy } from "./copy";
import type { CardLanguage, GenerationStep, RequestField } from "./copy";
import styles from "./RequestView.module.css";

export type RequestFieldErrors = Partial<Record<RequestField, string>>;

/** A failure of the generation, with the setting to check when there is one. */
export interface RequestProblem {
  message: string;
  setting: string | null;
  /** The provider refused the request; the person is offered to edit it (RN-56). */
  refused?: boolean | undefined;
}

/** The advanced options as typed; an empty value is no choice (RN-54). */
export interface AdvancedOptions {
  types: string[];
  supertypes: string[];
  subtypes: string;
  manaValue: string;
  power: string;
  toughness: string;
  startingLoyalty: string;
}

export const NO_ADVANCED_OPTIONS: AdvancedOptions = {
  types: [],
  supertypes: [],
  subtypes: "",
  manaValue: "",
  power: "",
  toughness: "",
  startingLoyalty: "",
};

/** The fields the request does not send yet: working only when given (wired by later tasks). */
export interface GenerationControls {
  language: CardLanguage;
  advanced: AdvancedOptions;
  onLanguageChange: (language: CardLanguage) => void;
  onAdvancedChange: (advanced: AdvancedOptions) => void;
}

/** See spec RN-11: counted in Unicode characters, as the backend counts them. */
export const IDEA_MAX_CHARACTERS = 1_000;

export const FIELD_ORDER: RequestField[] = ["idea", "color_identity", "power_level", "generation_effort"];

/** When the forging card reaches each of its drawn stages, while the job does not say which step runs. */
const FORGING_STAGES_MS = [0, 700, 2_200, 9_000] as const;

const EFFORT_ORDER: GenerationEffort[] = ["low", "medium", "high"];

interface RequestViewProps {
  idea: string;
  colors: ColorLetter[];
  colorless: boolean;
  power: PowerLevel | null;
  effort: GenerationEffort | null;
  errors: RequestFieldErrors;
  /** The named fields were refused by the server, not found missing here. */
  refusedByServer: boolean;
  /** The request is being sent or followed; the fields are locked. */
  busy: boolean;
  sending: boolean;
  /** The progress of the generation being followed, or null. */
  progress: ReactNode;
  /** The running step as an index of the steps, when it is known; the forging card follows it (RN-55). */
  forgingStep?: number | undefined;
  failure: RequestProblem | null;
  /** Card language and advanced options; shown disabled, as coming soon, when absent. */
  controls?: GenerationControls | undefined;
  formRef?: RefObject<HTMLFormElement | null> | undefined;
  onIdeaChange: (idea: string) => void;
  onToggleColor: (letter: ColorLetter) => void;
  onToggleColorless: () => void;
  onPowerChange: (power: PowerLevel) => void;
  onEffortChange: (effort: GenerationEffort) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function characterCount(text: string): number {
  return [...text].length;
}

/** The colors of the card to come, as the night card draws them; colorless is its own tint. */
function cardColorsOf(colors: ColorLetter[], colorless: boolean): ManaColor[] {
  if (colorless) return ["C"];
  return copy.colors.map((color) => color.letter).filter((letter) => colors.includes(letter));
}

/**
 * The drawn stage of the forging card. A known step is used as it is; otherwise the card moves on by itself: the
 * frame, then the sky of the art window, then the runes, then the shimmer of a card being checked.
 */
function useForgingStage(busy: boolean, known: number | undefined): number {
  const [stage, setStage] = useState(0);
  useEffect(() => {
    if (!busy || known !== undefined) return undefined;
    setStage(0);
    const timers = FORGING_STAGES_MS.slice(1).map((at, index) => window.setTimeout(() => setStage(index + 1), at));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [busy, known]);
  return known ?? stage;
}

/** Scrolls a field into view (smoothly unless motion is off) and puts the focus in it, to edit a refused idea. */
function bringIntoView(field: HTMLElement | null) {
  if (field === null) return;
  // Not every environment can scroll an element (the test DOM cannot); focusing still works there.
  if (typeof field.scrollIntoView === "function") {
    field.scrollIntoView({ behavior: motionOffAt(field) ? "auto" : "smooth", block: "center" });
  }
  field.focus({ preventScroll: true });
}

/** The Request screen form. Nothing is chosen when it opens (see spec CA-26). */
export function RequestView(props: RequestViewProps) {
  const { idea, colors, colorless, power, effort, errors, refusedByServer, busy, sending, progress, failure, controls, formRef } =
    props;
  const ids = useId();
  const ideaRef = useRef<HTMLTextAreaElement>(null);
  const fieldId = (name: RequestField) => `${ids}-${name}`;
  const ideaLength = characterCount(idea);
  const named = FIELD_ORDER.filter((name) => errors[name] !== undefined);
  const describedBy = (name: RequestField, ...extra: string[]) =>
    [...extra, ...(errors[name] !== undefined ? [`${fieldId(name)}-error`] : [])].join(" ") || undefined;
  const panelClass = (name: RequestField) => cx(styles.panel, errors[name] !== undefined && styles.panelInvalid);
  const cardColors = cardColorsOf(colors, colorless);
  const stage = useForgingStage(busy, props.forgingStep);
  const stageCount = props.forgingStep !== undefined ? copy.steps.length : FORGING_STAGES_MS.length;
  useStarfieldWarp(busy);

  const left = (
    <div className={styles.swap}>
      <fieldset className={styles.fields} disabled={busy} data-away={busy ? "true" : "false"}>
        <div className={panelClass("idea")}>
          <div className={styles.panelHead}>
            <label className={styles.rubric} htmlFor={fieldId("idea")}>
              <StarGlyph size={8} className={styles.rubricStar} />
              {copy.fieldLabels.idea}
            </label>
            <p className={styles.note}>{copy.required}</p>
          </div>
          <textarea
            ref={ideaRef}
            id={fieldId("idea")}
            data-field="idea"
            className={styles.idea}
            rows={4}
            value={idea}
            placeholder={copy.ideaPlaceholder}
            disabled={busy}
            aria-required="true"
            aria-invalid={errors.idea !== undefined || undefined}
            aria-describedby={describedBy("idea", `${fieldId("idea")}-count`)}
            // No maxLength: the browser counts UTF-16 units, so it would cut ideas the backend accepts.
            onChange={(event) => props.onIdeaChange(event.target.value)}
          />
          <div className={styles.fieldFoot}>
            <FieldError id={`${fieldId("idea")}-error`} message={errors.idea} />
            <p id={`${fieldId("idea")}-count`} className={cx(styles.count, ideaLength > IDEA_MAX_CHARACTERS && styles.countOver)}>
              {copy.characterCount(ideaLength, IDEA_MAX_CHARACTERS)}
            </p>
          </div>
        </div>

        <fieldset
          className={panelClass("power_level")}
          aria-labelledby={`${fieldId("power_level")}-label`}
          aria-describedby={describedBy("power_level")}
        >
          <div className={styles.panelHead}>
            <p id={`${fieldId("power_level")}-label`} className={styles.rubric}>
              <StarGlyph size={8} className={styles.rubricStar} />
              {copy.fieldLabels.power_level}
            </p>
            <p className={styles.note}>{copy.required}</p>
          </div>
          <div className={styles.legend}>
            {copy.powerLevels.map((level, index) => (
              <Choice
                key={level.value}
                name={`${ids}-power`}
                value={level.value}
                label={level.name}
                meaning={level.meaning}
                meaningId={`${ids}-power-${level.value}`}
                checked={power === level.value}
                dataField={index === 0 ? "power_level" : undefined}
                onChange={() => props.onPowerChange(level.value)}
              />
            ))}
          </div>
          <FieldError id={`${fieldId("power_level")}-error`} message={errors.power_level} />
        </fieldset>

        <EffortGroup
          id={fieldId("generation_effort")}
          effort={effort}
          error={errors.generation_effort}
          className={panelClass("generation_effort")}
          onChange={props.onEffortChange}
        />
      </fieldset>
      {busy && <RequestReadout idea={idea} colors={colors} colorless={colorless} power={power} effort={effort} />}
    </div>
  );

  const right = (
    <div className={styles.swap}>
      <fieldset className={styles.fields} disabled={busy} data-away={busy ? "true" : "false"}>
        <fieldset
          className={panelClass("color_identity")}
          aria-labelledby={`${fieldId("color_identity")}-label`}
          aria-describedby={describedBy("color_identity", `${fieldId("color_identity")}-hint`)}
        >
          <div className={styles.panelHead}>
            <p id={`${fieldId("color_identity")}-label`} className={styles.rubric}>
              <StarGlyph size={8} className={styles.rubricStar} />
              {copy.fieldLabels.color_identity}
            </p>
            <p className={styles.note}>{copy.required}</p>
          </div>
          <div className={styles.colors}>
            <div className={styles.five}>
              {copy.colors.map((color, index) => (
                <ManaPick
                  key={color.letter}
                  letter={color.letter}
                  label={color.name}
                  checked={colors.includes(color.letter)}
                  dataField={index === 0 ? "color_identity" : undefined}
                  onChange={() => props.onToggleColor(color.letter)}
                />
              ))}
            </div>
            <span className={styles.or} aria-hidden="true">
              {copy.or}
            </span>
            <ManaPick letter="C" label={copy.colorless} checked={colorless} onChange={props.onToggleColorless} />
          </div>
          <p id={`${fieldId("color_identity")}-hint`} className={styles.hint}>
            {copy.colorHint}
          </p>
          <FieldError id={`${fieldId("color_identity")}-error`} message={errors.color_identity} />
        </fieldset>

        <div className={styles.pair}>
          <KindGroup />
          <LanguageGroup controls={controls} />
        </div>

        <ArtGroup />
      </fieldset>
      {busy && (
        <div className={styles.forge}>
          <p className={styles.forgeRubric}>
            <StarGlyph size={8} className={styles.forgeStar} />
            {copy.generatingRubric}
          </p>
          {sending && (
            <p role="status" className={styles.sending}>
              {copy.sending}
            </p>
          )}
          {progress}
        </div>
      )}
    </div>
  );

  const bottom = (
    <div className={styles.bottomRow} data-away={busy ? "true" : "false"}>
      <BaseCardGroup />
      <AdvancedSection controls={controls} locked={busy} />
    </div>
  );

  const under = (
    <>
      {busy && (
        <div className={styles.running} aria-hidden="true">
          <span className={styles.runningName}>{copy.forgingTitle}</span>
          <span className={styles.runningLine}>
            <span style={{ transform: `scaleX(${Math.min(stage + 1, stageCount) / stageCount})` }} />
          </span>
        </div>
      )}
      <button type="submit" className={styles.generate} aria-disabled={busy || undefined}>
        <StarGlyph size={10} className={styles.generateStar} />
        {copy.generate}
      </button>
      {named.length > 0 && (
        <div className={cx(styles.problem, toneStyles.tone)} role="alert">
          <StatusIcon tone="danger" />
          <p>
            {refusedByServer ? copy.refusedPrefix : copy.missingPrefix}
            {named.map((name) => copy.fieldLabels[name]).join(", ")}.
          </p>
        </div>
      )}
      {failure !== null && <FailureNotice problem={failure} onEdit={() => bringIntoView(ideaRef.current)} />}
    </>
  );

  return (
    <Screen>
      <h1 tabIndex={-1}>{copy.title}</h1>
      <p className={screenStyles.summary}>{copy.summary}</p>
      <form ref={formRef} className={styles.form} noValidate onSubmit={props.onSubmit}>
        <CardStage
          phase={busy ? "generating" : "compose"}
          card={
            <div className={styles.cardWrap} data-glow={busy ? "true" : "false"}>
              {busy ? (
                <ChartInProgress step={stage} colors={cardColors.filter((color) => color !== "C")} />
              ) : (
                <OutlineCard colors={cardColors} idea={idea} untitled={copy.untitled} noIdea={copy.noIdea} />
              )}
            </div>
          }
          left={left}
          right={right}
          bottom={bottom}
          under={under}
        />
      </form>
    </Screen>
  );
}

interface ChoiceProps {
  name: string;
  value: string;
  label: string;
  /** The one-line meaning, shown under the name and read as its description. */
  meaning?: string | undefined;
  meaningId?: string | undefined;
  /** A small drawn mark after the name, such as the effort's stars. */
  mark?: ReactNode;
  checked: boolean;
  dataField?: string | undefined;
  /** Absent for a choice that cannot be made yet. */
  onChange?: (() => void) | undefined;
}

/** One option of a choice of one: the orbit mark, the name and its meaning, all one target to click. */
function Choice({ name, value, label, meaning, meaningId, mark, checked, dataField, onChange }: ChoiceProps) {
  const nameId = useId();
  return (
    <div className={styles.option} data-checked={checked ? "true" : "false"}>
      <label className={styles.choice}>
        <input
          className={styles.srOnly}
          type="radio"
          name={name}
          value={value}
          data-field={dataField}
          checked={checked}
          readOnly={onChange === undefined}
          // Named by its name alone, so the meaning inside the label is read once, as the description.
          aria-labelledby={meaning !== undefined ? nameId : undefined}
          aria-describedby={meaning !== undefined ? meaningId : undefined}
          onChange={onChange}
        />
        <Orbit checked={checked} className={styles.orbit} />
        <span className={styles.choiceText}>
          <span className={styles.choiceHead}>
            <span id={nameId} className={styles.choiceName}>
              {label}
            </span>
            {mark}
          </span>
          {meaning !== undefined && (
            <span id={meaningId} className={styles.meaning}>
              {meaning}
            </span>
          )}
        </span>
      </label>
    </div>
  );
}

interface GroupProps {
  title: string;
  /** The group cannot be used yet: its controls are disabled and a quiet note says so. */
  soon?: boolean;
  describedBy?: string | undefined;
  className?: string | undefined;
  children: ReactNode;
}

/** A group of choices with its rubric; a group coming soon is a disabled fieldset with its note. */
function Group({ title, soon = false, describedBy, className, children }: GroupProps) {
  const id = useId();
  return (
    <fieldset
      className={cx(styles.panel, className)}
      disabled={soon || undefined}
      data-soon={soon ? "true" : undefined}
      aria-labelledby={`${id}-label`}
      aria-describedby={[soon ? `${id}-soon` : "", describedBy ?? ""].join(" ").trim() || undefined}
    >
      <div className={styles.panelHead}>
        <p id={`${id}-label`} className={styles.rubric}>
          <StarGlyph size={8} className={styles.rubricStar} />
          {title}
        </p>
        {soon && (
          <p id={`${id}-soon`} className={styles.soon}>
            {copy.soon}
          </p>
        )}
      </div>
      {children}
    </fieldset>
  );
}

interface EffortGroupProps {
  id: string;
  effort: GenerationEffort | null;
  error: string | undefined;
  className: string;
  onChange: (effort: GenerationEffort) => void;
}

/** Generation effort (RN-53): required, each level with its stars and its line of result and cost. */
function EffortGroup({ id, effort, error, className, onChange }: EffortGroupProps) {
  const ids = useId();
  return (
    <fieldset
      className={className}
      aria-labelledby={`${id}-label`}
      aria-describedby={error !== undefined ? `${id}-error` : undefined}
    >
      <div className={styles.panelHead}>
        <p id={`${id}-label`} className={styles.rubric}>
          <StarGlyph size={8} className={styles.rubricStar} />
          {copy.effortLabel}
        </p>
        <p className={styles.note}>{copy.required}</p>
      </div>
      <div className={styles.legend}>
        {copy.efforts.map((entry, index) => (
          <Choice
            key={entry.value}
            name={`${ids}-effort`}
            value={entry.value}
            label={entry.name}
            meaning={entry.meaning}
            meaningId={`${ids}-effort-${entry.value}`}
            mark={<EffortStars level={index} />}
            checked={effort === entry.value}
            dataField={index === 0 ? "generation_effort" : undefined}
            onChange={() => onChange(entry.value)}
          />
        ))}
      </div>
      <FieldError id={`${id}-error`} message={error} />
    </fieldset>
  );
}

/** The effort as one to three lit stars of three after its name: how many related cards it weighs. */
function EffortStars({ level }: { level: number }) {
  return (
    <span className={styles.meter} aria-hidden="true">
      {EFFORT_ORDER.map((entry, index) => (
        <span key={entry} data-on={index <= level ? "true" : "false"}>
          <StarGlyph size={9} />
        </span>
      ))}
    </span>
  );
}

/** The card language (RN-30); disabled, at English, until the request carries it. */
function LanguageGroup({ controls }: { controls: GenerationControls | undefined }) {
  const ids = useId();
  const language = controls?.language ?? "en";
  return (
    <Group title={copy.languageLabel} soon={controls === undefined} describedBy={`${ids}-hint`}>
      <div className={cx(styles.choices, styles.choicesStacked)}>
        {copy.languages.map((entry) => (
          <Choice
            key={entry.value}
            name={`${ids}-language`}
            value={entry.value}
            label={entry.name}
            checked={language === entry.value}
            onChange={controls !== undefined ? () => controls.onLanguageChange(entry.value) : undefined}
          />
        ))}
      </div>
      <p id={`${ids}-hint`} className={styles.hint}>
        {copy.languageHint}
      </p>
    </Group>
  );
}

/** A new card or a custom art version of an existing one (RN-59); a new card until the other kind arrives. */
function KindGroup() {
  const ids = useId();
  return (
    <Group title={copy.kindLabel} soon>
      <div className={cx(styles.choices, styles.choicesStacked)}>
        {copy.kinds.map((entry, index) => (
          <Choice key={entry.value} name={`${ids}-kind`} value={entry.value} label={entry.name} checked={index === 0} />
        ))}
      </div>
    </Group>
  );
}

/**
 * The art of the card: none, generated with added instructions and a reference image, or uploaded. The fields of
 * generated art show only while generated art is chosen; until the request carries art, it stays at none.
 */
function ArtGroup() {
  const ids = useId();
  const art = copy.arts[0]!.value;
  return (
    <Group title={copy.artLabel} soon>
      <div className={styles.choices}>
        {copy.arts.map((entry) => (
          <Choice key={entry.value} name={`${ids}-art`} value={entry.value} label={entry.name} checked={entry.value === art} />
        ))}
      </div>
      {art === "generated" && (
        <div className={styles.artDetails}>
          <div className={styles.inputField}>
            <label className={styles.label} htmlFor={`${ids}-instructions`}>
              {copy.artDescriptionLabel}
            </label>
            <input id={`${ids}-instructions`} className={styles.input} type="text" aria-describedby={`${ids}-instructions-hint`} />
            <p id={`${ids}-instructions-hint`} className={styles.hint}>
              {copy.artDescriptionHint}
            </p>
          </div>
          <div className={styles.inputField}>
            <label className={styles.label} htmlFor={`${ids}-reference`}>
              {copy.referenceLabel}
            </label>
            <label className={styles.filePick}>
              <input id={`${ids}-reference`} className={styles.srOnly} type="file" accept="image/png,image/jpeg,image/webp" aria-describedby={`${ids}-reference-hint`} />
              <span className={styles.fileFace} aria-hidden="true">
                {copy.chooseImage}
              </span>
            </label>
            <p id={`${ids}-reference-hint`} className={styles.hint}>
              {copy.referenceHint}
            </p>
          </div>
        </div>
      )}
    </Group>
  );
}

/** An existing card as a design example, found by name (RN-60). */
function BaseCardGroup() {
  const ids = useId();
  return (
    <Group title={copy.baseCardLabel} soon className={styles.bottomPanel}>
      <div className={styles.inputField}>
        <label className={styles.label} htmlFor={`${ids}-search`}>
          {copy.baseCardSearchLabel}
        </label>
        <input
          id={`${ids}-search`}
          className={styles.input}
          type="search"
          placeholder={copy.baseCardSearchPlaceholder}
          aria-describedby={`${ids}-hint`}
        />
        <p id={`${ids}-hint`} className={styles.hint}>
          {copy.baseCardHint}
        </p>
      </div>
    </Group>
  );
}

/** The request as a quiet readout while the card is made, so every value stays readable (frontend/DESIGN.md). */
function RequestReadout(props: {
  idea: string;
  colors: ColorLetter[];
  colorless: boolean;
  power: PowerLevel | null;
  effort: GenerationEffort | null;
}) {
  const { idea, colors, colorless, power, effort } = props;
  const chosen = copy.colors.filter((color) => colors.includes(color.letter));
  const level = copy.powerLevels.find((entry) => entry.value === power);
  const effortEntry = copy.efforts.find((entry) => entry.value === effort);
  return (
    <div className={styles.readoutWrap}>
      <p className={styles.forgeRubric}>
        <StarGlyph size={8} className={styles.rubricStar} />
        {copy.readoutLabel}
      </p>
      <p className={styles.readoutIdea}>{idea}</p>
      <dl className={styles.readout}>
        <div>
          <dt>{copy.fieldLabels.color_identity}</dt>
          <dd className={styles.readoutColors}>
            <span className={styles.readoutSymbols} aria-hidden="true">
              {(colorless ? ["C"] : chosen.map((color) => color.letter)).map((letter) => (
                <ManaSymbol key={letter} symbol={`{${letter}}`} size={18} decorative />
              ))}
            </span>
            {colorless ? copy.colorless : chosen.map((color) => color.name).join(", ")}
          </dd>
        </div>
        <div>
          <dt>{copy.fieldLabels.power_level}</dt>
          <dd>{level?.name ?? ""}</dd>
        </div>
        <div>
          <dt>{copy.fieldLabels.generation_effort}</dt>
          <dd>{effortEntry?.name ?? ""}</dd>
        </div>
      </dl>
    </div>
  );
}

function FieldError({ id, message }: { id: string; message: string | undefined }) {
  if (message === undefined) return null;
  return (
    <p id={id} className={styles.fieldError}>
      {message}
    </p>
  );
}

function FailureNotice({ problem, onEdit }: { problem: RequestProblem; onEdit: () => void }) {
  return (
    <div className={cx(styles.problem, toneStyles.tone)} role="alert">
      <StatusIcon tone="danger" />
      <div className={toneStyles.toneBody}>
        <p>{problem.message}</p>
        {problem.refused === true && (
          <p>
            <button type="button" className={styles.inlineAction} onClick={onEdit}>
              {copy.editRequest}
            </button>
          </p>
        )}
        {problem.setting !== null && (
          <p>
            {copy.settingLabel} <code>{problem.setting}</code>
            {copy.checkOnStatusBefore} <a href="#/status">{copy.statusLink}</a> {copy.checkOnStatusAfter}
          </p>
        )}
      </div>
    </div>
  );
}

/** The state of the generation job being followed: waiting, or running with its progress. */
export function GenerationProgress({ job }: { job: JobResponse | null }) {
  const labelId = useId();
  const running = job !== null && job.status === "running";
  const { fraction, percent } = running ? progressOf(job.progress) : { fraction: 0, percent: 0 };
  return (
    <div className={styles.progress}>
      <p role="status" id={labelId} className={cx(progressStyles.head, styles.progressHead)}>
        <span>{job?.status === "queued" ? copy.waiting : copy.generating}</span>
        {running && percent > 0 && <span className={progressStyles.value}> {percent}%</span>}
      </p>
      {running && <ProgressBar labelId={labelId} fraction={fraction} percent={percent} />}
    </div>
  );
}

/** The advanced options, hidden until requested (RN-54); disabled, closed, until the request carries them. */
function AdvancedSection({ controls, locked }: { controls: GenerationControls | undefined; locked: boolean }) {
  const ids = useId();
  const [open, setOpen] = useState(false);
  const soon = controls === undefined;
  const expanded = open && !soon;

  return (
    <section className={cx(styles.panel, styles.bottomPanel)} aria-labelledby={`${ids}-toggle`}>
      <div className={styles.panelHead}>
        <h2 className={styles.disclosureHeading}>
          <button
            id={`${ids}-toggle`}
            type="button"
            className={styles.disclosure}
            aria-expanded={expanded}
            aria-controls={`${ids}-panel`}
            aria-describedby={soon ? `${ids}-soon` : undefined}
            disabled={soon || undefined}
            onClick={() => setOpen((previous) => !previous)}
          >
            <StarGlyph size={8} className={styles.disclosureStar} />
            {copy.advancedToggle}
          </button>
        </h2>
        {soon && (
          <p id={`${ids}-soon`} className={styles.soon}>
            {copy.soon}
          </p>
        )}
      </div>
      {expanded && controls !== undefined ? (
        <AdvancedFields id={`${ids}-panel`} controls={controls} locked={locked} />
      ) : (
        <p id={`${ids}-panel`} className={styles.collapsed}>
          {[copy.cardTypesLabel, copy.supertypesLabel, copy.subtypesLabel, copy.manaValueLabel, copy.loyaltyLabel].join(" · ")}
        </p>
      )}
    </section>
  );
}

function AdvancedFields({ id, controls, locked }: { id: string; controls: GenerationControls; locked: boolean }) {
  const { advanced } = controls;
  const change = (next: Partial<AdvancedOptions>) => controls.onAdvancedChange({ ...advanced, ...next });
  const toggled = (list: string[], item: string) =>
    list.includes(item) ? list.filter((entry) => entry !== item) : [...list, item];
  return (
    <fieldset id={id} className={styles.advancedPanel} disabled={locked}>
      <p className={styles.hint}>{copy.advancedHint}</p>
      <ChoiceSet
        label={copy.cardTypesLabel}
        options={copy.cardTypes}
        chosen={advanced.types}
        onToggle={(item) => change({ types: toggled(advanced.types, item) })}
      />
      <ChoiceSet
        label={copy.supertypesLabel}
        options={copy.supertypes}
        chosen={advanced.supertypes}
        onToggle={(item) => change({ supertypes: toggled(advanced.supertypes, item) })}
      />
      <div className={styles.inputGrid}>
        <TextField
          className={styles.wide}
          label={copy.subtypesLabel}
          hint={copy.subtypesHint}
          value={advanced.subtypes}
          onChange={(subtypes) => change({ subtypes })}
        />
        <TextField
          label={copy.manaValueLabel}
          hint={copy.manaValueHint}
          number={{ min: 0, max: 16 }}
          value={advanced.manaValue}
          onChange={(manaValue) => change({ manaValue })}
        />
        <TextField
          label={copy.loyaltyLabel}
          hint={copy.loyaltyHint}
          number={{ min: 1, max: 99 }}
          value={advanced.startingLoyalty}
          onChange={(startingLoyalty) => change({ startingLoyalty })}
        />
        <TextField
          label={copy.powerLabel}
          hint={copy.powerToughnessHint}
          number={{ min: 0, max: 99 }}
          value={advanced.power}
          onChange={(value) => change({ power: value })}
        />
        <TextField
          label={copy.toughnessLabel}
          hint={copy.powerToughnessHint}
          number={{ min: 0, max: 99 }}
          value={advanced.toughness}
          onChange={(toughness) => change({ toughness })}
        />
      </div>
    </fieldset>
  );
}

interface ChoiceSetProps {
  label: string;
  options: string[];
  chosen: string[];
  onToggle: (item: string) => void;
}

/** A choice of several, as small square chips. */
function ChoiceSet({ label, options, chosen, onToggle }: ChoiceSetProps) {
  return (
    <fieldset className={styles.subsection}>
      <legend className={styles.label}>{label}</legend>
      <div className={styles.chips}>
        {options.map((option) => (
          <label key={option} className={styles.chip}>
            <input
              className={styles.srOnly}
              type="checkbox"
              checked={chosen.includes(option)}
              onChange={() => onToggle(option)}
            />
            <span className={styles.chipFace}>{option}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

interface TextFieldProps {
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  /** A whole number within these bounds; absent for free text. */
  number?: { min: number; max: number } | undefined;
  className?: string | undefined;
}

function TextField({ label, hint, value, onChange, number, className }: TextFieldProps) {
  const id = useId();
  return (
    <div className={cx(styles.inputField, className)}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className={styles.input}
        type={number !== undefined ? "number" : "text"}
        inputMode={number !== undefined ? "numeric" : undefined}
        min={number?.min}
        max={number?.max}
        step={number !== undefined ? 1 : undefined}
        value={value}
        aria-describedby={`${id}-hint`}
        onChange={(event) => onChange(event.target.value)}
      />
      <p id={`${id}-hint`} className={styles.hint}>
        {hint}
      </p>
    </div>
  );
}

interface GenerationStepsProps {
  step: GenerationStep;
  withArt: boolean;
  /** The requested colors; the forging card beside the steps draws them. */
  colors: ColorLetter[];
}

/** The steps of the generation in order, as a constellation, with the running one named; art is listed only when it
    was requested (RN-55). */
export function GenerationSteps({ step, withArt }: GenerationStepsProps) {
  const steps = copy.steps.filter((entry) => withArt || entry.value !== "art");
  const current = steps.findIndex((entry) => entry.value === step);
  return (
    <div className={styles.progress}>
      <p role="status" className={styles.progressHead}>
        {copy.generating}{" "}
        {/* Keyed by the step, so each new step's name settles in once. */}
        <span key={step} className={styles.stepNow}>
          {copy.stepOf(current + 1, steps.length, steps[current]?.name ?? "")}
        </span>
      </p>
      <StepConstellation steps={steps} current={current} ariaLabel={copy.stepsLabel} />
    </div>
  );
}

/** The index of a running step among the generation steps, for the forging card. */
export function stepIndexOf(step: GenerationStep): number {
  return copy.steps.findIndex((entry) => entry.value === step);
}
