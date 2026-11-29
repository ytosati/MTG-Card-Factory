// @vitest-environment jsdom
// Tests for the Result screen, card text part (spec RN-09, RN-12, RN-13, RN-14, RN-15, RN-22, RN-48,
// RN-49, RN-53; CA-11, CA-16, CA-27, CA-29, CA-58, CA-134). T67, T146, T158, T179.
//
// Component API under test (frontend/src/screens/ResultScreen.tsx):
//   <ResultScreen cardId={string} />
// - A level-1 heading names Result. The screen reads GET /api/cards/{cardId}.
// - It shows the card text in rules format (name, mana cost, type line, rules text, power and
//   toughness or a planeswalker's loyalty), the artist credit "Card Factory", the status (Approved or
//   Rejected) with the cause messages of a rejected card, the design intent, the rationale, the design
//   notes when present (marked "Possibly outdated" after an edit), the names of the comparables, the
//   power indicator as words (Too strong, In range, Too weak, never the raw code) with its
//   justification, and the text usage records (provider, model, input and output tokens, seconds with
//   one decimal).
// - The revision failure saved with the current version is shown in an alert with its message.
// - A failed or unreadable card answer shows a readable failure in an alert.
//
// Mocks are built from the contract samples (plan section 6).
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ResultScreen } from "./ResultScreen";
import type { CardResponse, TextUsageRecord } from "../api/types";
import { cardGenerated, errorNotFound, jobGenerationDone, jobGenerationRevisionFailed } from "../api/contract/samples";
import { calledUrl, jsonResponse, stubFetchByPath, textResponse } from "../test/fetchMock";

type CardShape = CardResponse;
type CardVersionShape = CardResponse["current_version"];

/** The card id the Request screen hands over: the one in the done job's result. */
const CARD_ID = jobGenerationDone.result.card;

/** The sample's usage with seconds of its own, so the one-decimal display is visible (the sample has 0.0). */
const USAGE_RECORDS: TextUsageRecord[] = cardGenerated.usage.text.map((record, index) => ({
  ...record,
  seconds: [2.34, 7.05][index] ?? 1,
}));

const generatedCard: CardShape = { ...cardGenerated, usage: { text: USAGE_RECORDS } };

let fetchMock: ReturnType<typeof stubFetchByPath>;

function withVersion(overrides: Partial<CardVersionShape>, usage: CardShape["usage"] = generatedCard.usage): CardShape {
  return { ...cardGenerated, current_version: { ...cardGenerated.current_version, ...overrides }, usage };
}

const rejectedCard = withVersion({
  mana_value: 5,
  status: "rejected",
  validation: {
    status: "rejected",
    checks_run: ["mana_cost", "color_identity", "name"],
    causes: [
      { check: "mana_cost", code: "mana_value_mismatch", message: "The stated mana value 5 does not match the cost {2}{G}{W}." },
      { check: "name", code: "existing_name", message: "The name is the name of an existing card." },
    ],
    skipped: [],
  },
});

const tooStrongCard = withVersion({
  power_indicator: "too_strong",
  power_justification: "Stronger than Lanternroot Shaman and Glowmoss Herder at the same cost.",
});

/** Installs a backend whose GET /api/cards/{id} answers `answer`, then renders the screen. */
async function renderCard(answer: CardShape | (() => Promise<Response>)) {
  fetchMock = stubFetchByPath({
    [`/api/cards/${CARD_ID}`]: typeof answer === "function" ? answer : async () => jsonResponse(answer),
  });
  render(<ResultScreen cardId={CARD_ID} />);
}

async function renderShown(card: CardShape) {
  await renderCard(card);
  await screen.findAllByText(card.current_version.name, { exact: false });
}

function mainText(): string {
  return (screen.getByRole("main").textContent ?? "").replace(/\s+/g, " ");
}

/** Text plus the text alternatives of symbols (alt, aria-label), so a cost drawn as symbols still counts. */
function shownCost(): string {
  const main = screen.getByRole("main");
  const alternatives = Array.from(main.querySelectorAll<HTMLElement>("[alt], [aria-label]"))
    .map((element) => element.getAttribute("alt") ?? element.getAttribute("aria-label") ?? "")
    .join("");
  return `${main.textContent ?? ""}\n${alternatives}`;
}

function alertText(): string {
  return screen
    .queryAllByRole("alert")
    .map((element) => element.textContent ?? "")
    .join(" ");
}

