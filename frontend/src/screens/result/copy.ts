// UI text of the Result screen (spec "Screens", Result and Adjustments and versions).
import type { AdjustmentKind, PowerIndicator } from "../../api/types";

const ORIGIN_WORDS: Record<string, string> = {
  generated: "Generated",
  revised: "Revised",
  edited: "Edited",
  adjusted: "Adjusted",
  restored: "Restored",
};

const ADJUSTMENT_NAMES: Record<AdjustmentKind, string> = {
  stronger: "Stronger",
  weaker: "Weaker",
  cheaper: "Cheaper",
  more_expensive: "More expensive",
  simplify_text: "Simplify text",
};

/** How a version came to be, in words; an origin this screen does not know is shown capitalized. */
function originWord(origin: string): string {
  return ORIGIN_WORDS[origin] ?? origin.charAt(0).toUpperCase() + origin.slice(1);
}

/** How a saved version is judged, said after a change. */
function verdictOf(status: "approved" | "rejected", causes: number): string {
  if (status === "approved") return "Approved: it passes every check.";
  return `Rejected: ${causes === 1 ? "1 cause" : `${causes} causes`}, listed under Validation.`;
}

/** A version number as the version list writes it: 01, 02, ... */
function plateNumber(number: number): string {
  return String(number).padStart(2, "0");
}

/** The verdict of a saved change in a few words, said beside the control that asked for it. */
function shortVerdict(status: "approved" | "rejected", causes: number): string {
  if (status === "approved") return "Approved";
  return `Rejected, ${causes === 1 ? "1 cause" : `${causes} causes`}`;
}

