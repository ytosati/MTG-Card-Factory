// Typed API client base: every request goes to the local application under /api/.
// Details: specs/plan.md, section 6.
import type {
  AdjustmentJobResponse,
  AdjustmentRequest,
  CardEditRequest,
  CardPatchRequest,
  ConnectionTestResponse,
  ErrorEnvelope,
  GenerationJobResponse,
  GenerationRequest,
  HeartbeatRequest,
  JobResponse,
  RestoreRequest,
  SetupResponse,
  StatusResponse,
} from "./types";

/** An error response that carried the error envelope; callers branch on `code`, never on `message`. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly setting: string | null;
  /** Each invalid request field with its messages (code `validation`), or null. */
  readonly fields: Record<string, string[]> | null;

  constructor(status: number, envelope: ErrorEnvelope["error"]) {
    super(envelope.message);
    this.name = "ApiError";
    this.status = status;
    this.code = envelope.code;
    this.setting = envelope.setting;
    this.fields = envelope.fields;
  }
}

const UNREACHABLE_MESSAGE = "Card Factory could not be reached. Check that it is still running.";
const UNREADABLE_MESSAGE = "Card Factory sent a response that could not be read.";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function envelopeError(body: unknown): ErrorEnvelope["error"] | null {
  if (!isRecord(body) || !isRecord(body.error)) return null;
  const { code, message, setting, fields } = body.error;
  if (typeof code !== "string" || typeof message !== "string") return null;
  return {
    code,
    message,
    setting: typeof setting === "string" ? setting : null,
    fields: isRecord(fields) ? (fields as Record<string, string[]>) : null,
  };
}

function parseJson(text: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false };
  }
}

type Method = "GET" | "POST" | "PATCH" | "DELETE";

/** Sends a request and returns its JSON body (undefined for 204), or rejects with ApiError or a readable Error. */
async function requestJson<T>(path: string, method: Method, body?: object): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  let response: Response;
  let text: string;
  try {
    // no-store: each screen visit must see the configuration as it is now (spec RN-08, CA-73).
    response = await fetch(path, {
      method,
      cache: "no-store",
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    text = await response.text();
  } catch {
    throw new Error(UNREACHABLE_MESSAGE);
  }

  if (response.status === 204) return undefined as T;
  const parsed = parseJson(text);
  if (!response.ok) {
    const envelope = parsed.ok ? envelopeError(parsed.value) : null;
    if (envelope) throw new ApiError(response.status, envelope);
    throw new Error(`${UNREADABLE_MESSAGE} (HTTP ${response.status})`);
  }
  if (!parsed.ok) throw new Error(UNREADABLE_MESSAGE);
  return parsed.value as T;
}

function getJson<T>(path: string): Promise<T> {
  return requestJson<T>(path, "GET");
}

function postJson<T>(path: string, body: object): Promise<T> {
  return requestJson<T>(path, "POST", body);
}

/** GET /api/status: the current configuration, read again on every call. */
export function getStatus(): Promise<StatusResponse> {
  return getJson<StatusResponse>("/api/status");
}

/**
 * POST /api/status/connection-test: one minimal call per text model, answered when they are done (spec RN-08).
 * A text setting to fix rejects with ApiError `config_invalid` naming the setting, and no call is made.
 */
export function testConnection(): Promise<ConnectionTestResponse> {
  return postJson<ConnectionTestResponse>("/api/status/connection-test", {});
}

/** GET /api/setup: database readiness, build job, sizes and settings to fix (spec RN-28). */
export function getSetup(): Promise<SetupResponse> {
  return getJson<SetupResponse>("/api/setup");
}

/** POST /api/setup/build: starts the database build, or returns the one that runs (spec RN-28). */
export function startBuild(): Promise<JobResponse> {
  return postJson<JobResponse>("/api/setup/build", {});
}

/** GET /api/jobs/{id}: progress, result and error of a long operation. */
export function getJob(id: string): Promise<JobResponse> {
  return getJson<JobResponse>(`/api/jobs/${encodeURIComponent(id)}`);
}

/** POST /api/generations: starts a card generation job (spec RN-11). */
export function startGeneration(request: GenerationRequest): Promise<GenerationJobResponse> {
  return postJson<GenerationJobResponse>("/api/generations", request);
}

/** GET /api/cards/{id}: the card with its current version and usage, as sent; callers check its shape. */
export function getCard(id: string): Promise<unknown> {
  return getJson<unknown>(`/api/cards/${encodeURIComponent(id)}`);
}

/**
 * GET /api/cards: the saved cards, newest first, as sent; callers check their shape (spec RN-26).
 * `favorite` true keeps only the favorites; without it every card is listed.
 */
export function listCards(favorite?: boolean): Promise<unknown> {
  return getJson<unknown>(favorite === undefined ? "/api/cards" : `/api/cards?favorite=${String(favorite)}`);
}

/** PATCH /api/cards/{id} with the favorite alone: no new version is saved (spec RN-25). Answers the card. */
export function setFavorite(id: string, favorite: boolean): Promise<unknown> {
  const body: CardPatchRequest = { favorite };
  return requestJson<unknown>(`/api/cards/${encodeURIComponent(id)}`, "PATCH", body);
}

/**
 * PATCH /api/cards/{id} with edited text fields: saves one new version, revalidated with no provider call (spec RN-23).
 * Answers the card as sent; a change saved since `based_on` rejects with ApiError `card_changed` (RN-25).
 */
export function editCard(id: string, edit: CardEditRequest): Promise<unknown> {
  return requestJson<unknown>(`/api/cards/${encodeURIComponent(id)}`, "PATCH", edit);
}

/** GET /api/cards/{id}/versions: every version of the card, newest first, as sent (spec RN-25). */
export function listVersions(id: string): Promise<unknown> {
  return getJson<unknown>(`/api/cards/${encodeURIComponent(id)}/versions`);
}

/** POST /api/cards/{id}/versions/{n}/restore: saves version n again as a new version and answers the card (spec RN-25). */
export function restoreVersion(id: string, number: number, request: RestoreRequest): Promise<unknown> {
  return postJson<unknown>(`/api/cards/${encodeURIComponent(id)}/versions/${number}/restore`, request);
}

/** POST /api/cards/{id}/adjustments: starts a quick adjustment job (spec RN-24, RN-50). */
export function startAdjustment(id: string, request: AdjustmentRequest): Promise<AdjustmentJobResponse> {
  return postJson<AdjustmentJobResponse>(`/api/cards/${encodeURIComponent(id)}/adjustments`, request);
}

/** DELETE /api/cards/{id}: removes the card and its versions (spec RN-26). */
export function deleteCard(id: string): Promise<void> {
  return requestJson<void>(`/api/cards/${encodeURIComponent(id)}`, "DELETE");
}

const HEARTBEAT_BODY: HeartbeatRequest = {};

/** POST /api/heartbeat: tells the application a tab is still open (spec RN-41). Rejects when it fails. */
export async function sendHeartbeat(): Promise<void> {
  // keepalive lets the request outlive the page on pagehide; sendBeacon cannot send JSON (see plan section 6).
  const response = await fetch("/api/heartbeat", {
    method: "POST",
    keepalive: true,
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(HEARTBEAT_BODY),
  });
  if (!response.ok) throw new Error(`Heartbeat failed (HTTP ${response.status})`);
}
