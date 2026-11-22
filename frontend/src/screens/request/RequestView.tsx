// Request screen view: the request in ruled rows beside the observatory, where the card to come takes shape and is
// forged while the generation runs. Details: specs/spec.md, RN-11, RN-49, RN-53 to RN-56, CA-26, CA-80 and
// "Screens" (Request); frontend/DESIGN.md, "Forms" and "The card presentation".
import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent, ReactNode, RefObject } from "react";

import type { ColorLetter, JobResponse, PowerLevel } from "../../api/types";
import { ChartInProgress, OutlineCard } from "../../components/card/NightCard";
import { cx } from "../../components/classNames";
import { ManaPick } from "../../components/mana/ManaPick";
import { ManaSymbol } from "../../components/mana/ManaSymbol";
import type { ManaColor } from "../../components/mana/manaSymbols";
import { Orbit, StarGlyph } from "../../components/Marks";
import { ProgressBar, progressOf, progressStyles } from "../../components/ProgressBar";
import { Screen, screenStyles } from "../../components/Screen";
import { StatusIcon, toneStyles } from "../../components/StatusIcon";
import { StepConstellation } from "../../components/StepConstellation";
import { useStarfieldWarp } from "../../hooks/useStarfieldWarp";
import { requestCopy as copy } from "./copy";
import type { CardLanguage, GenerationEffort, GenerationStep, RequestField } from "./copy";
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

/** The fields the request does not send yet: shown only when given (wired by later tasks). */
export interface GenerationControls {
  effort: GenerationEffort | null;
  language: CardLanguage;
  advanced: AdvancedOptions;
  onEffortChange: (effort: GenerationEffort) => void;
  onLanguageChange: (language: CardLanguage) => void;
  onAdvancedChange: (advanced: AdvancedOptions) => void;
}

/** See spec RN-11: counted in Unicode characters, as the backend counts them. */
export const IDEA_MAX_CHARACTERS = 1_000;

export const FIELD_ORDER: RequestField[] = ["idea", "color_identity", "power_level"];

/** When the forging card reaches each of its drawn stages, while the job does not say which step runs. */
const FORGING_STAGES_MS = [0, 700, 2_200, 9_000] as const;

