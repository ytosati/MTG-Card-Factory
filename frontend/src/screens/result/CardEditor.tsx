// The card text edited in place: the editable fields set as the rows of the card text (title, type line, text box,
// foot), the cost drawn as it is typed, then Save or Cancel. Details: specs/spec.md, RN-23, RN-49;
// frontend/DESIGN.md, "Forms".
import { useId, useRef } from "react";
import type { FormEvent, ReactNode } from "react";

import type { CardVersion } from "../../api/types";
import { cx } from "../../components/classNames";
import { ManaCostSymbols } from "../../components/mana/ManaSymbol";
import { parseManaCost } from "../../components/mana/manaSymbols";
import { StarGlyph } from "../../components/Marks";
import { StatusIcon, toneStyles } from "../../components/StatusIcon";
import { printedOrderOf, statsOfType } from "./changes";
import type { Activity, EditField } from "./changes";
import { resultCopy as copy } from "./copy";
import styles from "./CardEditor.module.css";

type Editing = Extract<Activity, { kind: "editing" }>;

interface CardEditorProps {
  version: CardVersion;
  editing: Editing;
  onChange: (field: EditField, value: string) => void;
  onSave: () => void;
  onCancel: () => void;
}

/** The edit form of the version shown; while it saves every value stays readable and nothing can be changed. */
export function CardEditor({ version, editing, onChange, onSave, onCancel }: CardEditorProps) {
  const ids = useId();
  const costRef = useRef<HTMLInputElement>(null);
  const { draft, saving, errors } = editing;
  const printed = saving ? null : printedOrderOf(draft.mana_cost);
  // A field the type line does not call for is left out, unless the card or the draft holds a value in it: nothing is
  // hidden silently, and a field being cleared does not vanish under the cursor.
  const named = statsOfType(draft.type_line);
  const heldStats = [version.power, version.toughness, draft.power, draft.toughness].some((value) => value !== null && value !== "");
  const showStats = named.powerToughness || heldStats || errors.power !== undefined || errors.toughness !== undefined;
  const showLoyalty =
    named.loyalty || version.starting_loyalty !== null || draft.starting_loyalty !== "" || errors.starting_loyalty !== undefined;
  const statsHint = showStats && !named.powerToughness ? `${ids}-stats-hint` : null;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSave();
  };

  /** The props every field shares: its id, its focus name, its value, its error and what describes it. */
  const fieldProps = (field: EditField, hint: boolean, extra: string | null = null) => {
    const described = [hint ? `${ids}-${field}-hint` : null, extra, errors[field] !== undefined ? `${ids}-${field}-error` : null]
      .filter((value) => value !== null)
      .join(" ");
    return {
      id: `${ids}-${field}`,
      "data-focus": `edit-${field}`,
      value: draft[field],
      readOnly: saving,
      "aria-invalid": errors[field] !== undefined ? true : undefined,
      "aria-describedby": described === "" ? undefined : described,
      onChange: (event: { target: { value: string } }) => onChange(field, event.target.value),
    };
  };

  return (
    <form className={styles.editor} aria-labelledby={`${ids}-heading`} aria-busy={saving} noValidate onSubmit={submit}>
      <div className={styles.head}>
        <h2 id={`${ids}-heading`} className={styles.heading}>
          <StarGlyph size={8} className={styles.headingStar} />
          {copy.editingHeading(version.number)}
        </h2>{" "}
        <p className={styles.live}>{copy.livePreview}</p>
      </div>{" "}
      <Field ids={ids} field="name" className={styles.titleRow} error={errors.name}>
        <input className={cx(styles.input, styles.name)} type="text" autoComplete="off" {...fieldProps("name", false)} />
      </Field>{" "}
      <Field ids={ids} field="mana_cost" hint={copy.costHint} error={errors.mana_cost}>
        <div className={styles.costLine}>
          <input
            ref={costRef}
            className={cx(styles.input, styles.cost)}
            type="text"
            autoComplete="off"
            spellCheck={false}
            {...fieldProps("mana_cost", true, printed !== null ? `${ids}-printed` : null)}
          />{" "}
          <CostPreview cost={draft.mana_cost} />
        </div>
        {printed !== null && (
          <p id={`${ids}-printed`} className={styles.printed}>
            <span className={styles.previewLabel}>{copy.printedOrderLabel}</span>{" "}
            <ManaCostSymbols cost={printed} size="1.125rem" keepText />{" "}
            <button
              type="button"
              className={styles.reorder}
              onClick={() => {
                onChange("mana_cost", printed);
                // The button leaves with the suggestion, so focus goes back to the field it rewrote.
                costRef.current?.focus();
              }}
            >
              {copy.usePrintedOrder}
            </button>
          </p>
        )}
      </Field>{" "}
      <Field ids={ids} field="type_line" error={errors.type_line}>
        <input className={cx(styles.input, styles.type)} type="text" autoComplete="off" {...fieldProps("type_line", false)} />
      </Field>{" "}
      <Field ids={ids} field="rules_text" hint={copy.rulesHint} error={errors.rules_text}>
        <textarea className={cx(styles.input, styles.rules)} rows={5} {...fieldProps("rules_text", true)} />
      </Field>{" "}
      {(showStats || showLoyalty) && (
        <div className={styles.foot}>
          {showStats && (
            <>
              <Field ids={ids} field="power" error={errors.power}>
                <input className={cx(styles.input, styles.stat)} type="text" autoComplete="off" {...fieldProps("power", false, statsHint)} />
              </Field>{" "}
              <span className={styles.slash} aria-hidden="true">
                /
              </span>{" "}
              <Field ids={ids} field="toughness" error={errors.toughness}>
                <input className={cx(styles.input, styles.stat)} type="text" autoComplete="off" {...fieldProps("toughness", false, statsHint)} />
              </Field>{" "}
            </>
          )}
          {showLoyalty && (
            <Field
              ids={ids}
              field="starting_loyalty"
              hint={named.loyalty ? undefined : copy.loyaltyHint}
              error={errors.starting_loyalty}
              className={styles.loyalty}
            >
              <input
                className={cx(styles.input, styles.stat)}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                {...fieldProps("starting_loyalty", !named.loyalty)}
              />
            </Field>
          )}
          {statsHint !== null && (
            <p id={statsHint} className={styles.footHint}>
              {copy.statsHint}
            </p>
          )}
        </div>
      )}{" "}
      <p className={styles.saveHint}>{copy.saveHint}</p>
      {errors.form !== undefined && (
        <div className={cx(styles.formError, toneStyles.tone)} role="alert">
          <StatusIcon tone="danger" />
          <div className={toneStyles.toneBody}>
            <p className={styles.formErrorTitle}>{copy.editFailedTitle}</p>
            <p>{errors.form}</p>
          </div>
        </div>
      )}{" "}
      <div className={styles.actions}>
        {/* aria-disabled, not disabled: a disabled button would drop the focus it holds while the edit saves. */}
        <button type="submit" className={styles.save} aria-disabled={saving || undefined}>
          <StarGlyph size={10} className={styles.saveStar} />
          {saving ? copy.saving : copy.save(version.number + 1)}
        </button>{" "}
        <button type="button" className={styles.cancel} aria-disabled={saving || undefined} onClick={saving ? undefined : onCancel}>
          {copy.cancel}
        </button>
      </div>
    </form>
  );
}

