// @vitest-environment jsdom
// Tests for the changes made on the Result screen: an edit revalidated at once, the possibly-outdated mark of the power
// indicator, a restore saved as a new version and a quick adjustment, failed or done (spec RN-23, RN-24, RN-25;
// CA-12, CA-13, CA-30, CA-55). T69.
//
// Component API under test (frontend/src/screens/ResultScreen.tsx): <ResultScreen cardId={string} />
// - "Edit text" opens the editable fields; "Save as version N" sends PATCH /api/cards/{id} with the changed fields
//   and `based_on`, the number of the version shown, and shows the saved version with its verdict.
// - "Restore version N" sends POST /api/cards/{id}/versions/{n}/restore with `based_on`; the list of versions
//   (GET /api/cards/{id}/versions) then shows the restore as the current version.
// - "Cheaper" (and the other adjustments) sends POST /api/cards/{id}/adjustments with `kind` and `based_on` and follows
//   GET /api/jobs/{id}; a failed job shows its cause and keeps the version shown.
// - A change refused with `card_changed` shows its message and reads the card again.
//
// Mocks are built from the contract samples (plan section 6).
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ResultScreen } from "./ResultScreen";
import type { AdjustmentJobResponse, CardResponse, VersionsResponse } from "../api/types";
import {
  cardChanged,
  cardEditedMalformedCost,
  cardGenerated,
  cardVersions,
  jobAdjustmentCardChanged,
  jobAdjustmentDone,
  jobGenerationKeyRejected,
} from "../api/contract/samples";
import { calledUrl, jsonResponse, stubFetchByPath } from "../test/fetchMock";
import type { RouteAnswer } from "../test/fetchMock";

const CARD_ID = cardGenerated.id;
const CARD_PATH = `/api/cards/${CARD_ID}`;
const VERSIONS_PATH = `${CARD_PATH}/versions`;
const JOB_PATH = `/api/jobs/${jobAdjustmentDone.id}`;

const [restoredVersion, editedVersion, firstVersion] = cardVersions.versions;

/** Versions 2 and 1: the history after the malformed cost edit. */
const versionsAfterEdit: VersionsResponse = { versions: [editedVersion!, firstVersion!] };

/** The card after version 1 was restored over the edit: version 3, approved again. */
const restoredCard: CardResponse = { ...cardGenerated, current_version: restoredVersion! };

/** The card after a quick adjustment of the edited card: version 3, assessed again, so no longer marked. */
const adjustedCard: CardResponse = {
  ...cardGenerated,
  current_version: { ...cardGenerated.current_version, number: 3, origin: "adjusted", mana_cost: "{1}{G}{W}", mana_value: 3 },
};

/** The adjustment job as POST /api/cards/{id}/adjustments answers it, before it runs. */
const adjustmentAccepted: AdjustmentJobResponse = { ...jobAdjustmentDone, status: "queued", progress: 0, result: null };

/** An adjustment job failed with a provider error: the cause and the setting to fix. */
const adjustmentFailed: AdjustmentJobResponse = { ...jobAdjustmentCardChanged, error: jobGenerationKeyRejected.error };

let fetchMock: ReturnType<typeof stubFetchByPath>;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** GET answers `card`; any other method on the card path answers `onChange`. */
function cardRoute(card: () => CardResponse, onChange?: (init?: RequestInit) => Promise<Response>): RouteAnswer {
  return async (_url: string, init?: RequestInit) => {
    if ((init?.method ?? "GET") === "GET" || onChange === undefined) return jsonResponse(card());
    return onChange(init);
  };
}

async function renderScreen(routes: Record<string, RouteAnswer>, name: string) {
  fetchMock = stubFetchByPath(routes);
  render(<ResultScreen cardId={CARD_ID} />);
  await screen.findByRole("button", { name: /edit text/i });
  await screen.findAllByText(name, { exact: false });
}

