// A mana cost drawn as the classic symbols, with the cost in rules format kept as text and spoken as words.
import { ManaCostSymbols } from "./mana/ManaSymbol";

/** A mana cost; anything that is not a cost written in known symbols is shown as it was sent. */
export function ManaCost({ cost, size = "1.25rem" }: { cost: string; size?: number | string }) {
  return <ManaCostSymbols cost={cost} size={size} keepText />;
}
