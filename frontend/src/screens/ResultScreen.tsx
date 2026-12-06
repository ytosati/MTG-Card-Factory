// Result screen container: reads the card, checks its shape and hands each state to the view.
// Details: specs/spec.md, RN-09, RN-12–RN-15, RN-22, RN-48, RN-53 and "Screens" (Result); specs/plan.md, section 6.
import { useCallback, useEffect, useRef, useState } from "react";

import { getCard } from "../api/client";
import type {
  CardResponse,
  CardVersion,
  ColorLetter,
  Comparable,
  GenerationEffort,
  GenerationRequest,
  PowerIndicator,
  PowerLevel,
  RevisionFailure,
  TextUsageRecord,
  ValidationCause,
} from "../api/types";
import { resultCopy } from "./result/copy";
import { ResultView } from "./result/ResultView";
import type { ResultViewState } from "./result/ResultView";

interface ResultScreenProps {
  cardId: string;
}

// ---------------------------------------------------------------------------------------------
// Reading the card answer: anything outside the contract's shape is a failure, never a half card.
// ---------------------------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

/** A version number: 1, 2, ... (an edit or a restore sends it back as `based_on`). */
function isVersionNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1;
}

/** An optional text field: absent, null and empty all read as null. */
function optionalText(value: unknown): string | null | undefined {
  if (value === null || value === undefined || value === "") return null;
  return isString(value) ? value : undefined;
}

function isGenerationEffort(value: unknown): value is GenerationEffort {
  return value === "low" || value === "medium" || value === "high";
}

/** A starting loyalty: absent and null read as null; anything but a whole number is unreadable. */
function optionalLoyalty(value: unknown): number | null | undefined {
  if (value === null || value === undefined) return null;
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : undefined;
}

/** The revision failure saved with a version (spec RN-15): absent and null read as null. */
function readRevisionFailure(value: unknown): RevisionFailure | null | undefined {
  if (value === null || value === undefined) return null;
  if (!isRecord(value) || !isString(value.code) || !isString(value.message)) return undefined;
  return { code: value.code, message: value.message };
}

function isPowerLevel(value: unknown): value is PowerLevel {
  return value === "casual" || value === "medium" || value === "strong";
}

const COLOR_LETTERS: readonly string[] = ["W", "U", "B", "R", "G"];

function isColorIdentity(value: unknown): value is ColorLetter[] {
  return Array.isArray(value) && value.every((letter) => isString(letter) && COLOR_LETTERS.includes(letter));
}

function isPowerIndicator(value: unknown): value is PowerIndicator {
  return value === "too_strong" || value === "in_range" || value === "too_weak";
}

function readComparable(value: unknown): Comparable | null {
  if (!isRecord(value) || !isString(value.name)) return null;
  return {
    oracle_id: isString(value.oracle_id) ? value.oracle_id : "",
    name: value.name,
    role: isString(value.role) ? value.role : "",
  };
}

function readCause(value: unknown): ValidationCause | null {
  if (!isRecord(value) || !isString(value.message)) return null;
  return {
    check: isString(value.check) ? value.check : "",
    code: isString(value.code) ? value.code : "",
    message: value.message,
  };
}

function readUsage(value: unknown): TextUsageRecord | null {
  if (!isRecord(value) || !isString(value.provider) || !isString(value.model)) return null;
  if (!isCount(value.input_tokens) || !isCount(value.output_tokens)) return null;
  if (value.outcome !== "ok" && value.outcome !== "failed") return null;
  return {
    provider: value.provider,
    model: value.model,
    input_tokens: value.input_tokens,
    output_tokens: value.output_tokens,
    outcome: value.outcome,
    created_at: isString(value.created_at) ? value.created_at : "",
    seconds: isCount(value.seconds) ? value.seconds : 0,
  };
}

function readAll<T>(value: unknown, read: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(value)) return null;
  const items = value.map(read);
  return items.every((item): item is T => item !== null) ? items : null;
}