/** The calls made with a method other than GET, as [method, path, body]. */
function changesSent(): Array<[string, string, unknown]> {
  return fetchMock.mock.calls
    .filter(([, init]) => (init?.method ?? "GET") !== "GET")
    .map(([input, init]) => [init?.method ?? "GET", calledUrl(input), init?.body ? JSON.parse(String(init.body)) : null]);
}

function mainText(): string {
  return (screen.getByRole("main").textContent ?? "").replace(/\s+/g, " ");
}

function powerSection(): HTMLElement {
  return screen.getByRole("heading", { name: /power indicator/i }).closest("section")!;
}

function versionsList(): HTMLElement {
  return screen.getByRole("list", { name: /versions/i });
}

describe("ResultScreen: edit with revalidation (RN-23, CA-12, CA-55)", () => {
  it("CA-12: a cost edited to a malformed value is saved from the version shown and shown rejected with its cause, with no provider call", async () => {
    let card: CardResponse = cardGenerated;
    await renderScreen(
      {
        [CARD_PATH]: cardRoute(
          () => card,
          async () => {
            card = cardEditedMalformedCost;
            return jsonResponse(cardEditedMalformedCost);
          },
        ),
        [VERSIONS_PATH]: versionsAfterEdit,
      },
      cardGenerated.current_version.name,
    );
    expect(mainText()).not.toMatch(/\brejected\b/i);

    fireEvent.click(screen.getByRole("button", { name: /edit text/i }));
    fireEvent.change(screen.getByRole("textbox", { name: /^mana cost$/i }), { target: { value: "{1}{G" } });
    fireEvent.click(screen.getByRole("button", { name: /save/i }));

    const cause = cardEditedMalformedCost.current_version.validation.causes[0]!.message;
    await waitFor(() => expect(mainText()).toContain(cause));
    expect(mainText()).toMatch(/\brejected\b/i);
    expect(changesSent()).toEqual([["PATCH", CARD_PATH, { based_on: 1, mana_cost: "{1}{G" }]]);
    const called = fetchMock.mock.calls.map(([input]) => calledUrl(input));
    expect(called.some((url) => url.includes("/adjustments") || url.includes("/generations"))).toBe(false);
  });

  it("CA-55: after an edit the power indicator is still shown, marked possibly outdated", async () => {
    let card: CardResponse = cardGenerated;
    await renderScreen(
      {
        [CARD_PATH]: cardRoute(
          () => card,
          async () => {
            card = cardEditedMalformedCost;
            return jsonResponse(cardEditedMalformedCost);
          },
        ),
        [VERSIONS_PATH]: versionsAfterEdit,
      },
      cardGenerated.current_version.name,
    );
    expect(within(powerSection()).queryByText(/possibly outdated/i)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /edit text/i }));
    fireEvent.change(screen.getByRole("textbox", { name: /^mana cost$/i }), { target: { value: "{1}{G" } });
    fireEvent.click(screen.getByRole("button", { name: /save/i }));

    await waitFor(() => expect(within(powerSection()).getByText(/possibly outdated/i)).toBeTruthy());
    expect(powerSection().textContent).toMatch(/in range/i);
    expect(within(powerSection()).getByText(cardEditedMalformedCost.current_version.power_justification)).toBeTruthy();
  });

  it("RN-25: an edit refused because the card changed shows the message and the current version", async () => {
    let card: CardResponse = cardGenerated;
    await renderScreen(
      {
        [CARD_PATH]: cardRoute(
          () => card,
          async () => {
            card = restoredCard;
            return jsonResponse(cardChanged, 409);
          },
        ),
        [VERSIONS_PATH]: cardVersions,
      },
      cardGenerated.current_version.name,
    );

    fireEvent.click(screen.getByRole("button", { name: /edit text/i }));
    fireEvent.change(screen.getByRole("textbox", { name: /^name$/i }), { target: { value: "Vellwood Lampwarden" } });
    fireEvent.click(screen.getByRole("button", { name: /save/i }));

    await waitFor(() => expect(mainText()).toContain(cardChanged.error.message));
    await waitFor(() => expect(mainText()).toMatch(/version 3 · restored/i));
    expect(mainText()).not.toContain("Vellwood Lampwarden");
  });
});

