// Client types that mirror the API serializers.
// Details: specs/plan.md, section 6 (Endpoints, Contract samples).

/** Stable codes of a settings list item (plan section 6). */
export type SettingCode = "config_invalid" | "ignored";

/** A setting to fix or a setting ignored with a notice (spec RN-08). */
export interface SettingIssue {
  setting: string;
  code: SettingCode;
  message: string;
}

/** Origin, publication date and download date of a data source (spec RN-01). */
export interface SourceInfo {
  source: string;
  url: string;
  published_at: string;
  downloaded_at: string;
}

/** GET /api/status: configuration, database readiness and data sources. */
export interface StatusResponse {
  text_provider: string | null;
  text_model: string | null;
  text_model_fast: string | null;
  text_key_configured: boolean;
  image_provider: string | null;
  image_model: string | null;
  settings: SettingIssue[];
  next_start_port: number | null;
  database_ready: boolean;
  sources: SourceInfo[];
}

/** GET /api/instance: identifies a running Card Factory and its home (spec RN-47). */
export interface InstanceResponse {
  app: string;
  version: string;
  home: string;
}

/** Body of POST /api/heartbeat: an empty JSON object (spec RN-41). */
export type HeartbeatRequest = Record<string, never>;

/** The single error envelope of every error response. */
export interface ErrorEnvelope {
  error: {
    code: string;
    message: string;
    setting: string | null;
    fields: Record<string, string[]> | null;
  };
}

/** Kinds of a background job. */
export type JobKind = "build" | "generate" | "adjust" | "art";

/** States of a background job. */
export type JobStatus = "queued" | "running" | "done" | "failed";

/** GET /api/jobs/{id}: progress, result and error of a long operation (spec RN-10). */
export interface JobResponse {
  id: string;
  kind: JobKind;
  status: JobStatus;
  progress: number;
  /** The running step, named by the job (plan section 6; RN-55), or null. */
  step: string | null;
  /** JSON whose shape depends on the job kind; read it through the type of that kind. */
  result: unknown;
  error: ErrorEnvelope | null;
}

/** A failed automatic revision reported with a saved card (spec RN-15). */
export interface RevisionFailure {
  code: string;
  message: string;
}

/** The result of a generation job: the saved card and the revision failure, if any. */
export interface GenerationResult {
  card: string;
  revision_failure: RevisionFailure | null;
}

/** A generation job: POST /api/generations answers it, GET /api/jobs/{id} follows it. */
export interface GenerationJobResponse extends Omit<JobResponse, "result"> {
  result: GenerationResult | null;
}

/** The result of a quick adjustment job: the card whose current version is the new one. */
export interface AdjustmentResult {
  card: string;
}

/** A quick adjustment job: POST /api/cards/{id}/adjustments answers it, GET /api/jobs/{id} follows it. */
export interface AdjustmentJobResponse extends Omit<JobResponse, "result"> {
  result: AdjustmentResult | null;
}

/** GET /api/setup: build state, sizes in bytes and settings to fix (spec RN-28). */
export interface SetupResponse {
  database_ready: boolean;
  job: JobResponse | null;
  download_size: number | null;
  space_needed: number | null;
  free_space: number | null;
  listing_error: ErrorEnvelope | null;
  settings: SettingIssue[];
}

/** Power levels of a request (spec RN-11). */
export type PowerLevel = "casual" | "medium" | "strong";

/** Color letters of a color identity; the empty list is colorless chosen explicitly (spec CA-26). */
export type ColorLetter = "W" | "U" | "B" | "R" | "G";

/** Generation efforts of a request (spec RN-11, RN-53). */
export type GenerationEffort = "low" | "medium" | "high";

/** Body of POST /api/generations (spec RN-11). */
export interface GenerationRequest {
  idea: string;
  color_identity: ColorLetter[];
  power_level: PowerLevel;
  generation_effort: GenerationEffort;
}

/** A comparable card cited by the text model (spec RN-12, RN-13). */
export interface Comparable {
  oracle_id: string;
  name: string;
  role: string;
}

/** A failed check of a card and its cause (spec RN-14). */
export interface ValidationCause {
  check: string;
  code: string;
  message: string;
}

/** The validation result stored with a card version. */
export interface ValidationResult {
  status: CardStatus;
  checks_run: string[];
  causes: ValidationCause[];
  skipped: string[];
}

