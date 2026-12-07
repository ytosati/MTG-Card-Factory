// Tests for the helpers of the Result screen's changes: the printed order of a typed cost, the stats a type line
// calls for, and what changed between two versions (spec RN-23, RN-25, RN-57).
import { describe, expect, it } from "vitest";

import { cardVersions } from "../../api/contract/samples";
import { printedOrderOf, sameAsOf, statsOfType, versionChangesOf } from "./changes";

const [restoredVersion, editedVersion, firstVersion] = cardVersions.versions;

describe("printedOrderOf (RN-23)", () => {
  it("puts X, then the generic number, {C} and {S} before the colored symbols, which keep their typed order", () => {
    expect(printedOrderOf("{G}{2}")).toBe("{2}{G}");
    expect(printedOrderOf("{W}{U}{X}{1}")).toBe("{X}{1}{W}{U}");
    expect(printedOrderOf("{U}{S}{C}{3}")).toBe("{3}{C}{S}{U}");
    expect(printedOrderOf("{G/W}{G/P}{2}")).toBe("{2}{G/W}{G/P}");
  });

  it("says nothing for a cost already in printed order, an empty one or one not read as symbols", () => {
    expect(printedOrderOf("{2}{G}{W}")).toBeNull();
    expect(printedOrderOf("{U}{W}")).toBeNull();
    expect(printedOrderOf("")).toBeNull();
    expect(printedOrderOf("{1}{G")).toBeNull();
  });
});

describe("statsOfType (RN-57)", () => {
  it("calls for power and toughness on creatures, Vehicles and Spacecraft, and for loyalty on planeswalkers", () => {
    expect(statsOfType("Creature — Elf Druid")).toEqual({ powerToughness: true, loyalty: false });
    expect(statsOfType("Artifact — Vehicle")).toEqual({ powerToughness: true, loyalty: false });
    expect(statsOfType("Artifact — Spacecraft")).toEqual({ powerToughness: true, loyalty: false });
    expect(statsOfType("Legendary Planeswalker — Ajani")).toEqual({ powerToughness: false, loyalty: true });
    expect(statsOfType("Instant")).toEqual({ powerToughness: false, loyalty: false });
  });
});

describe("versionChangesOf and sameAsOf (RN-25)", () => {
  it("names the changed cost with both values, and finds the earlier version a restore repeats", () => {
    expect(versionChangesOf(editedVersion!, firstVersion!)).toEqual([{ field: "mana_cost", from: "{2}{G}{W}", to: "{1}{G" }]);
    expect(versionChangesOf(restoredVersion!, editedVersion!)).toEqual([{ field: "mana_cost", from: "{1}{G", to: "{2}{G}{W}" }]);
    expect(sameAsOf(restoredVersion!, cardVersions.versions)).toBe(1);
    expect(sameAsOf(editedVersion!, cardVersions.versions)).toBeNull();
  });

  it("says power and toughness and a renamed card in words", () => {
    const changed = { ...firstVersion!, name: "Vellwood Lampwarden", toughness: "4" };
    expect(versionChangesOf(changed, firstVersion!)).toEqual([
      { field: "name" },
      { field: "stats", from: "2/3", to: "2/4" },
    ]);
  });
});