describe("ResultScreen: versions and restore (RN-25, CA-13)", () => {
  it("CA-13: restoring version 1 sends the version shown and appears as a new current version, revalidated", async () => {
    let card: CardResponse = cardEditedMalformedCost;
    let versions: VersionsResponse = versionsAfterEdit;
    await renderScreen(
      {
        [CARD_PATH]: cardRoute(() => card),
        [VERSIONS_PATH]: async () => jsonResponse(versions),
        [`${CARD_PATH}/versions/1/restore`]: async () => {
          card = restoredCard;
          versions = cardVersions;
          return jsonResponse(restoredCard, 201);
        },
      },
      cardEditedMalformedCost.current_version.name,
    );
    await waitFor(() => expect(within(versionsList()).getAllByRole("listitem")).toHaveLength(2));

    fireEvent.click(screen.getByRole("button", { name: /restore version 1/i }));

    await waitFor(() => expect(within(versionsList()).getAllByRole("listitem")).toHaveLength(3));
    expect(changesSent()).toEqual([["POST", `${CARD_PATH}/versions/1/restore`, { based_on: 2 }]]);
    const newest = within(versionsList()).getAllByRole("listitem")[0]!;
    expect(newest.textContent).toMatch(/version 3/i);
    expect(newest.textContent).toMatch(/restored/i);
    expect(newest.textContent).toMatch(/current/i);
    expect(within(newest).queryByRole("button", { name: /restore/i })).toBeNull();
    expect(screen.getByRole("button", { name: /restore version 2/i })).toBeTruthy();
    const verdict = screen.getByRole("heading", { name: /^validation$/i }).closest("section")!;
    expect(verdict.textContent).toMatch(/\bapproved\b/i);
  });
});

describe("ResultScreen: quick adjustments (RN-24, CA-30, CA-55)", () => {
  it("CA-30: a failed adjustment shows its cause and keeps the version shown", async () => {
    await renderScreen(
      {
        [CARD_PATH]: cardRoute(() => cardEditedMalformedCost),
        [VERSIONS_PATH]: versionsAfterEdit,
        [`${CARD_PATH}/adjustments`]: async () => jsonResponse(adjustmentAccepted, 202),
        [JOB_PATH]: adjustmentFailed,
      },
      cardEditedMalformedCost.current_version.name,
    );

    fireEvent.click(screen.getByRole("button", { name: /^cheaper$/i }));

    const cause = jobGenerationKeyRejected.error.error.message;
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain(cause));
    expect(changesSent()).toEqual([["POST", `${CARD_PATH}/adjustments`, { kind: "cheaper", based_on: 2 }]]);
    expect(mainText()).toMatch(/version 2 · edited/i);
    expect(within(powerSection()).getByText(/possibly outdated/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: /^cheaper$/i }).getAttribute("aria-disabled")).toBeNull();
  });

  it("CA-30, CA-55: a done adjustment shows the new version, whose indicator is no longer marked", async () => {
    let card: CardResponse = cardEditedMalformedCost;
    await renderScreen(
      {
        [CARD_PATH]: cardRoute(() => card),
        [VERSIONS_PATH]: async () => jsonResponse({ versions: [adjustedCard.current_version, ...versionsAfterEdit.versions] }),
        [`${CARD_PATH}/adjustments`]: async () => {
          card = adjustedCard;
          return jsonResponse(adjustmentAccepted, 202);
        },
        [JOB_PATH]: jobAdjustmentDone,
      },
      cardEditedMalformedCost.current_version.name,
    );
    expect(within(powerSection()).getByText(/possibly outdated/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /^cheaper$/i }));

    await waitFor(() => expect(mainText()).toMatch(/version 3 · adjusted/i));
    expect(within(powerSection()).queryByText(/possibly outdated/i)).toBeNull();
    expect(mainText()).not.toContain(cardEditedMalformedCost.current_version.validation.causes[0]!.message);
  });
});
