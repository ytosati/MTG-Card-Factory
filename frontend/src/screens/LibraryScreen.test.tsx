// @vitest-environment jsdom
// Tests for the Library screen (spec RN-25, RN-26, RN-49; CA-31). T70.
//
// Component under test (frontend/src/screens/LibraryScreen.tsx): <LibraryScreen />
// - Reads GET /api/cards (GET /api/cards?favorite=true once "Favorites" is chosen) and lists each card with a link
//   to its Result screen.
// - A favorite is a toggle button (aria-pressed) that sends PATCH /api/cards/{id} with {favorite} alone.
// - Delete asks in place, naming the card; Escape keeps it; the confirmed deletion sends DELETE and the card leaves
//   the list, with focus on the next card.
//
// Mocks are built from the contract samples (plan section 6).
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LibraryScreen } from "./LibraryScreen";
import type { LibraryCard } from "../api/types";
import { cardGenerated, library } from "../api/contract/samples";
import { calledUrl, jsonResponse, stubFetchByPath } from "../test/fetchMock";

const lantern: LibraryCard = library.cards[0]!;
const ember: LibraryCard = {
  ...lantern,
  id: "00000000-0000-4000-8000-0000000000e1",
  name: "Emberglass Courier",
  mana_cost: "{1}{R}",
  type_line: "Creature — Goblin Scout",
  rarity: "uncommon",
  status: "rejected",
  favorite: true,
  power_level: "casual",
  version: 3,
};

interface Call {
  url: string;
  method: string;
  body: unknown;
}

/** A backend whose library answers `all`, or `favorites` when asked for them; it records each call. */
function stubLibrary(all: LibraryCard[], favorites: LibraryCard[] = all.filter((card) => card.favorite)) {
  const calls: Call[] = [];
  const fetchMock = stubFetchByPath({
    "/api/cards": async (url: string, init?: RequestInit) => {
      calls.push({ url, method: init?.method ?? "GET", body: undefined });
      return jsonResponse({ cards: url.includes("favorite=true") ? favorites : all });
    },
    "/api/cards/": async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined });
      if (method === "DELETE") return new Response(null, { status: 204 });
      return jsonResponse(cardGenerated);
    },
  });
  return { fetchMock, calls };
}

function row(name: string): HTMLElement {
  const link = screen.getByRole("link", { name: new RegExp(name) });
  const item = link.closest("li");
  if (item === null) throw new Error(`no row for ${name}`);
  return item;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Library screen (RN-26)", () => {
  it("CA-31: lists each saved card with its facts and a link to its Result screen", async () => {
    const { fetchMock } = stubLibrary([lantern, ember]);
    render(<LibraryScreen />);

    expect(screen.getByRole("heading", { level: 1, name: "Library" })).toBeTruthy();
    const link = await screen.findByRole("link", { name: new RegExp(lantern.name) });
    expect(link.getAttribute("href")).toBe(`#/result/${lantern.id}`);
    expect(fetchMock.mock.calls.map((call) => calledUrl(call[0]))).toContain("/api/cards");

    const item = within(row(lantern.name));
    expect(item.getByText(lantern.type_line)).toBeTruthy();
    expect(item.getByRole("img", { name: /Mana cost/ })).toBeTruthy();
    expect(item.getByText("Rare")).toBeTruthy();
    expect(item.getByText("Approved")).toBeTruthy();
    expect(within(row(ember.name)).getByText("Rejected")).toBeTruthy();
  });

  it("CA-31: the favorites filter reads only the favorites, and a star is saved with no new version", async () => {
    const { calls } = stubLibrary([lantern, ember]);
    render(<LibraryScreen />);
    await screen.findByRole("link", { name: new RegExp(lantern.name) });

    const star = within(row(lantern.name)).getByRole("button", { name: `Favorite ${lantern.name}` });
    expect(star.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(star);
    expect(star.getAttribute("aria-pressed")).toBe("true");
    await waitFor(() => expect(calls.some((call) => call.method === "PATCH")).toBe(true));
    const patch = calls.find((call) => call.method === "PATCH")!;
    expect(patch.url).toBe(`/api/cards/${lantern.id}`);
    expect(patch.body).toEqual({ favorite: true });

    fireEvent.click(screen.getByRole("radio", { name: "Favorites" }));
    await screen.findByRole("link", { name: new RegExp(ember.name) });
    expect(screen.queryByRole("link", { name: new RegExp(lantern.name) })).toBeNull();
    expect(calls.some((call) => call.method === "GET" && call.url === "/api/cards?favorite=true")).toBe(true);
  });

  it("CA-31: a deletion names the card, Escape keeps it, and once confirmed the card leaves the list", async () => {
    const { calls } = stubLibrary([lantern, ember]);
    render(<LibraryScreen />);
    await screen.findByRole("link", { name: new RegExp(lantern.name) });

    const remove = within(row(lantern.name)).getByRole("button", { name: `Delete ${lantern.name}` });
    fireEvent.click(remove);
    let confirm = screen.getByRole("group", { name: new RegExp(lantern.name) });
    expect(document.activeElement).toBe(within(confirm).getByRole("button", { name: "Keep it" }));
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(screen.queryByRole("group", { name: new RegExp(lantern.name) })).toBeNull();
    expect(document.activeElement).toBe(remove);

    fireEvent.click(remove);
    confirm = screen.getByRole("group", { name: new RegExp(lantern.name) });
    await act(async () => {
      fireEvent.click(within(confirm).getByRole("button", { name: "Delete card" }));
    });

    await waitFor(() => expect(screen.queryByRole("link", { name: new RegExp(lantern.name) })).toBeNull());
    expect(calls.filter((call) => call.method === "DELETE").map((call) => call.url)).toEqual([`/api/cards/${lantern.id}`]);
    expect(document.activeElement).toBe(screen.getByRole("link", { name: new RegExp(ember.name) }));
  });
});
