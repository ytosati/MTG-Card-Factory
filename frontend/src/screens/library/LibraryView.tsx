// Library screen view: the saved cards as ruled rows on the night ground, the favorites filter and the deletion
// confirmed in place. Details: specs/spec.md, RN-26, RN-49 and "Screens" (Library); frontend/DESIGN.md, "Lists and
// tables".
import { useEffect, useId } from "react";
import type { CSSProperties, KeyboardEvent } from "react";

import type { LibraryCard } from "../../api/types";
import { seeded } from "../../components/card/Forging";
import { colorsOfCost, frameOf } from "../../components/card/NightCard";
import { cx } from "../../components/classNames";
import { EmptyCard } from "../../components/EmptyCard";
import { ManaCost } from "../../components/ManaCost";
import { Orbit, StarGlyph } from "../../components/Marks";
import { Notice } from "../../components/Notice";
import { Screen, screenStyles } from "../../components/Screen";
import { StatusIcon } from "../../components/StatusIcon";
import { VisuallyHidden } from "../../components/VisuallyHidden";
import { libraryCopy as copy } from "./copy";
import type { LibraryFilter } from "./copy";
import styles from "./LibraryView.module.css";

/** What the list shows: the cards being read, the read that failed, or the cards. */
export type LibraryListState =
  | { kind: "loading" }
  | { kind: "failed"; message: string }
  | { kind: "loaded"; cards: LibraryCard[] };

/** The deletion of one card: asked, sent, or refused with its cause. */
export type DeletionState =
  | { cardId: string; phase: "asking" }
  | { cardId: string; phase: "deleting" }
  | { cardId: string; phase: "failed"; message: string };

/**
 * An element to focus after a change: `heading`, `empty` (the empty state), or `open-`, `delete-` or `keep-` and a
 * card id. Each request carries a new `seq`, so asking for the same element twice moves focus again.
 */
export interface FocusRequest {
  target: string;
  seq: number;
}

interface LibraryViewProps {
  filter: LibraryFilter;
  list: LibraryListState;
  deletion: DeletionState | null;
  /** A failed favorite change, shown above the list. */
  problem: string | null;
  /** Read out by assistive technology, such as the name of the card just deleted. */
  announcement: string;
  focus: FocusRequest | null;
  onFilter: (filter: LibraryFilter) => void;
  onReload: () => void;
  onToggleFavorite: (card: LibraryCard) => void;
  onAskDelete: (card: LibraryCard) => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
}

const FILTERS: LibraryFilter[] = ["all", "favorites"];

// dateStyle and timeStyle keep the date and time short and in the reader's own time zone.
const CHANGED_FORMAT = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });

function changedAt(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : CHANGED_FORMAT.format(date);
}

/** The Library screen for one state of its read. */
export function LibraryView(props: LibraryViewProps) {
  const { filter, list, problem, announcement, focus, onFilter, onReload } = props;

  useEffect(() => {
    if (focus === null) return;
    document.querySelector<HTMLElement>(`[data-focus="${focus.target}"]`)?.focus();
  }, [focus]);

  return (
    <Screen>
      <h1 tabIndex={-1} data-focus="heading">
        {copy.title}
      </h1>{" "}
      <div className={cx(screenStyles.summaryRow, styles.top)}>
        <p className={screenStyles.summary}>{copy.summary}</p> <FilterChoice filter={filter} onFilter={onFilter} />
      </div>{" "}
      {list.kind === "loading" && <p role="status">{copy.loading[filter]}</p>}
      {list.kind === "failed" && (
        <div className={screenStyles.errorPanel}>
          <div role="alert">
            <p>{list.message}</p>
          </div>
          <button type="button" onClick={onReload}>
            {copy.tryAgain}
          </button>
        </div>
      )}
      {problem !== null && (
        <div className={styles.problem}>
          <Notice tone="danger">
            <p>{problem}</p>
          </Notice>
        </div>
      )}
      {list.kind === "loaded" &&
        (list.cards.length === 0 ? (
          <EmptyShelf filter={filter} onFilter={onFilter} />
        ) : (
          <Shelf {...props} cards={list.cards} />
        ))}
      <div className={styles.announcement} role="status">
        {announcement}
      </div>
    </Screen>
  );
}