interface RequestViewProps {
  idea: string;
  colors: ColorLetter[];
  colorless: boolean;
  power: PowerLevel | null;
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
  /** Generation effort, card language and advanced options; left out of the screen when absent. */
  controls?: GenerationControls | undefined;
  formRef?: RefObject<HTMLFormElement | null> | undefined;
  onIdeaChange: (idea: string) => void;
  onToggleColor: (letter: ColorLetter) => void;
  onToggleColorless: () => void;
  onPowerChange: (power: PowerLevel) => void;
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

/** The Request screen form. Nothing is chosen when it opens (see spec CA-26). */
export function RequestView(props: RequestViewProps) {
  const { idea, colors, colorless, power, errors, refusedByServer, busy, sending, progress, failure, controls, formRef } =
    props;
  const ids = useId();
  const ideaRef = useRef<HTMLTextAreaElement>(null);
  const fieldId = (name: RequestField) => `${ids}-${name}`;
  const ideaLength = characterCount(idea);
  const named = FIELD_ORDER.filter((name) => errors[name] !== undefined);
  const describedBy = (name: RequestField, ...extra: string[]) =>
    [...extra, ...(errors[name] !== undefined ? [`${fieldId(name)}-error`] : [])].join(" ") || undefined;
  const rowClass = (name: RequestField) => cx(styles.row, errors[name] !== undefined && styles.rowInvalid);
  const cardColors = cardColorsOf(colors, colorless);
  const stage = useForgingStage(busy, props.forgingStep);
  useStarfieldWarp(busy);

  return (
    <Screen>
      <h1 tabIndex={-1}>{copy.title}</h1>
      <p className={screenStyles.summary}>{copy.summary}</p>
      <div className={styles.layout} data-busy={busy ? "true" : "false"}>
        <form ref={formRef} className={styles.form} noValidate onSubmit={props.onSubmit}>
          <div className={styles.stack}>
            <fieldset className={styles.fields} disabled={busy}>
              <div className={rowClass("idea")}>
                <div className={styles.margin}>
                  <label className={styles.rubric} htmlFor={fieldId("idea")}>
                    <StarGlyph size={8} className={styles.rubricStar} />
                    {copy.fieldLabels.idea}
                  </label>
                </div>
                <div className={styles.body}>
                  <textarea
                    ref={ideaRef}
                    id={fieldId("idea")}
                    data-field="idea"
                    className={styles.idea}
                    rows={3}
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
                    <p
                      id={`${fieldId("idea")}-count`}
                      className={cx(styles.count, ideaLength > IDEA_MAX_CHARACTERS && styles.countOver)}
                    >
                      {copy.characterCount(ideaLength, IDEA_MAX_CHARACTERS)}
                    </p>
                  </div>
                </div>
              </div>

              <fieldset
                className={rowClass("color_identity")}
                aria-labelledby={`${fieldId("color_identity")}-label`}
                aria-describedby={describedBy("color_identity", `${fieldId("color_identity")}-hint`)}
              >
                <div className={styles.margin}>
                  <p id={`${fieldId("color_identity")}-label`} className={styles.rubric}>
                    <StarGlyph size={8} className={styles.rubricStar} />
                    {copy.fieldLabels.color_identity}
                  </p>
                </div>
                <div className={styles.body}>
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
                </div>
              </fieldset>

              <fieldset
                className={rowClass("power_level")}
                aria-labelledby={`${fieldId("power_level")}-label`}
                aria-describedby={describedBy("power_level")}
              >
                <div className={styles.margin}>
                  <p id={`${fieldId("power_level")}-label`} className={styles.rubric}>
                    <StarGlyph size={8} className={styles.rubricStar} />
                    {copy.fieldLabels.power_level}
                  </p>
                </div>
                <div className={styles.body}>
                  <div className={styles.choices}>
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
                </div>
              </fieldset>

              {controls !== undefined && <EffortAndLanguage controls={controls} />}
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
                <RequestReadout idea={idea} colors={colors} colorless={colorless} power={power} />
              </div>
            )}
          </div>

          {controls !== undefined && <AdvancedSection controls={controls} locked={busy} />}

          <div className={styles.action}>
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
            {failure !== null && <FailureNotice problem={failure} onEdit={() => ideaRef.current?.focus()} />}
          </div>
        </form>

        <aside className={styles.observatory} aria-label={copy.observatoryLabel}>
          <div className={styles.stage}>
            <div className={styles.stageHead}>
              <p className={styles.stageTitle}>{busy ? copy.forgingTitle : copy.outlineTitle}</p>
              <span className={styles.measure} aria-hidden="true">
                63 × 88
              </span>
            </div>
            <div className={styles.cardWrap} data-glow={busy ? "true" : "false"}>
              {busy ? (
                <ChartInProgress step={stage} colors={cardColors.filter((color) => color !== "C")} />
              ) : (
                <OutlineCard colors={cardColors} idea={idea} untitled={copy.untitled} noIdea={copy.noIdea} />
              )}
            </div>
          </div>
        </aside>
      </div>
    </Screen>
  );
}

interface ChoiceProps {
  name: string;
  value: string;
  label: string;
  meaning?: string | undefined;
  meaningId?: string | undefined;
  checked: boolean;
  dataField?: string | undefined;
  onChange: () => void;
}

/** One option of a choice of one: the orbit mark and the name, with its meaning under it. */
function Choice({ name, value, label, meaning, meaningId, checked, dataField, onChange }: ChoiceProps) {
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
          aria-describedby={meaningId}
          onChange={onChange}
        />
        <Orbit checked={checked} className={styles.orbit} />
        <span className={styles.choiceName}>{label}</span>
      </label>
      {meaning !== undefined && (
        <p id={meaningId} className={styles.meaning}>
          {meaning}
        </p>
      )}
    </div>
  );
}

