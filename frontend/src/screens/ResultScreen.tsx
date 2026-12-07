// Result screen container: reads the card, checks its shape, makes the changes the person asks for (an edit, a quick
// adjustment, a restore) and hands each state to the view.
// Details: specs/spec.md, RN-09, RN-12–RN-15, RN-22–RN-25, RN-48, RN-50, RN-53 and "Screens" (Result, Adjustments and
// versions); specs/plan.md, section 6.
import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError, editCard, getCard, listVersions, restoreVersion, startAdjustment } from "../api/client";
import type {
  AdjustmentKind,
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
import { useJob } from "../hooks/useJob";
import { EDIT_FIELDS, draftOf, editedFieldsOf } from "./result/changes";
import type {
  Activity,
  ChangeArea,
  ChangeOutcome,
  ChangeProblem,
  EditErrors,
  EditField,
  FocusRequest,
  ResultChanges,
  VersionsState,
} from "./result/changes";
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


/** The versions of a versions answer, newest first, or null when it is not shaped like the contract. */
export function readVersions(value: unknown): CardVersion[] | null {
  if (!isRecord(value)) return null;
  const versions = readAll(value.versions, readVersion);
  return versions !== null && versions.length > 0 ? versions : null;
}

// ---------------------------------------------------------------------------------------------
// Making changes: one at a time, each sending the number of the version shown (spec RN-25, RN-50).
// ---------------------------------------------------------------------------------------------

const CARD_CHANGED = "card_changed";
const GENERATION_RUNNING = "generation_running";
const VALIDATION = "validation";

const IDLE: Activity = { kind: "idle" };

function messageOf(reason: unknown, fallback: string): string {
  return reason instanceof Error && reason.message !== "" ? reason.message : fallback;
}

/** A refused or failed request as the problem shown beside its action; another generation running only waits. */
function problemOf(area: ChangeArea, reason: unknown, title: string | null): ChangeProblem {
  if (reason instanceof ApiError) {
    const waits = reason.code === GENERATION_RUNNING;
    return { area, tone: waits ? "notice" : "danger", title: waits ? null : title, message: reason.message, setting: reason.setting };
  }
  return { area, tone: "danger", title, message: messageOf(reason, resultCopy.unknownFailure), setting: null };
}

/** The field errors of a refused edit, by field; null when the refusal names none of the edited fields. */
function editErrorsOf(reason: unknown): EditErrors | null {
  if (!(reason instanceof ApiError) || reason.code !== VALIDATION || reason.fields === null) return null;
  const errors: EditErrors = {};
  for (const field of EDIT_FIELDS) {
    const messages = reason.fields[field];
    if (messages !== undefined && messages.length > 0) errors[field] = messages.join(" ");
  }
  return Object.keys(errors).length > 0 ? errors : null;
}

/** The Result screen for one saved card; another card starts with a fresh screen. */
export function ResultScreen({ cardId }: ResultScreenProps) {
  return <CardResultScreen key={cardId} cardId={cardId} />;
}

function CardResultScreen({ cardId }: ResultScreenProps) {
  const [load, setLoad] = useState<ResultViewState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [versions, setVersions] = useState<VersionsState>({ kind: "loading" });
  const [versionsAttempt, setVersionsAttempt] = useState(0);
  const [activity, setActivity] = useState<Activity>(IDLE);
  const [adjustJob, setAdjustJob] = useState<string | null>(null);
  const [problem, setProblem] = useState<ChangeProblem | null>(null);
  const [outcome, setOutcome] = useState<ChangeOutcome | null>(null);
  const [focus, setFocus] = useState<FocusRequest | null>(null);
  const focusSeq = useRef(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusHeadingAfterLoad = useRef(false);
  const handledJob = useRef<string | null>(null);

  const card = load.kind === "loaded" ? load.card : null;
  const current = card?.current_version ?? null;

  useEffect(() => {
    let active = true;
    setLoad({ kind: "loading" });
    getCard(cardId).then(
      (answer) => {
        if (!active) return;
        const read = readCardResponse(answer);
        setLoad(read === null ? { kind: "failed", message: resultCopy.unreadableCard } : { kind: "loaded", card: read });
      },
      (reason: unknown) => {
        if (active) setLoad({ kind: "failed", message: messageOf(reason, resultCopy.unknownFailure) });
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

  // A first version is the whole history, so it needs no read. A newer current version joins the list at once,
  // while the list is read again.
  useEffect(() => {
    if (current === null) return;
    if (current.number === 1) {
      setVersions({ kind: "loaded", versions: [current] });
      return;
    }
    let active = true;
    setVersions((previous) => {
      if (previous.kind !== "loaded") return { kind: "loading" };
      const newest = previous.versions[0];
      return newest !== undefined && newest.number < current.number
        ? { kind: "loaded", versions: [current, ...previous.versions] }
        : previous;
    });
    listVersions(cardId).then(
      (answer) => {
        if (!active) return;
        const read = readVersions(answer);
        setVersions(read === null ? { kind: "failed", message: resultCopy.versionsUnreadable } : { kind: "loaded", versions: read });
      },
      (reason: unknown) => {
        if (active) setVersions({ kind: "failed", message: messageOf(reason, resultCopy.versionsFailed) });
      },
    );
    return () => {
      active = false;
    };
  }, [cardId, current, versionsAttempt]);

  const requestFocus = useCallback((target: string) => {
    focusSeq.current += 1;
    setFocus({ target, seq: focusSeq.current });
  }, []);

  /** Reads the card again with no loading state, so the page stays in place; resolves with the card or null. */
  const refreshCard = useCallback(async (): Promise<CardResponse | null> => {
    try {
      const read = readCardResponse(await getCard(cardId));
      setLoad(read === null ? { kind: "failed", message: resultCopy.unreadableCard } : { kind: "loaded", card: read });
      return read;
    } catch (reason: unknown) {
      setLoad({ kind: "failed", message: messageOf(reason, resultCopy.unknownFailure) });
      return null;
    }
  }, [cardId]);

  /** A change refused because the card changed since it was shown: the message, then the current version (RN-25). */
  const showChanged = useCallback(
    (area: ChangeArea, message: string) => {
      setProblem({ area, tone: "notice", title: resultCopy.changedTitle, message, setting: null });
      void refreshCard();
    },
    [refreshCard],
  );

  /** A saved change: the card it answered, or the card read again when the answer could not be read. */
  const applySaved = useCallback(
    async (answer: unknown): Promise<CardResponse | null> => {
      const read = readCardResponse(answer);
      if (read === null) return refreshCard();
      setLoad({ kind: "loaded", card: read });
      return read;
    },
    [refreshCard],
  );

  const startChange = () => {
    setProblem(null);
    setOutcome(null);
  };

  const onEdit = () => {
    if (current === null || activity.kind !== "idle") return;
    startChange();
    setActivity({ kind: "editing", draft: draftOf(current), saving: false, errors: {} });
    requestFocus("edit-name");
  };

  const onDraftChange = (field: EditField, value: string) => {
    setActivity((previous) => {
      if (previous.kind !== "editing") return previous;
      const errors = { ...previous.errors };
      delete errors[field];
      delete errors.form;
      return { ...previous, draft: { ...previous.draft, [field]: value }, errors };
    });
  };

  const onCancelEdit = () => {
    if (activity.kind !== "editing" || activity.saving) return;
    setActivity(IDLE);
    requestFocus("edit-open");
  };

  const onSaveEdit = async () => {
    if (current === null || activity.kind !== "editing" || activity.saving) return;
    const editing = activity;
    const { fields, errors } = editedFieldsOf(current, editing.draft);
    const invalid = EDIT_FIELDS.find((field) => errors[field] !== undefined);
    if (invalid !== undefined) {
      setActivity({ ...editing, errors });
      requestFocus(`edit-${invalid}`);
      return;
    }
    if (fields === null) {
      setActivity(IDLE);
      setOutcome({ kind: "unchanged" });
      requestFocus("edit-open");
      return;
    }
    setActivity({ ...editing, saving: true, errors: {} });
    try {
      const saved = await applySaved(await editCard(cardId, { based_on: current.number, ...fields }));
      setActivity(IDLE);
      if (saved !== null) setOutcome({ kind: "edited", version: saved.current_version });
      requestFocus("edit-open");
    } catch (reason: unknown) {
      if (reason instanceof ApiError && reason.code === CARD_CHANGED) {
        setActivity(IDLE);
        showChanged("edit", reason.message);
        requestFocus("edit-open");
        return;
      }
      const named = editErrorsOf(reason);
      const first = named === null ? undefined : EDIT_FIELDS.find((field) => named[field] !== undefined);
      setActivity({ ...editing, saving: false, errors: named ?? { form: messageOf(reason, resultCopy.unknownFailure) } });
      if (first !== undefined) requestFocus(`edit-${first}`);
    }
  };

  const onAdjust = async (kind: AdjustmentKind) => {
    if (current === null || activity.kind !== "idle") return;
    startChange();
    setActivity({ kind: "adjusting", adjustment: kind });
    try {
      const job = await startAdjustment(cardId, { kind, based_on: current.number });
      setAdjustJob(job.id);
    } catch (reason: unknown) {
      setActivity(IDLE);
      if (reason instanceof ApiError && reason.code === CARD_CHANGED) showChanged("adjust", reason.message);
      else setProblem(problemOf("adjust", reason, resultCopy.adjustFailedTitle));
    }
  };

  const { job, error: jobError } = useJob(adjustJob);

  // The adjustment job ends once: a failure keeps the current version and shows the cause (spec RN-24, CA-30).
  useEffect(() => {
    if (adjustJob === null || handledJob.current === adjustJob || activity.kind !== "adjusting") return;
    const kind = activity.adjustment;
    const finish = () => {
      handledJob.current = adjustJob;
      setAdjustJob(null);
    };
    if (jobError !== null) {
      finish();
      setActivity(IDLE);
      setProblem({ area: "adjust", tone: "danger", title: null, message: resultCopy.adjustLost, setting: null });
      void refreshCard();
      return;
    }
    if (job === null) return;
    if (job.status === "failed") {
      finish();
      setActivity(IDLE);
      const envelope = job.error?.error;
      if (envelope?.code === CARD_CHANGED) {
        showChanged("adjust", envelope.message);
        return;
      }
      setProblem({
        area: "adjust",
        tone: "danger",
        title: resultCopy.adjustFailedTitle,
        message: envelope?.message ?? resultCopy.adjustFailed,
        setting: envelope?.setting ?? null,
      });
      return;
    }
    if (job.status !== "done") return;
    finish();
    // The forging card stays until the new version is read, then the new card settles in its place.
    void refreshCard().then((saved) => {
      setActivity(IDLE);
      if (saved !== null) setOutcome({ kind: "adjusted", version: saved.current_version, adjustment: kind });
    });
  }, [adjustJob, job, jobError, activity, refreshCard, showChanged]);

  const onRestore = async (number: number) => {
    if (current === null || activity.kind !== "idle") return;
    startChange();
    setActivity({ kind: "restoring", number });
    try {
      const saved = await applySaved(await restoreVersion(cardId, number, { based_on: current.number }));
      setActivity(IDLE);
      if (saved !== null) setOutcome({ kind: "restored", version: saved.current_version, from: number });
    } catch (reason: unknown) {
      setActivity(IDLE);
      if (reason instanceof ApiError && reason.code === CARD_CHANGED) showChanged("restore", reason.message);
      else setProblem(problemOf("restore", reason, resultCopy.restoreFailedTitle));
    }
  };

  const changes: ResultChanges = {
    activity,
    versions,
    problem,
    outcome,
    focus,
    onEdit,
    onDraftChange,
    onCancelEdit,
    onSaveEdit: () => void onSaveEdit(),
    onAdjust: (kind) => void onAdjust(kind),
    onRestore: (number) => void onRestore(number),
    onReloadVersions: () => setVersionsAttempt((value) => value + 1),
  };

  return <ResultView state={load} headingRef={headingRef} onReload={reload} changes={changes} />;
}
