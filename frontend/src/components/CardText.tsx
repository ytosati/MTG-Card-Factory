// The card text in rules format, in the manner of a card page on Scryfall (spec "Screens", Result).
import { useId } from "react";

import type { CardVersion } from "../api/types";
import { RulesText } from "./card/NightCard";
import { cx } from "./classNames";
import styles from "./CardText.module.css";
import { ManaCostSymbols } from "./mana/ManaSymbol";

/** See spec RN-48. */
const ARTIST = "Card Factory";

/** Name, mana cost, type line, rules text one paragraph per line, artist, and power and toughness. */
export function CardText({ version }: { version: CardVersion }) {
  const nameId = useId();
  const hasRules = version.rules_text.split("\n").some((line) => line.trim() !== "");
  const hasPowerToughness = version.power !== null && version.toughness !== null;
  // The spaces between blocks keep words apart when the text is copied or read as one string.
  return (
    <article className={styles.card} aria-labelledby={nameId}>
      <div className={cx(styles.row, styles.title)}>
        <h2 id={nameId} className={styles.name}>
          {version.name}
        </h2>{" "}
        {version.mana_cost !== null && (
          <ManaCostSymbols cost={version.mana_cost} size="1.375rem" className={styles.cost} keepText />
        )}
      </div>{" "}
      <p className={cx(styles.row, styles.type)}>{version.type_line}</p>{" "}
      {hasRules && <RulesText text={version.rules_text} className={cx(styles.row, styles.rules)} symbolSize="1.05em" />}{" "}
      <div className={cx(styles.row, styles.foot)}>
        <p className={styles.artist}>
          Illustrated by <span className={styles.artistName}>{ARTIST}</span>
        </p>{" "}
        {hasPowerToughness && <p className={styles.powerToughness}>{`${version.power}/${version.toughness}`}</p>}
      </div>
    </article>
  );
}