export const resultCopy = {
  title: "Result",
  /** The summary under the title: what the version shown is (null while the card is read). */
  summary: (number: number | null, origin: string): string => {
    if (number === null) return "A saved card, with its checks, its power and how it was made.";
    if (number === 1) return "The card as generated, with its checks, its power and how it was made.";
    const how = origin === "" ? "" : `, ${originWord(origin).toLowerCase()}`;
    return `Version ${number}${how}. Its checks, its power and how it was made.`;
  },
  backToLibrary: "Library",
  draftPreview: "Unsaved preview",
  rarityLabel: "Rarity",
  newRequest: "Start a blank request",
  requestFromCard: "New request from this card",
  requestFromCardHint: "Opens Request with this card's idea, colors, power and effort.",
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
  outdated: "Possibly outdated",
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
  /** The column names a phone shows; the full ones above stay the accessible names. */
  usageShort: { call: "Call", model: "Model", input: "In", output: "Out", seconds: "Sec" },
  usageFailed: "Failed",
  usageTotal: "Total",

  // The version shown and how it came to be.
  versionLine: (number: number, origin: string): string =>
    origin === "" ? `Version ${number}` : `Version ${number} · ${originWord(origin)}`,
  originWord,

  // Editing the card text (spec RN-23).
  edit: "Edit text",
  editingHeading: (number: number): string => `Editing version ${number}`,
  editLabels: {
    name: "Name",
    mana_cost: "Mana cost",
    type_line: "Type line",
    rules_text: "Rules text",
    power: "Power",
    toughness: "Toughness",
    starting_loyalty: "Starting loyalty",
  },
  costHint: "Symbols in braces, such as {2}{G}{W}. Leave empty for no cost.",
  costPreviewLabel: "As drawn",
  costNotDrawn: "Not read as mana symbols",
  costEmpty: "No cost",
  printedOrderLabel: "Printed order",
  usePrintedOrder: "Use printed order",
  rulesHint: "One ability per line.",
  loyaltyHint: "Planeswalkers only.",
  statsHint: "Creatures, Vehicles and Spacecraft only.",
  loyaltyInvalid: "Enter a whole number, or leave it empty.",
  saveHint:
    "Saving checks the card again at once, with no provider call. The power indicator and the design notes are kept and marked possibly outdated.",
  save: (number: number): string => `Save as version ${number}`,
  saving: "Saving…",
  cancel: "Cancel",
  livePreview: "The card shows your changes as you type.",
  nothingChanged: "Nothing was changed, so no version was saved.",
  editFailedTitle: "The edit was not saved.",

  // What the last change saved, shown and read out.
  edited: (number: number, status: "approved" | "rejected", causes: number): string =>
    `Saved as version ${number}. ${verdictOf(status, causes)}`,
  adjusted: (kind: AdjustmentKind, number: number, status: "approved" | "rejected", causes: number): string =>
    `${ADJUSTMENT_NAMES[kind]}: saved as version ${number}. ${verdictOf(status, causes)}`,
  restored: (from: number, number: number, status: "approved" | "rejected", causes: number): string =>
    `Version ${from} restored as version ${number}. ${verdictOf(status, causes)}`,
  /** The same outcome in a few words, beside the adjustment or the version list. */
  adjustedHere: (kind: AdjustmentKind, number: number, status: "approved" | "rejected", causes: number): string =>
    `${ADJUSTMENT_NAMES[kind]}: version ${number} saved. ${shortVerdict(status, causes)}.`,
  restoredHere: (from: number, number: number, status: "approved" | "rejected", causes: number): string =>
    `Version ${from} restored as version ${number}. ${shortVerdict(status, causes)}.`,
  changedTitle: "The card changed.",

  // The power indicator after an edit (spec RN-23, CA-55).
  powerOutdatedHint: "The card was edited after this assessment. A quick adjustment assesses it again.",

  // Quick adjustments (spec RN-24, RN-50).
  adjustHeading: "Quick adjustments",
  adjustAxes: { power: "Power", cost: "Cost", text: "Text" },
  adjustmentName: (kind: AdjustmentKind): string => ADJUSTMENT_NAMES[kind],
  adjustHint: "Each asks the text model for a new version, checks it and assesses its power again.",
  /** Read before the power axis's value, which is the indicator's assessment. */
  adjustAssessed: "Assessed as",
  adjustOutdated: "possibly outdated",
  adjustSuggested: (words: string): string => `Suggested: the card is assessed as ${words.toLowerCase()}.`,
  adjustBusyEditing: "Save or cancel the edit first.",
  adjusting: (kind: AdjustmentKind): string => `Adjusting: ${ADJUSTMENT_NAMES[kind].toLowerCase()}`,
  adjustingDetail: "The text model is writing a new version. Other changes wait until it ends.",
  adjustFailedTitle: "The adjustment did not complete. The card is unchanged.",
  adjustFailed: "The adjustment failed.",
  adjustLost: "The adjustment could no longer be followed. The card is shown as it is now.",
  settingLabel: "Setting to fix:",
  checkOnStatusBefore: ". Check it on",
  statusLink: "Status",
  checkOnStatusAfter: ".",

  // The version history (spec RN-25).
  versionsHeading: "Versions",
  versionsLoading: "Loading the versions…",
  versionsUnreadable: "Card Factory sent versions that could not be read. Try again.",
  versionsFailed: "The versions could not be loaded. Try again.",
  versionCount: (count: number): string => `${count} ${count === 1 ? "version" : "versions"}, newest first`,
  versionsHint: "Restoring an earlier version saves it again as the newest one; no version is lost.",
  versionName: (number: number): string => `Version ${number}`,
  plateNumber,
  current: "Current",
  restore: "Restore",
  restoring: "Restoring",
  sameAs: (number: number): string => `Same as ${plateNumber(number)}`,
  sameAsSpoken: (number: number): string => `Same as version ${number}`,
  noTextChange: "Card text unchanged",
  changeNames: {
    name: "Name",
    mana_cost: "Mana cost",
    type_line: "Type line",
    rules_text: "Rules text",
    stats: "Power and toughness",
    starting_loyalty: "Loyalty",
    rarity: "Rarity",
  },
  changed: "changed",
  changeTo: "to",
  noValue: "none",
  restoreFailedTitle: "The version was not restored.",
  noCost: "No mana cost",
  statusWords: { approved: "Approved", rejected: "Rejected" },
  savedAt: "Saved",
};
