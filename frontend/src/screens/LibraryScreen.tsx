// Library screen container: reads the saved cards, changes favorites, deletes cards and hands each state to the view.
// Details: specs/spec.md, RN-25, RN-26, CA-31 and "Screens" (Library); specs/plan.md, section 6.
import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError, deleteCard, listCards, setFavorite } from "../api/client";
import type { LibraryCard, PowerLevel } from "../api/types";
import { libraryCopy as copy } from "./library/copy";
import type { LibraryFilter } from "./library/copy";
import { LibraryView } from "./library/LibraryView";
import type { DeletionState, FocusRequest, LibraryListState } from "./library/LibraryView";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isPowerLevel(value: unknown): value is PowerLevel {
  return value === "casual" || value === "medium" || value === "strong";
}

function readLibraryCard(value: unknown): LibraryCard | null {
  if (!isRecord(value)) return null;
  const { id, name, mana_cost, type_line, rarity, status, favorite, power_level, version, created_at, updated_at } = value;
  if (!isString(id) || !isString(name) || name === "" || !isString(type_line) || !isString(rarity)) return null;
  if (status !== "approved" && status !== "rejected") return null;
  if (typeof favorite !== "boolean" || !isPowerLevel(power_level)) return null;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) return null;
  if (!isString(created_at) || !isString(updated_at)) return null;
  // A card with no cost (such as a land) may come as null or as an empty text.
  if (mana_cost !== null && !isString(mana_cost)) return null;
  return {
    id,
    name,
    mana_cost: mana_cost ?? "",
    type_line,
    rarity,
    status,
    favorite,
    power_level,
    version,
    created_at,
    updated_at,
  };
}

/** The cards of a library answer, or null when it is not shaped like the contract (never a half list). */
export function readLibrary(value: unknown): LibraryCard[] | null {
  if (!isRecord(value) || !Array.isArray(value.cards)) return null;
  const cards = value.cards.map(readLibraryCard);
  return cards.every((card): card is LibraryCard => card !== null) ? cards : null;
}

function messageOf(reason: unknown, fallback: string): string {
  return reason instanceof Error ? reason.message : fallback;
}

function withFavorite(list: LibraryListState, cardId: string, favorite: boolean): LibraryListState {
  if (list.kind !== "loaded") return list;
  return { kind: "loaded", cards: list.cards.map((card) => (card.id === cardId ? { ...card, favorite } : card)) };
}

/** The Library screen: every saved card, or only the favorites (spec RN-26). */
export function LibraryScreen() {
  const [filter, setFilter] = useState<LibraryFilter>("all");
  const [list, setList] = useState<LibraryListState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [deletion, setDeletion] = useState<DeletionState | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [focus, setFocus] = useState<FocusRequest | null>(null);
  const focusSeq = useRef(0);
  // The list as last shown, so the end of a deletion finds the neighbours of the card it removed.
  const listRef = useRef(list);
  useEffect(() => {
    listRef.current = list;
  }, [list]);

  const requestFocus = useCallback((target: string) => {
    focusSeq.current += 1;
    setFocus({ target, seq: focusSeq.current });
  }, []);

  useEffect(() => {
    let active = true;
    setList({ kind: "loading" });
    listCards(filter === "favorites" ? true : undefined).then(
      (answer) => {
        if (!active) return;
        const cards = readLibrary(answer);
        setList(cards === null ? { kind: "failed", message: copy.unreadable } : { kind: "loaded", cards });
      },
      (reason: unknown) => {
        if (active) setList({ kind: "failed", message: messageOf(reason, copy.unknownFailure) });
      },
    );
    return () => {
      active = false;
    };
  }, [filter, attempt]);

  const chooseFilter = useCallback((next: LibraryFilter) => {
    setDeletion(null);
    setProblem(null);
    setFilter(next);
  }, []);

  // The button that asked for the reload disappears while loading, so focus goes to the heading.
  const reload = useCallback(() => {
    setAttempt((value) => value + 1);
    requestFocus("heading");
  }, [requestFocus]);

  // The star changes at once and turns back if the change is refused. A card listed among the favorites stays
  // listed until the list is read again, so its star can be set back.
  const toggleFavorite = useCallback((card: LibraryCard) => {
    const next = !card.favorite;
    setProblem(null);
    setList((current) => withFavorite(current, card.id, next));
    setFavorite(card.id, next).catch((reason: unknown) => {
      setList((current) => withFavorite(current, card.id, !next));
      setProblem(`${copy.favoriteFailed(card.name)} ${messageOf(reason, "")}`.trim());
    });
  }, []);

  const askDelete = useCallback(
    (card: LibraryCard) => {
      setDeletion({ cardId: card.id, phase: "asking" });
      requestFocus(`keep-${card.id}`);
    },
    [requestFocus],
  );

  const cancelDelete = useCallback(() => {
    if (deletion === null || deletion.phase === "deleting") return;
    setDeletion(null);
    requestFocus(`delete-${deletion.cardId}`);
  }, [deletion, requestFocus]);

  /** Removes a deleted card and gives focus to the card after it, the one before it, or the empty state. */
  const removed = useCallback(
    (cardId: string) => {
      const current = listRef.current;
      setDeletion(null);
      if (current.kind !== "loaded") return;
      const index = current.cards.findIndex((card) => card.id === cardId);
      const rest = current.cards.filter((card) => card.id !== cardId);
      const neighbour = rest[index] ?? rest[index - 1];
      setList({ kind: "loaded", cards: rest });
      setAnnouncement(copy.deleted(current.cards[index]?.name ?? ""));
      requestFocus(neighbour === undefined ? "empty" : `open-${neighbour.id}`);
    },
    [requestFocus],
  );

  const confirmDelete = useCallback(() => {
    if (deletion === null || deletion.phase === "deleting") return;
    const { cardId } = deletion;
    setDeletion({ cardId, phase: "deleting" });
    deleteCard(cardId).then(
      () => removed(cardId),
      (reason: unknown) => {
        // A card already gone, deleted from another tab, leaves the list all the same.
        if (reason instanceof ApiError && reason.code === "not_found") removed(cardId);
        else setDeletion({ cardId, phase: "failed", message: messageOf(reason, copy.unknownFailure) });
      },
    );
  }, [deletion, removed]);

  return (
    <LibraryView
      filter={filter}
      list={list}
      deletion={deletion}
      problem={problem}
      announcement={announcement}
      focus={focus}
      onFilter={chooseFilter}
      onReload={reload}
      onToggleFavorite={toggleFavorite}
      onAskDelete={askDelete}
      onCancelDelete={cancelDelete}
      onConfirmDelete={confirmDelete}
    />
  );
}
