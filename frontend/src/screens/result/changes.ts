// The changes a person makes to a card on the Result screen: an edit of its text, a quick adjustment and a restore.
// Details: specs/spec.md, RN-23, RN-24, RN-25, RN-50; specs/plan.md, section 6 (Library, edits and versions).
import type { AdjustmentKind, CardEditRequest, CardVersion } from "../../api/types";
import { resultCopy } from "./copy";

/** The editable fields, in the order of the card (spec RN-23). */
export const EDIT_FIELDS = ["name", "mana_cost", "type_line", "rules_text", "power", "toughness", "starting_loyalty"] as const;

export type EditField = (typeof EDIT_FIELDS)[number];

/** The edited fields as typed; the loyalty is read as a number only when saved. */
export type EditDraft = Record<EditField, string>;

/** A message for a field, or for the whole edit under `form`. */
export type EditErrors = Partial<Record<EditField | "form", string>>;

/** The one change under way: one at a time, so each starts from the version shown (spec RN-25, RN-50). */
export type Activity =
  | { kind: "idle" }
  | { kind: "editing"; draft: EditDraft; saving: boolean; errors: EditErrors }
  | { kind: "adjusting"; adjustment: AdjustmentKind }
  | { kind: "restoring"; number: number };

/** Where a refused or failed change happened, so its message shows beside the action that asked for it. */
export type ChangeArea = "edit" | "adjust" | "restore";

export interface ChangeProblem {
  area: ChangeArea;
  /** danger for a failure, notice for a change that waits (such as another generation running). */
  tone: "danger" | "notice";
  title: string | null;
  message: string;
  /** The configuration setting to fix, when the failure names one (spec RN-08). */
  setting: string | null;
}

/** What the last change saved, shown and read out where the card text is. */
export type ChangeOutcome =
  | { kind: "edited"; version: CardVersion }
  | { kind: "adjusted"; version: CardVersion; adjustment: AdjustmentKind }
  | { kind: "restored"; version: CardVersion; from: number }
  | { kind: "unchanged" };

/** The version history: being read, a read that failed, or the versions newest first. */
export type VersionsState =
  | { kind: "loading" }
  | { kind: "failed"; message: string }
  | { kind: "loaded"; versions: CardVersion[] };

/**
 * An element to focus after a change, by its data-focus name: `edit-open` (the Edit button) or `edit-` and a field.
 * Each request carries a new `seq`, so asking for the same element twice moves focus again.
 */
export interface FocusRequest {
  target: string;
  seq: number;
}

/** Everything the Result screen needs to show and make changes. */
export interface ResultChanges {
  activity: Activity;
  versions: VersionsState;
  problem: ChangeProblem | null;
  outcome: ChangeOutcome | null;
  focus: FocusRequest | null;
  onEdit: () => void;
  onDraftChange: (field: EditField, value: string) => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onAdjust: (kind: AdjustmentKind) => void;
  onRestore: (number: number) => void;
  onReloadVersions: () => void;
}

/** The fields of a version as the edit form starts them. */
export function draftOf(version: CardVersion): EditDraft {
  return {
    name: version.name,
    mana_cost: version.mana_cost ?? "",
    type_line: version.type_line,
    rules_text: version.rules_text,
    power: version.power ?? "",
    toughness: version.toughness ?? "",
    starting_loyalty: version.starting_loyalty === null ? "" : String(version.starting_loyalty),
  };
}

/** A typed loyalty: empty is none, a whole number is kept, anything else cannot be sent. */
function loyaltyOf(text: string): number | null | undefined {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  return /^\d+$/.test(trimmed) ? Number(trimmed) : undefined;
}

/** The version as the draft would make it, for the card face while the person types; the server judges it on save. */
export function previewOf(version: CardVersion, draft: EditDraft): CardVersion {
  const loyalty = loyaltyOf(draft.starting_loyalty);
  return {
    ...version,
    name: draft.name,
    mana_cost: draft.mana_cost === "" ? null : draft.mana_cost,
    type_line: draft.type_line,
    rules_text: draft.rules_text,
    power: draft.power === "" ? null : draft.power,
    toughness: draft.toughness === "" ? null : draft.toughness,
    starting_loyalty: loyalty === undefined ? version.starting_loyalty : loyalty,
  };
}

type EditedFields = Omit<CardEditRequest, "based_on">;

/**
 * The fields the draft changed, as the edit request sends them, or null when nothing changed. A loyalty that is not a
 * whole number is returned as an error instead.
 */
export function editedFieldsOf(version: CardVersion, draft: EditDraft): { fields: EditedFields | null; errors: EditErrors } {
  const loyalty = loyaltyOf(draft.starting_loyalty);
  if (loyalty === undefined) return { fields: null, errors: { starting_loyalty: resultCopy.loyaltyInvalid } };
  const before = draftOf(version);
  const fields: EditedFields = {};
  if (draft.name !== before.name) fields.name = draft.name;
  if (draft.mana_cost !== before.mana_cost) fields.mana_cost = draft.mana_cost;
  if (draft.type_line !== before.type_line) fields.type_line = draft.type_line;
  if (draft.rules_text !== before.rules_text) fields.rules_text = draft.rules_text;
  if (draft.power !== before.power) fields.power = draft.power;
  if (draft.toughness !== before.toughness) fields.toughness = draft.toughness;
  if (loyalty !== version.starting_loyalty) fields.starting_loyalty = loyalty;
  return { fields: Object.keys(fields).length > 0 ? fields : null, errors: {} };
}