/** A token count as shown: plain or with a thousands separator. */
function countPattern(value: number): RegExp {
  const plain = String(value);
  const grouped = plain.replace(/\B(?=(\d{3})+(?!\d))/g, "[,.\\s  ]?");
  return new RegExp(`(^|\\D)${grouped}(\\D|$)`);
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// ---------------------------------------------------------------------------------------------

describe("ResultScreen: card text (RN-12, RN-13, RN-49)", () => {
  it("RN-49: has a level-1 heading naming Result and reads GET /api/cards/{id}", async () => {
    await renderShown(generatedCard);

    expect(screen.getByRole("heading", { level: 1, name: /result/i })).toBeTruthy();
    const reads = fetchMock.mock.calls.map((call) => calledUrl(call[0]).split("?")[0]);
    expect(reads).toContain(`/api/cards/${CARD_ID}`);
  });

  it("RN-12: shows the name, mana cost, type line, rules text, power and toughness", async () => {
    await renderShown(generatedCard);
    const version = cardGenerated.current_version;

    const text = mainText();
    expect(text).toContain(version.name);
    expect(shownCost()).toContain(version.mana_cost);
    expect(text).toContain(version.type_line);
    expect(text).toContain(version.rules_text);
    expect(text).toMatch(/(^|\D)2\s*\/\s*3(\D|$)/);
  });

  it("CA-27: shows the design intent, the rationale and every comparable used", async () => {
    await renderShown(generatedCard);
    const version = cardGenerated.current_version;

    const text = mainText();
    expect(text).toContain(version.design_intent);
    expect(text).toContain(version.rationale);
    for (const comparable of version.comparables) expect(text).toContain(comparable.name);
  });

  it("RN-12: a card with no power and toughness and no mana cost shows neither, and never null or undefined", async () => {
    await renderShown(
      withVersion({
        name: "Hollow Lantern Grove",
        mana_cost: null,
        mana_value: 0,
        type_line: "Land",
        rules_text: "{T}: Add {G} or {W}.",
        power: null,
        toughness: null,
      }),
    );

    const text = mainText();
    expect(text).toContain("Hollow Lantern Grove");
    expect(text).toContain("{T}: Add {G} or {W}.");
    expect(text).not.toMatch(/\bnull\b|\bundefined\b|NaN/);
  });

  it("RN-12: odd characters, hybrid and Phyrexian symbols and every line of a long rules text are shown verbatim", async () => {
    const lines = [
      "Flying, vigilance",
      "{G/W}, {T}: Create a 1/1 green and white Spirit creature token. ({G/W} can be paid with either {G} or {W}.)",
      "{G/P}: This creature gets +1/+1 until end of turn — once each turn.",
      `“Quoted” <b>markup</b> & Æther’s lamp: ${"lantern ".repeat(400).trim()}`,
    ];
    const name = "Æther-Lit Wanderer’s “Lamp”";
    await renderShown(withVersion({ name, mana_cost: "{X}{2}{G/W}{G/P}", rules_text: lines.join("\n") }));

    const text = mainText();
    expect(text).toContain(name);
    expect(shownCost()).toContain("{X}{2}{G/W}{G/P}");
    for (const line of lines) expect(text).toContain(line);
    expect(document.querySelector("main b")).toBeNull();
  });
});

describe("ResultScreen: artist credit (RN-48, CA-58)", () => {
  it("CA-58: shows Card Factory as the artist with the card text", async () => {
    await renderShown(generatedCard);
    expect(mainText()).toMatch(/(artist|illustrat\w*)(\s+by)?\W*Card Factory/i);
  });
});

describe("ResultScreen: validation result (RN-14, RN-15)", () => {
  it("RN-14: an approved card is shown as approved and not as rejected", async () => {
    await renderShown(generatedCard);

    const text = mainText();
    expect(text).toMatch(/\bapproved\b/i);
    expect(text).not.toMatch(/\brejected\b/i);
  });

  it("RN-14, RN-15: a rejected card is shown as rejected with every cause, and not as approved", async () => {
    await renderShown(rejectedCard);

    const text = mainText();
    expect(text).toMatch(/\brejected\b/i);
    expect(text).not.toMatch(/\bapproved\b/i);
    for (const cause of rejectedCard.current_version.validation.causes) expect(text).toContain(cause.message);
  });

  it("CA-11: the revision failure saved with the current version is shown in an alert, beside its causes", async () => {
    const failure = jobGenerationRevisionFailed.result.revision_failure;
    await renderShown({ ...rejectedCard, current_version: { ...rejectedCard.current_version, revision_failure: failure } });

    expect(alertText()).toContain(failure.message);
    const text = mainText();
    expect(text).toMatch(/\brejected\b/i);
    for (const cause of rejectedCard.current_version.validation.causes) expect(text).toContain(cause.message);
  });

  it("RN-15: with no revision failure no failure notice is shown", async () => {
    await renderShown(generatedCard);

    expect(mainText()).not.toContain(jobGenerationRevisionFailed.result.revision_failure.message);
    expect(alertText().trim()).toBe("");
  });
});

describe("ResultScreen: power indicator (RN-22, CA-29)", () => {
  it("CA-29: an in-range card shows the indicator in words with its justification citing a comparable", async () => {
    await renderShown(generatedCard);

    const text = mainText();
    expect(text).toMatch(/\bin range\b/i);
    expect(text).toContain(cardGenerated.current_version.power_justification);
  });

  it("CA-29: a too-strong indicator is shown and the card stays approved", async () => {
    await renderShown(tooStrongCard);

    const text = mainText();
    expect(text).toMatch(/\btoo strong\b/i);
    expect(text).toContain(tooStrongCard.current_version.power_justification);
    expect(text).toMatch(/\bapproved\b/i);
    expect(text).not.toMatch(/\brejected\b/i);
  });

  it("CA-29: a too-weak indicator is shown in words", async () => {
    await renderShown(withVersion({ power_indicator: "too_weak" }));
    expect(mainText()).toMatch(/\btoo weak\b/i);
  });

  it("RN-22: the raw indicator codes are never shown", async () => {
    for (const indicator of ["too_strong", "in_range", "too_weak"] as const) {
      await renderShown(withVersion({ power_indicator: indicator }));
      expect(mainText()).not.toContain(indicator);
      cleanup();
    }
  });
});

describe("ResultScreen: text usage (RN-09, CA-16)", () => {
  it("CA-16: shows the provider, model and input and output tokens of each text call", async () => {
    await renderShown(generatedCard);

    const text = mainText();
    expect(text).toMatch(/usage|tokens/i);
    for (const record of generatedCard.usage.text) {
      expect(text).toContain(record.provider);
      expect(text).toContain(record.model);
      expect(text).toMatch(countPattern(record.input_tokens));
      expect(text).toMatch(countPattern(record.output_tokens));
    }
  });

  it("CA-16: a draft and its revision show as separate records, including a failed call", async () => {
    const records = [
      ...generatedCard.usage.text,
      {
        provider: "openai",
        model: "fake-text-model-1",
        input_tokens: 2990,
        output_tokens: 402,
        outcome: "failed" as const,
        created_at: "2000-01-01T00:00:00Z",
        seconds: 30,
      },
    ];
    await renderShown(withVersion({}, { text: records }));

    const text = mainText();
    for (const record of records) {
      expect(text).toMatch(countPattern(record.input_tokens));
      expect(text).toMatch(countPattern(record.output_tokens));
    }
  });

  it("CA-134: shows the seconds of each call with one decimal", async () => {
    await renderShown(generatedCard);

    const cells = screen.getAllByRole("row").map((row) => (row.textContent ?? "").replace(/\s+/g, " "));
    for (const record of generatedCard.usage.text) {
      expect(cells.some((cell) => cell.includes(record.model) && cell.includes(record.seconds.toFixed(1)))).toBe(true);
    }
    expect(screen.getByRole("columnheader", { name: /seconds/i })).toBeTruthy();
  });

  it("RN-09: a card with no usage records still shows the card, with no null or undefined", async () => {
    await renderShown(withVersion({}, { text: [] }));
    expect(mainText()).not.toMatch(/\bnull\b|\bundefined\b|NaN/);
  });
});

describe("ResultScreen: planeswalker loyalty and design notes (RN-53, RN-57)", () => {
  const planeswalker = withVersion({
    name: "Orrin, Keeper of Embers",
    mana_cost: "{2}{R}{R}",
    type_line: "Legendary Planeswalker — Orrin",
    rules_text: "+1: Orrin deals 1 damage to any target.\n−3: Create two 1/1 red Elemental creature tokens.",
    power: null,
    toughness: null,
    starting_loyalty: 4,
  });

  it("RN-57: a planeswalker shows its starting loyalty in the card text", async () => {
    await renderShown(planeswalker);

    const text = mainText();
    expect(text).toMatch(/loyalty\s*4\b/i);
    expect(text).not.toMatch(/\bnull\b|\bundefined\b/);
  });

  it("RN-53: design notes are shown when present", async () => {
    const notes = "The tokens let Orrin protect himself while his plus ability wears the table down.";
    await renderShown(withVersion({ design_notes: notes }));

    expect(screen.getByRole("heading", { name: /design notes/i })).toBeTruthy();
    expect(mainText()).toContain(notes);
    expect(mainText()).not.toMatch(/possibly outdated/i);
  });

  it("RN-53: a card with no design notes shows no design notes part", async () => {
    await renderShown(generatedCard);
    expect(screen.queryByRole("heading", { name: /design notes/i })).toBeNull();
  });

  it("RN-53: design notes left behind by an edit carry the possibly-outdated mark", async () => {
    await renderShown(withVersion({ design_notes: "Notes of the first draft.", design_notes_outdated: true }));
    expect(mainText()).toMatch(/possibly outdated/i);
  });
});

describe("ResultScreen: failures reading the card (RN-10)", () => {
  it("RN-10: an unknown card shows the cause in an alert", async () => {
    await renderCard(async () => jsonResponse(errorNotFound, 404));
    await waitFor(() => expect(alertText()).toContain(errorNotFound.error.message));
  });

  it("RN-10: an answer that is not JSON shows a readable failure", async () => {
    await renderCard(async () => textResponse("<html>gateway</html>", 502));
    await waitFor(() => expect(alertText().trim()).not.toBe(""));
    expect(alertText()).not.toContain("<html>");
  });

  it("RN-10: a malformed card answer (no current version) shows a failure, never a half card", async () => {
    await renderCard(async () => jsonResponse({ id: CARD_ID, usage: { text: [] } }));
    await waitFor(() => expect(alertText().trim()).not.toBe(""));
    const text = mainText();
    expect(text).not.toMatch(/\bundefined\b|\bnull\b|NaN/);
    expect(text).not.toMatch(/\bapproved\b/i);
  });
});
