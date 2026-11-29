// @vitest-environment jsdom
// Tests for the move from the Request screen to the Result screen in the shell (spec RN-11, RN-15,
// RN-49; CA-11, CA-26). T65, T67, T158.
//
// Assumed shell behavior: with a ready database the navigation offers Request at "#/request". When the
// Request screen's generation job ends done, the shell opens the Result screen (level-1 heading
// "Result") for the card of the job result, at "#/result/<id>". The revision failure is read from the
// card, so it shows again when that address is opened later.
// Mocks are built from the contract samples (plan section 6).
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { App } from "./App";
import type { CardResponse, GenerationJobResponse } from "./api/types";
import {
  cardGenerated,
  generationAccepted,
  jobGenerationDone,
  jobGenerationRevisionFailed,
  statusWithSources,
} from "./api/contract/samples";
import { calledUrl, jsonResponse, stubFetchByPath } from "./test/fetchMock";

/** The card id of the done job's result; GET /api/cards/{id} answers it with the card sample. */
const CARD_ID = jobGenerationDone.result.card;

/** The generated card with the revision failure of the job saved with its current version (spec RN-15). */
const cardWithRevisionFailure: CardResponse = {
  ...cardGenerated,
  current_version: { ...cardGenerated.current_version, revision_failure: jobGenerationRevisionFailed.result.revision_failure },
};

function installBackend(job: GenerationJobResponse, card: CardResponse = cardGenerated) {
  return stubFetchByPath({
    "/api/status": statusWithSources,
    "/api/heartbeat": async () => new Response(null, { status: 204 }),
    "/api/generations": async () => jsonResponse(generationAccepted, 202),
    "/api/jobs/": async () => jsonResponse(job),
    [`/api/cards/${CARD_ID}`]: async () => jsonResponse(card),
  });
}

function alertText(): string {
  return screen
    .queryAllByRole("alert")
    .map((element) => element.textContent ?? "")
    .join(" ");
}

async function sendRequest() {
  const idea = await screen.findByRole("textbox", { name: /idea/i });
  fireEvent.change(idea, { target: { value: "A clockwork lantern that builds small servants." } });
  fireEvent.click(screen.getByLabelText(/^\s*colorless\b/i));
  const select = screen.queryByRole("combobox", { name: /power level/i }) as HTMLSelectElement | null;
  if (select !== null) {
    const option = Array.from(select.options).find((item) => item.textContent?.trim().toLowerCase() === "casual");
    fireEvent.change(select, { target: { value: option?.value } });
  } else {
    fireEvent.click(screen.getByRole("radio", { name: /^\s*casual\b/i }));
  }
  fireEvent.click(within(screen.getByRole("group", { name: /generation effort/i })).getByRole("radio", { name: /^\s*low\b/i }));
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /generate/i }));
  });
}

afterEach(() => {
  cleanup();
  window.location.hash = "";
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("App: Request to Result (RN-11, RN-49)", () => {
  it("RN-11: with a ready database the navigation offers Request, which opens the Request screen", async () => {
    installBackend(jobGenerationDone);
    window.location.hash = "#/request";
    render(<App />);

    expect(await screen.findByRole("heading", { level: 1, name: /request/i })).toBeTruthy();
    const nav = screen.getByRole("navigation", { name: "Screens" });
    const request = within(nav).getByRole("link", { name: "Request" });
    expect(request.getAttribute("href")).toBe("#/request");
  });

  it("RN-11: a generation job that ends done opens the Result screen with the generated card", async () => {
    const fetchMock = installBackend(jobGenerationDone);
    window.location.hash = "#/request";
    render(<App />);
    await sendRequest();

    expect(await screen.findByRole("heading", { level: 1, name: /result/i })).toBeTruthy();
    expect((await screen.findAllByText(cardGenerated.current_version.name, { exact: false })).length).toBeGreaterThan(0);
    const reads = fetchMock.mock.calls.map((call) => calledUrl(call[0]).split("?")[0]);
    expect(reads).toContain(`/api/cards/${CARD_ID}`);
    expect(screen.queryByRole("heading", { level: 1, name: /request/i })).toBeNull();
  });

  it("RN-15: after a failed revision the Result screen shows the failure saved with the card", async () => {
    installBackend(jobGenerationRevisionFailed, cardWithRevisionFailure);
    window.location.hash = "#/request";
    render(<App />);
    await sendRequest();

    expect(await screen.findByRole("heading", { level: 1, name: /result/i })).toBeTruthy();
    const message = jobGenerationRevisionFailed.result.revision_failure.message;
    await waitFor(() => expect(alertText()).toContain(message));
  });

  it("CA-11: opening #/result/<id> again, as after a reload, still shows the revision failure", async () => {
    installBackend(jobGenerationDone, cardWithRevisionFailure);
    window.location.hash = `#/result/${CARD_ID}`;
    render(<App />);

    expect(await screen.findByRole("heading", { level: 1, name: /result/i })).toBeTruthy();
    const message = jobGenerationRevisionFailed.result.revision_failure.message;
    await waitFor(() => expect(alertText()).toContain(message));
  });
});

describe("App: a new request from a card (RN-58, CA-90)", () => {
  it("CA-90: the Result screen opens the Request screen filled with the card's request, and nothing is sent", async () => {
    const card: CardResponse = {
      ...cardGenerated,
      id: CARD_ID,
      idea: "a squirrel that hoards artifacts",
      color_identity: ["G"],
      power_level: "medium",
      generation_effort: "low",
    };
    const fetchMock = installBackend(jobGenerationDone, card);
    window.location.hash = `#/result/${CARD_ID}`;
    render(<App />);

    const link = await screen.findByRole("link", { name: /new request from this card/i });
    act(() => {
      window.location.hash = link.getAttribute("href") ?? "";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });

    const idea = (await screen.findByRole("textbox", { name: /idea/i })) as HTMLTextAreaElement;
    expect(idea.value).toBe("a squirrel that hoards artifacts");
    expect((screen.getByLabelText(/^\s*green\b/i) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText(/^\s*white\b/i) as HTMLInputElement).checked).toBe(false);
    const power = within(screen.getByRole("group", { name: /power level/i }));
    expect((power.getByRole("radio", { name: /^\s*medium\b/i }) as HTMLInputElement).checked).toBe(true);
    const effort = within(screen.getByRole("group", { name: /generation effort/i }));
    expect((effort.getByRole("radio", { name: /^\s*low\b/i }) as HTMLInputElement).checked).toBe(true);
    expect(fetchMock.mock.calls.some((call) => calledUrl(call[0]).includes("/api/generations"))).toBe(false);
  });
});