/** Validation status of a card version (spec RN-14). */
export type CardStatus = "approved" | "rejected";

/** Power indicator assessed by the text model (spec RN-22). */
export type PowerIndicator = "too_strong" | "in_range" | "too_weak";

/** The fields of a card version; an empty or null cost, power, toughness or loyalty is absent. */
export interface CardVersion {
  /** 1, 2, ...: an edit, an adjustment or a restore sends the number it starts from as `based_on`. */
  number: number;
  created_at: string;
  name: string;
  mana_cost: string | null;
  mana_value: number;
  type_line: string;
  rules_text: string;
  power: string | null;
  toughness: string | null;
  /** A planeswalker's starting loyalty (spec RN-57). */
  starting_loyalty: number | null;
  rarity: string;
  design_intent: string;
  rationale: string;
  /** Empty unless the card was made with high effort (spec RN-53). */
  design_notes: string;
  /** The notes may no longer match the card after an edit. */
  design_notes_outdated: boolean;
  comparables: Comparable[];
  power_indicator: PowerIndicator;
  power_justification: string;
  /** True after a manual edit, until a quick adjustment reassesses the indicator (spec RN-23). */
  power_outdated: boolean;
  origin: string;
  status: CardStatus;
  validation: ValidationResult;
  /** The failed automatic revision saved with this version (spec RN-15), or null. */
  revision_failure: RevisionFailure | null;
}

/** One text provider call linked to a card (spec RN-09). */
export interface TextUsageRecord {
  provider: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
  outcome: "ok" | "failed";
  created_at: string;
  /** From sending the request to the end of the answer or of the failure (spec RN-09). */
  seconds: number;
}

/** GET /api/cards/{id}: a card with its current version and its usage. */
export interface CardResponse {
  id: string;
  favorite: boolean;
  idea: string;
  color_identity: ColorLetter[];
  power_level: PowerLevel;
  generation_effort: GenerationEffort;
  current_version: CardVersion;
  usage: { text: TextUsageRecord[] };
}

/** One row of the library (spec RN-26). */
export interface LibraryCard {
  id: string;
  name: string;
  mana_cost: string;
  type_line: string;
  rarity: string;
  status: CardStatus;
  favorite: boolean;
  power_level: PowerLevel;
  /** The number of the current version. */
  version: number;
  created_at: string;
  /** When the current version was saved. */
  updated_at: string;
}

/** GET /api/cards?favorite=: the cards of the library, newest first. */
export interface LibraryResponse {
  cards: LibraryCard[];
}

/** GET /api/cards/{id}/versions: every version of a card, newest first (spec RN-25). */
export interface VersionsResponse {
  versions: CardVersion[];
}

/** PATCH /api/cards/{id}: either a favorite change alone, or text fields edited from version `based_on`. */
export type CardPatchRequest =
  | { favorite: boolean }
  | {
      based_on: number;
      name?: string;
      mana_cost?: string;
      type_line?: string;
      rules_text?: string;
      power?: string;
      toughness?: string;
      starting_loyalty?: number | null;
    };

/** PATCH /api/cards/{id} with edited text fields: only the fields that changed, and the version they start from. */
export type CardEditRequest = Extract<CardPatchRequest, { based_on: number }>;

/** POST /api/cards/{id}/versions/{n}/restore: `based_on` is the version the person is looking at. */
export interface RestoreRequest {
  based_on: number;
}

/** The quick adjustments of a card (spec RN-24). */
export type AdjustmentKind = "stronger" | "weaker" | "cheaper" | "more_expensive" | "simplify_text";

/** Body of POST /api/cards/{id}/adjustments: the adjustment and the version it starts from. */
export interface AdjustmentRequest {
  kind: AdjustmentKind;
  based_on: number;
}

/** One text model tried by the connection test (spec RN-08). */
export interface ModelConnectionResult {
  setting: "LLM_MODEL" | "LLM_MODEL_FAST";
  model: string;
  ok: boolean;
  code: string | null;
  message: string | null;
  setting_to_fix: "LLM_API_KEY" | "LLM_MODEL" | "LLM_MODEL_FAST" | null;
  seconds: number;
}

/** POST /api/status/connection-test: the main text model and, when set and different, the fast one. */
export interface ConnectionTestResponse {
  text: ModelConnectionResult[];
}