function readVersion(value: unknown): CardVersion | null {
  if (!isRecord(value)) return null;
  const { name, type_line, rules_text, design_intent, rationale, power_justification, validation } = value;
  if (!isString(name) || name === "" || !isString(type_line)) return null;
  if (!isString(rules_text) || !isString(design_intent) || !isString(rationale) || !isString(power_justification)) {
    return null;
  }
  const manaCost = optionalText(value.mana_cost);
  const power = optionalText(value.power);
  const toughness = optionalText(value.toughness);
  const loyalty = optionalLoyalty(value.starting_loyalty);
  const revisionFailure = readRevisionFailure(value.revision_failure);
  if (manaCost === undefined || power === undefined || toughness === undefined || loyalty === undefined) return null;
  if (revisionFailure === undefined) return null;
  if (!isVersionNumber(value.number) || !isPowerIndicator(value.power_indicator)) return null;
  if (value.status !== "approved" && value.status !== "rejected") return null;
  if (!isRecord(validation)) return null;
  const comparables = readAll(value.comparables, readComparable);
  const causes = readAll(validation.causes, readCause);
  if (comparables === null || causes === null) return null;
  return {
    number: value.number,
    created_at: isString(value.created_at) ? value.created_at : "",
    name,
    mana_cost: manaCost,
    mana_value: isCount(value.mana_value) ? value.mana_value : 0,
    type_line,
    rules_text,
    power,
    toughness,
    starting_loyalty: loyalty,
    rarity: isString(value.rarity) ? value.rarity : "",
    design_intent,
    rationale,
    design_notes: isString(value.design_notes) ? value.design_notes : "",
    design_notes_outdated: value.design_notes_outdated === true,
    comparables,
    power_indicator: value.power_indicator,
    power_justification,
    power_outdated: value.power_outdated === true,
    origin: isString(value.origin) ? value.origin : "",
    status: value.status,
    validation: {
      status: value.status,
      checks_run: readAll(validation.checks_run, (item) => (isString(item) ? item : null)) ?? [],
      causes,
      skipped: readAll(validation.skipped, (item) => (isString(item) ? item : null)) ?? [],
    },
    revision_failure: revisionFailure,
  };
}

export function readCardResponse(value: unknown): CardResponse | null {
  if (!isRecord(value) || !isString(value.id) || !isGenerationEffort(value.generation_effort)) return null;
  if (!isString(value.idea) || !isColorIdentity(value.color_identity) || !isPowerLevel(value.power_level)) return null;
  const version = readVersion(value.current_version);
  if (version === null || !isRecord(value.usage)) return null;
  const text = readAll(value.usage.text, readUsage);
  if (text === null) return null;
  return {
    id: value.id,
    favorite: value.favorite === true,
    idea: value.idea,
    color_identity: value.color_identity,
    power_level: value.power_level,
    generation_effort: value.generation_effort,
    current_version: version,
    usage: { text },
  };
}

/** The request of a saved card, to start a new one from it (see spec RN-58). */
export function requestOf(card: CardResponse): GenerationRequest {
  return {
    idea: card.idea,
    color_identity: card.color_identity,
    power_level: card.power_level,
    generation_effort: card.generation_effort,
  };
}

// ---------------------------------------------------------------------------------------------

/** The Result screen for one saved card. */
export function ResultScreen({ cardId }: ResultScreenProps) {
  const [load, setLoad] = useState<ResultViewState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusHeadingAfterLoad = useRef(false);

  useEffect(() => {
    let active = true;
    setLoad({ kind: "loading" });
    getCard(cardId).then(
      (answer) => {
        if (!active) return;
        const card = readCardResponse(answer);
        setLoad(card === null ? { kind: "failed", message: resultCopy.unreadableCard } : { kind: "loaded", card });
      },
      (reason: unknown) => {
        if (active) setLoad({ kind: "failed", message: reason instanceof Error ? reason.message : resultCopy.unknownFailure });
      },
    );
    return () => {
      active = false;
    };
  }, [cardId, attempt]);

  // The button that asked for the reload disappears while loading, so focus returns to the heading.
  useEffect(() => {
    if (load.kind !== "loading" && focusHeadingAfterLoad.current) {
      focusHeadingAfterLoad.current = false;
      headingRef.current?.focus();
    }
  }, [load]);

  const reload = useCallback(() => {
    focusHeadingAfterLoad.current = true;
    setAttempt((value) => value + 1);
  }, []);

  return <ResultView state={load} headingRef={headingRef} onReload={reload} />;
}
