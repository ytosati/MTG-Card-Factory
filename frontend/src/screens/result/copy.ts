// UI text of the Result screen (spec "Screens", Result).
import type { PowerIndicator } from "../../api/types";

export const resultCopy = {
  title: "Result",
  summary: "The card as generated, with its checks, its power and how it was made.",
  rarityLabel: "Rarity",
  newRequest: "Start a blank request",
  requestFromCard: "New request from this card",
  loading: "Loading the card…",
  tryAgain: "Try again",
  unreadableCard: "Card Factory sent a card that could not be read. Try again.",
  unknownFailure: "The card could not be loaded. Try again.",
  revisionFailureTitle: "The automatic revision did not complete.",
  validationHeading: "Validation",
  checksRun: "Checks run",
  checkName: (code: string): string => {
    const words = code.replace(/_/g, " ");
    return words.charAt(0).toUpperCase() + words.slice(1);
  },
  approved: "Approved.",
  checksPassed: (count: number): string =>
    count > 0 ? `${count} ${count === 1 ? "check" : "checks"} passed.` : "No check found a problem.",
  rejected: "Rejected.",
  causesCount: (count: number): string =>
    count > 0 ? `${count} ${count === 1 ? "cause" : "causes"}:` : "No cause was recorded.",
  powerHeading: "Power indicator",
  cardLabel: "The card",
  powerWords: { too_weak: "Too weak", in_range: "In range", too_strong: "Too strong" } as Record<PowerIndicator, string>,
  /** The three states of the indicator on its one line; the assessed one is lit and also said in words. */
  powerScale: { too_weak: "Weak", in_range: "In range", too_strong: "Strong" } as Record<PowerIndicator, string>,
  powerAssessed: (words: string): string => `Assessed as ${words.toLowerCase()}.`,
  noJustification: "No justification was recorded.",
  powerHint: "Assessed by the text model against the comparables. It does not affect validation.",
  designHeading: "Design",
  intentHeading: "Intent",
  noIntent: "No design intent was recorded.",
  rationaleHeading: "Rationale",
  noRationale: "No rationale was recorded.",
  notesHeading: "Design notes",
  notesOutdated: "Possibly outdated",
  notesOutdatedHint: "The card was edited after these notes were written.",
  comparablesHeading: "Comparables",
  noComparables: "No comparables are recorded for this card.",
  usageHeading: "Text usage",
  noUsage: "No text usage is recorded for this card.",
  usageCall: "Call",
  usageProviderModel: "Provider and model",
  usageInput: "Input tokens",
  usageOutput: "Output tokens",
  usageSeconds: "Seconds",
  usageFailed: "Failed",
  usageTotal: "Total",
};