interface FieldProps {
  ids: string;
  field: EditField;
  hint?: string | undefined;
  error: string | undefined;
  className?: string | undefined;
  children: ReactNode;
}

/** One ruled row of the form: its label in small capitals, the control, then its hint and its error. */
function Field({ ids, field, hint, error, className, children }: FieldProps) {
  return (
    <div className={cx(styles.field, className)} data-invalid={error !== undefined ? "true" : undefined}>
      <label className={styles.label} htmlFor={`${ids}-${field}`}>
        {copy.editLabels[field]}
      </label>
      {children}
      {hint !== undefined && (
        <p id={`${ids}-${field}-hint`} className={styles.hint}>
          {hint}
        </p>
      )}
      {error !== undefined && (
        <p id={`${ids}-${field}-error`} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}

/** The cost as it will be drawn, beside the field; text that is not read as symbols is said so, not judged. */
function CostPreview({ cost }: { cost: string }) {
  const empty = cost.trim() === "";
  const drawn = !empty && parseManaCost(cost) !== null;
  return (
    <span className={styles.preview} data-drawn={drawn ? "true" : "false"}>
      <span className={styles.previewLabel}>{copy.costPreviewLabel}</span>{" "}
      {drawn ? (
        <ManaCostSymbols cost={cost} size="1.375rem" />
      ) : (
        <span className={styles.previewNote}>{empty ? copy.costEmpty : copy.costNotDrawn}</span>
      )}
    </span>
  );
}