/** The request as a quiet readout while the card is made, so every value stays readable (frontend/DESIGN.md). */
function RequestReadout({ idea, colors, colorless, power }: { idea: string; colors: ColorLetter[]; colorless: boolean; power: PowerLevel | null }) {
  const chosen = copy.colors.filter((color) => colors.includes(color.letter));
  const level = copy.powerLevels.find((entry) => entry.value === power);
  return (
    <dl className={styles.readout}>
      <div className={styles.readoutIdea}>
        <dt>{copy.fieldLabels.idea}</dt>
        <dd>{idea}</dd>
      </div>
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
    </dl>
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

/** Generation effort and card language, each choice with its meaning (RN-53, RN-30). */
function EffortAndLanguage({ controls }: { controls: GenerationControls }) {
  const ids = useId();
  return (
    <>
      <fieldset className={styles.row} aria-labelledby={`${ids}-effort-label`}>
        <div className={styles.margin}>
          <p id={`${ids}-effort-label`} className={styles.rubric}>
            <StarGlyph size={8} className={styles.rubricStar} />
            {copy.effortLabel}
          </p>
        </div>
        <div className={styles.body}>
          <div className={styles.choices}>
            {copy.efforts.map((effort) => (
              <Choice
                key={effort.value}
                name={`${ids}-effort`}
                value={effort.value}
                label={effort.name}
                meaning={effort.meaning}
                meaningId={`${ids}-effort-${effort.value}`}
                checked={controls.effort === effort.value}
                onChange={() => controls.onEffortChange(effort.value)}
              />
            ))}
          </div>
        </div>
      </fieldset>

      <fieldset
        className={styles.row}
        aria-labelledby={`${ids}-language-label`}
        aria-describedby={`${ids}-language-hint`}
      >
        <div className={styles.margin}>
          <p id={`${ids}-language-label`} className={styles.rubric}>
            <StarGlyph size={8} className={styles.rubricStar} />
            {copy.languageLabel}
          </p>
        </div>
        <div className={styles.body}>
          <div className={cx(styles.choices, styles.choicesInline)}>
            {copy.languages.map((language) => (
              <Choice
                key={language.value}
                name={`${ids}-language`}
                value={language.value}
                label={language.name}
                checked={controls.language === language.value}
                onChange={() => controls.onLanguageChange(language.value)}
              />
            ))}
          </div>
          <p id={`${ids}-language-hint`} className={styles.hint}>
            {copy.languageHint}
          </p>
        </div>
      </fieldset>
    </>
  );
}

/** The advanced options, hidden until requested; the toggle stays usable while a generation runs (RN-54). */
function AdvancedSection({ controls, locked }: { controls: GenerationControls; locked: boolean }) {
  const ids = useId();
  const [open, setOpen] = useState(false);
  const { advanced } = controls;
  const change = (next: Partial<AdvancedOptions>) => controls.onAdvancedChange({ ...advanced, ...next });
  const toggled = (list: string[], item: string) =>
    list.includes(item) ? list.filter((entry) => entry !== item) : [...list, item];

  return (
    <div className={cx(styles.row, styles.advanced)}>
      <div className={styles.margin}>
        <button
          type="button"
          className={styles.disclosure}
          aria-expanded={open}
          aria-controls={`${ids}-panel`}
          onClick={() => setOpen((previous) => !previous)}
        >
          <StarGlyph size={8} className={styles.disclosureStar} />
          {copy.advancedToggle}
        </button>
      </div>
      <div className={styles.body}>
        {open ? (
          <fieldset id={`${ids}-panel`} className={styles.advancedPanel} disabled={locked}>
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
        ) : (
          <p id={`${ids}-panel`} className={styles.collapsed}>
            {[copy.cardTypesLabel, copy.supertypesLabel, copy.subtypesLabel, copy.manaValueLabel, copy.loyaltyLabel].join(
              " · ",
            )}
          </p>
        )}
      </div>
    </div>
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
        <span className={styles.stepNow}>{copy.stepOf(current + 1, steps.length, steps[current]?.name ?? "")}</span>
      </p>
      <StepConstellation steps={steps} current={current} ariaLabel={copy.stepsLabel} />
    </div>
  );
}

/** The index of a running step among the generation steps, for the forging card. */
export function stepIndexOf(step: GenerationStep): number {
  return copy.steps.findIndex((entry) => entry.value === step);
}
