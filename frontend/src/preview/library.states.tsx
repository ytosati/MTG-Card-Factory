// Preview states of the Library screen: the real view, fed by the contract sample and the preview fixtures; the
// favorites, the filter and the deletion respond in the gallery. Details: specs/spec.md, RN-26 and "Screens"
// (Library); specs/tasks.md, T70.
import { useState } from "react";

import type { LibraryCard, PowerLevel } from "../api/types";
import { library } from "../api/contract/samples";
import type { LibraryFilter } from "../screens/library/copy";
import { LibraryView } from "../screens/library/LibraryView";
import type { DeletionState, LibraryListState } from "../screens/library/LibraryView";
import { approvedCard, cardWithoutImage, designNotesCard, planeswalkerCard, rejectedCard } from "./fixtures";
import type { PreviewCard } from "./fixtureTypes";
import type { PreviewState } from "./types";

function entry(card: PreviewCard, favorite: boolean, power: PowerLevel, version: number, updatedAt: string): LibraryCard {
  const current = card.current_version;
  return {
    id: card.id,
    name: current.name,
    mana_cost: current.mana_cost ?? "",
    type_line: current.type_line,
    rarity: current.rarity,
    status: current.status,
    favorite,
    power_level: power,
    version,
    created_at: "2026-11-02T18:20:00Z",
    updated_at: updatedAt,
  };
}

const CARDS: LibraryCard[] = [
  entry(planeswalkerCard, true, "strong", 4, "2026-12-06T21:12:00Z"),
  { ...library.cards[0]!, favorite: true, updated_at: "2026-12-05T16:48:00Z" },
  entry(rejectedCard, false, "medium", 2, "2026-12-03T10:05:00Z"),
  entry(designNotesCard, false, "medium", 1, "2026-11-28T19:31:00Z"),
  entry(approvedCard, true, "casual", 3, "2026-11-20T08:54:00Z"),
  entry(cardWithoutImage, false, "casual", 1, "2026-11-12T22:17:00Z"),
];

interface Fixture {
  filter: LibraryFilter;
  list: LibraryListState;
  deletion?: DeletionState;
}

/** The view with local state, so stars, the filter and the deletion can be tried in the gallery. */
function LibraryPreview({ fixture }: { fixture: Fixture }) {
  const [filter, setFilter] = useState(fixture.filter);
  const [list, setList] = useState(fixture.list);
  const [deletion, setDeletion] = useState<DeletionState | null>(fixture.deletion ?? null);
  const [announcement, setAnnouncement] = useState("");
  const cards = list.kind === "loaded" ? list.cards : [];
  return (
    <LibraryView
      filter={filter}
      list={list}
      deletion={deletion}
      problem={null}
      announcement={announcement}
      focus={null}
      onFilter={(next) => {
        setFilter(next);
        setDeletion(null);
        setList({ kind: "loaded", cards: next === "favorites" ? CARDS.filter((card) => card.favorite) : CARDS });
      }}
      onReload={() => setList(fixture.list)}
      onToggleFavorite={(card) =>
        setList({
          kind: "loaded",
          cards: cards.map((item) => (item.id === card.id ? { ...item, favorite: !item.favorite } : item)),
        })
      }
      onAskDelete={(card) => setDeletion({ cardId: card.id, phase: "asking" })}
      onCancelDelete={() => setDeletion(null)}
      onConfirmDelete={() => {
        if (deletion === null) return;
        const removed = cards.find((card) => card.id === deletion.cardId);
        setList({ kind: "loaded", cards: cards.filter((card) => card.id !== deletion.cardId) });
        setAnnouncement(removed === undefined ? "" : `${removed.name} was deleted.`);
        setDeletion(null);
      }}
    />
  );
}

function state(id: string, name: string, fixture: Fixture): PreviewState {
  return { id, name, render: () => <LibraryPreview fixture={fixture} /> };
}

const FAVORITES = CARDS.filter((card) => card.favorite);

export const libraryStates: PreviewState[] = [
  state("list", "Saved cards", { filter: "all", list: { kind: "loaded", cards: CARDS } }),
  state("favorites", "Favorites", { filter: "favorites", list: { kind: "loaded", cards: FAVORITES } }),
  state("confirm-delete", "Confirm deletion", {
    filter: "all",
    list: { kind: "loaded", cards: CARDS },
    deletion: { cardId: CARDS[2]!.id, phase: "asking" },
  }),
  state("delete-failed", "Deletion refused", {
    filter: "all",
    list: { kind: "loaded", cards: CARDS },
    deletion: {
      cardId: CARDS[2]!.id,
      phase: "failed",
      message: "Card Factory could not be reached. Check that it is still running.",
    },
  }),
  state("favorites-empty", "No favorites", { filter: "favorites", list: { kind: "loaded", cards: [] } }),
  state("empty", "Empty library", { filter: "all", list: { kind: "loaded", cards: [] } }),
  state("loading", "Loading", { filter: "all", list: { kind: "loading" } }),
  state("failed", "Read failed", {
    filter: "all",
    list: { kind: "failed", message: "Card Factory could not be reached. Check that it is still running." },
  }),
];
