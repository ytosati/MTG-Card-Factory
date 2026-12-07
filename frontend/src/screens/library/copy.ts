// UI text of the Library screen (spec "Screens", Library).
import type { CardStatus, PowerLevel } from "../../api/types";

/** Which saved cards the Library lists. */
export type LibraryFilter = "all" | "favorites";

const RARITY_WORDS: Record<string, string> = {
  common: "Common",
  uncommon: "Uncommon",
  rare: "Rare",
  mythic: "Mythic",
};

export const libraryCopy = {
  title: "Library",
  summary: "Every saved card, newest first. Open one to see it whole.",
  filterLegend: "Show",
  filters: { all: "All cards", favorites: "Favorites" } as Record<LibraryFilter, string>,
  loading: { all: "Loading the library…", favorites: "Loading the favorites…" } as Record<LibraryFilter, string>,
  tryAgain: "Try again",
  unreadable: "Card Factory sent a library that could not be read. Try again.",
  unknownFailure: "The library could not be loaded. Try again.",
  count: (count: number, filter: LibraryFilter): string => {
    const noun = filter === "favorites" ? "favorite" : "card";
    return `${count} ${count === 1 ? noun : `${noun}s`}`;
  },
  emptyTitle: "No saved cards yet",
  emptyText: "Every card you generate is saved here, ready to open again.",
  emptyAction: "Request a card",
  noFavoritesTitle: "No favorites yet",
  noFavoritesText: "Mark a card with its star in All cards to list it here.",
  noFavoritesAction: "Show all cards",
  rarityWord: (rarity: string): string => RARITY_WORDS[rarity] ?? rarity.charAt(0).toUpperCase() + rarity.slice(1),
  statusWords: { approved: "Approved", rejected: "Rejected" } as Record<CardStatus, string>,
  /** The power level a card was requested at, in the words of the Request screen; not an assessment. */
  powerAsked: "Asked",
  powerLabel: "Power level",
  powerWords: { casual: "Casual", medium: "Medium", strong: "Strong" } as Record<PowerLevel, string>,
  noCost: "No mana cost",
  version: (number: number): string => `Version ${number}`,
  changed: "Changed",
  favorite: "Favorite",
  delete: "Delete",
  confirmQuestion: "Delete",
  confirmDetail: "Its versions go with it. This cannot be undone.",
  confirmDelete: "Delete card",
  deleting: "Deleting…",
  keep: "Keep it",
  deleted: (name: string): string => `${name} was deleted.`,
  favoriteFailed: (name: string): string => `The favorite mark of ${name} could not be saved.`,
};