/** All cards or only the favorites: a choice of one, each option wearing the orbit when chosen. */
function FilterChoice({ filter, onFilter }: { filter: LibraryFilter; onFilter: (filter: LibraryFilter) => void }) {
  const name = useId();
  return (
    <fieldset className={styles.filter}>
      <legend className={styles.filterLegend}>{copy.filterLegend}</legend>
      <div className={styles.filterOptions}>
        {FILTERS.map((option) => (
          <label key={option} className={styles.option} data-checked={option === filter ? "true" : "false"}>
            <input
              className={styles.srOnly}
              type="radio"
              name={name}
              value={option}
              checked={option === filter}
              onChange={() => onFilter(option)}
            />
            <Orbit checked={option === filter} className={styles.orbit} />
            <span className={styles.optionName}>{copy.filters[option]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** No cards to list: an empty slot on the shelf, what is missing and how to fill it. */
function EmptyShelf({ filter, onFilter }: { filter: LibraryFilter; onFilter: (filter: LibraryFilter) => void }) {
  const id = useId();
  const favorites = filter === "favorites";
  return (
    <section className={styles.empty} aria-labelledby={id}>
      <span className={styles.slot} aria-hidden="true">
        <EmptyCard colors={null} className={styles.slotCard}>
          <span className={styles.slotMark}>{favorites ? <FavoriteStar /> : <StarGlyph size={14} />}</span>
        </EmptyCard>
      </span>{" "}
      <div className={styles.emptyText}>
        <h2 id={id} className={styles.emptyTitle} tabIndex={-1} data-focus="empty">
          {favorites ? copy.noFavoritesTitle : copy.emptyTitle}
        </h2>{" "}
        <p className={styles.emptyLine}>{favorites ? copy.noFavoritesText : copy.emptyText}</p>{" "}
        {favorites ? (
          <button type="button" className={styles.quietButton} onClick={() => onFilter("all")}>
            {copy.noFavoritesAction}
          </button>
        ) : (
          <a className={styles.primaryLink} href="#/request">
            <StarGlyph size={10} className={styles.primaryStar} />
            {copy.emptyAction}
          </a>
        )}
      </div>
    </section>
  );
}

type ShelfProps = LibraryViewProps & { cards: LibraryCard[] };

/** The saved cards: a count, then one ruled row per card, newest first. */
function Shelf({ cards, filter, deletion, onToggleFavorite, onAskDelete, onCancelDelete, onConfirmDelete }: ShelfProps) {
  const id = useId();
  return (
    <section className={styles.shelf} aria-labelledby={id}>
      <h2 id={id} className={styles.count}>
        <StarGlyph size={8} className={styles.countStar} />
        {copy.count(cards.length, filter)}
      </h2>
      <ul className={styles.rows}>
        {cards.map((card, index) => (
          <CardRow
            key={card.id}
            card={card}
            index={index}
            deletion={deletion !== null && deletion.cardId === card.id ? deletion : null}
            onToggleFavorite={onToggleFavorite}
            onAskDelete={onAskDelete}
            onCancelDelete={onCancelDelete}
            onConfirmDelete={onConfirmDelete}
          />
        ))}
      </ul>
    </section>
  );
}

interface CardRowProps {
  card: LibraryCard;
  index: number;
  deletion: DeletionState | null;
  onToggleFavorite: (card: LibraryCard) => void;
  onAskDelete: (card: LibraryCard) => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
}

// The whole row opens the card through its name, which stretches over it; the buttons sit above that layer. The
// spaces between blocks keep words apart when the list is copied or read as one string.
function CardRow({ card, index, deletion, onToggleFavorite, onAskDelete, onCancelDelete, onConfirmDelete }: CardRowProps) {
  const rarity = card.rarity.toLowerCase();
  const rejected = card.status === "rejected";
  return (
    <li
      className={styles.row}
      data-favorite={card.favorite ? "true" : "false"}
      data-confirming={deletion !== null ? "true" : undefined}
      style={{ "--row-index": Math.min(index, 8) } as CSSProperties}
    >
      <CardMark id={card.id} cost={card.mana_cost} />{" "}
      <div className={styles.identity}>
        <a className={styles.name} href={`#/result/${card.id}`} data-focus={`open-${card.id}`}>
          <StarGlyph size={9} className={styles.nameStar} />
          {card.name}
        </a>{" "}
        <p className={styles.typeLine}>{card.type_line}</p>
      </div>{" "}
      <div className={styles.cost}>
        {card.mana_cost !== "" ? (
          <ManaCost cost={card.mana_cost} size="var(--mana-symbol-size-compact)" />
        ) : (
          <VisuallyHidden>{copy.noCost}</VisuallyHidden>
        )}
      </div>{" "}
      {/* Only a rejected card wears its verdict, so it stands out; an approved one says so to assistive technology. */}
      <ul className={styles.facts}>
        {rejected ? (
          <li className={styles.fact} data-status="rejected">
            <StatusIcon tone="danger" className={styles.factIcon} />
            {copy.statusWords.rejected}
          </li>
        ) : (
          <li className={styles.srOnly}>{copy.statusWords.approved}</li>
        )}{" "}
        <li className={styles.fact}>
          <span className={styles.rarityMark} data-rarity={rarity} aria-hidden="true" />
          {copy.rarityWord(rarity)}
        </li>{" "}
        <li className={styles.fact}>
          <span className={styles.factTerm}>
            {copy.powerAsked} <VisuallyHidden>{copy.powerLabel.toLowerCase()}:</VisuallyHidden>
          </span>{" "}
          {copy.powerWords[card.power_level]}
        </li>
      </ul>{" "}
      <p className={styles.changed}>
        <span>{copy.version(card.version)}</span>{" "}
        <span className={styles.changedSep} aria-hidden="true">
          ·
        </span>{" "}
        <span>
          {copy.changed} <time dateTime={card.updated_at}>{changedAt(card.updated_at)}</time>
        </span>
      </p>{" "}
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.favorite}
          aria-pressed={card.favorite}
          onClick={() => onToggleFavorite(card)}
        >
          <FavoriteStar />
          <VisuallyHidden>
            {copy.favorite} {card.name}
          </VisuallyHidden>
        </button>{" "}
        <button
          type="button"
          className={styles.delete}
          data-focus={`delete-${card.id}`}
          aria-expanded={deletion !== null}
          onClick={() => (deletion === null ? onAskDelete(card) : onCancelDelete())}
        >
          {copy.delete} <VisuallyHidden>{card.name}</VisuallyHidden>
        </button>
      </div>
      {deletion !== null && (
        <ConfirmDeletion card={card} deletion={deletion} onCancel={onCancelDelete} onConfirm={onConfirmDelete} />
      )}
    </li>
  );
}

/** Three stars of a miniature's art window, placed by the card's id, so each card keeps its own small sky. */
function skyOf(id: string): Record<`--${string}`, string> {
  let seed = 0;
  for (const char of id) seed = (Math.imul(seed, 31) + char.charCodeAt(0)) >>> 0;
  const random = seeded(seed);
  const at = () => `${Math.round(12 + random() * 76)}% ${Math.round(14 + random() * 72)}%`;
  return { "--star-1": at(), "--star-2": at(), "--star-3": at() };
}

/**
 * A night card in miniature, standing in for the art until a card has one: its face inside a band of the colors of
 * its cost, an art window lit faintly in them with a few stars, and the lines of a text box. Drawn only.
 */
function CardMark({ id, cost }: { id: string; cost: string }) {
  const style = { "--frame": frameOf(colorsOfCost(cost === "" ? null : cost)), ...skyOf(id) } as CSSProperties;
  return (
    <span className={styles.thumb} style={style} aria-hidden="true">
      <span className={styles.thumbFace}>
        <span className={styles.thumbArt} />
        <span className={styles.thumbText} />
      </span>
    </span>
  );
}

/** The star of a favorite: hollow at rest; violet with a cyan moon once chosen. Styled through aria-pressed. */
function FavoriteStar() {
  return (
    <svg className={styles.star} viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
      <path
        data-part="body"
        d="M12 2.5 14.6 8.6 21.2 9.2 16.2 13.6 17.7 20.1 12 16.7 6.3 20.1 7.8 13.6 2.8 9.2 9.4 8.6Z"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <circle data-part="moon" cx="20.5" cy="3.5" r="1.6" />
    </svg>
  );
}

interface ConfirmDeletionProps {
  card: LibraryCard;
  deletion: DeletionState;
  onCancel: () => void;
  onConfirm: () => void;
}

/** The deletion asked in place, naming the card; Escape keeps the card (spec RN-26, RN-49). */
function ConfirmDeletion({ card, deletion, onCancel, onConfirm }: ConfirmDeletionProps) {
  const id = useId();
  const deleting = deletion.phase === "deleting";
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape" || deleting) return;
    event.preventDefault();
    onCancel();
  };
  return (
    <div className={styles.confirm} role="group" aria-labelledby={`${id}-question`} onKeyDown={onKeyDown}>
      <StatusIcon tone="danger" className={styles.confirmIcon} />
      <div className={styles.confirmBody}>
        <p id={`${id}-question`} className={styles.confirmQuestion}>
          {copy.confirmQuestion} <span className={styles.confirmName}>{card.name}</span>?
        </p>{" "}
        <p className={styles.confirmDetail}>{copy.confirmDetail}</p>
        {deletion.phase === "failed" && (
          <p className={styles.confirmError} role="alert">
            {deletion.message}
          </p>
        )}
      </div>
      <div className={styles.confirmActions}>
        {/* aria-disabled, not disabled: a disabled button would drop the focus it holds while the request runs. */}
        <button
          type="button"
          className={styles.confirmDelete}
          aria-disabled={deleting}
          onClick={deleting ? undefined : onConfirm}
        >
          {deleting ? copy.deleting : copy.confirmDelete}
        </button>{" "}
        <button
          type="button"
          className={styles.keep}
          data-focus={`keep-${card.id}`}
          aria-disabled={deleting}
          onClick={deleting ? undefined : onCancel}
        >
          {copy.keep}
        </button>
      </div>
    </div>
  );
}
