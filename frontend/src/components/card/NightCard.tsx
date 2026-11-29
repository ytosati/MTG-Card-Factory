// The card as a celestial chart: its finished face, the face while it is
// generated, and its back. Original drawing; nothing comes from a printed Magic card.
import { Fragment, useLayoutEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from "react";

import type { CardVersion } from "../../api/types";
import type { CardImage } from "../cardImage";
import { ManaCostSymbols, ManaSymbol } from "../mana/ManaSymbol";
import { parseManaSymbol, spokenSymbol, type ManaColor } from "../mana/manaSymbols";
import { StarGlyph } from "../Marks";
import { VisuallyHidden } from "../VisuallyHidden";
import { CardSky, RuneLine, seeded } from "./Forging";
import styles from "./NightCard.module.css";

type Vars = CSSProperties & Record<`--${string}`, string>;

const ORDER: ManaColor[] = ["W", "U", "B", "R", "G", "C"];

/**
 * The frame's line in the chosen colors: one color tints it whole, several split it into equal hard bands in
 * W U B R G order, so the frame reads as the identity rather than as a decoration.
 */
export function frameOf(colors: readonly ManaColor[]): string {
  const chosen = ORDER.filter((color) => colors.includes(color));
  if (chosen.length === 0) return "var(--color-card-band)";
  const tint = (color: ManaColor) => `var(--color-tint-${color.toLowerCase()})`;
  if (chosen.length === 1) return tint(chosen[0]!);
  const share = 100 / chosen.length;
  const stops = chosen.map((color, index) => `${tint(color)} ${index * share}% ${(index + 1) * share}%`);
  return `linear-gradient(135deg, ${stops.join(", ")})`;
}

/** Rules text longer than this is set a step smaller, so a planeswalker's three abilities fit the box. */
const LONG_TEXT = 140;

/** The smallest share of its own size a line of the card is set at before it is cut. */
const FIT_FLOOR = 0.6;
const FIT_STEP = 0.04;

/** Sets a line of the card a step smaller until it fits its box, as a printed card does; its size is read from --fit. */
function fit(element: HTMLElement | null) {
  if (element === null) return;
  const overflows = () => element.scrollHeight > element.clientHeight + 1 || element.scrollWidth > element.clientWidth + 1;
  let scale = 1;
  element.style.setProperty("--fit", "1");
  while (scale > FIT_FLOOR && overflows()) {
    scale = Math.max(FIT_FLOOR, scale - FIT_STEP);
    element.style.setProperty("--fit", scale.toFixed(2));
  }
}

/** Fits the given lines again whenever the card's width or text changes. */
function useFitted(card: RefObject<HTMLElement | null>, lines: RefObject<HTMLElement | null>[], content: string) {
  useLayoutEffect(() => {
    const fitAll = () => lines.forEach((line) => fit(line.current));
    fitAll();
    if (typeof ResizeObserver === "undefined" || card.current === null) return;
    let width = card.current.clientWidth;
    const observer = new ResizeObserver(() => {
      const next = card.current?.clientWidth ?? width;
      if (next === width) return;
      width = next;
      fitAll();
    });
    observer.observe(card.current);
    return () => observer.disconnect();
    // The refs belong to the same card for its whole life; only its text changes what fits.
  }, [content]);
}

/** The colors a mana cost shows, in W U B R G order; a cost with none is colorless. */
export function colorsOfCost(cost: string | null): ManaColor[] {
  const found = (["W", "U", "B", "R", "G"] as const).filter((color) => cost?.includes(color));
  return found.length > 0 ? [...found] : ["C"];
}

/** One {X} of the rules text: its symbol, named for assistive technology, with the brace text kept for copying. */
function InlineSymbol({ symbol, size }: { symbol: string; size: string }) {
  const parsed = parseManaSymbol(symbol);
  return (
    <span className={styles.inline} role="img" aria-label={parsed ? spokenSymbol(parsed) : symbol}>
      <ManaSymbol symbol={symbol} size={size} decorative />
      <VisuallyHidden>{symbol}</VisuallyHidden>
    </span>
  );
}

/** A planeswalker's loyalty ability: its cost (+1, −2, 0, +X, −X) and a colon open the line. */
const LOYALTY_COST = /^\s*([+−–-](?:\d+|X)|0)\s*:\s*(.*)$/;

/** The minus sign a cost is shown with, whichever dash the text used. */
const MINUS = "−";

/** The words of a line, with each {X} shown as its mana symbol. */
function RulesLine({ line, symbolSize }: { line: string; symbolSize: string }) {
  return (
    <>
      {line.split(/(\{[^{}]+\})/).map((part, at) =>
        /^\{[^{}]+\}$/.test(part) ? <InlineSymbol key={at} symbol={part} size={symbolSize} /> : <Fragment key={at}>{part}</Fragment>,
      )}
    </>
  );
}

/**
 * A loyalty ability: the cost as a small mark at the left (pointing up to add loyalty, down to remove it, flat for
 * zero) and the text hanging beside it. The mark carries the cost as text and the colon stays for reading and copying.
 */
function LoyaltyAbility({ cost, text, symbolSize }: { cost: string; text: string; symbolSize: string }) {
  const shown = cost.replace(/^[–-]/, MINUS);
  const direction = shown.startsWith("+") ? "up" : shown.startsWith(MINUS) ? "down" : "flat";
  return (
    <p className={styles.ability}>
      <span className={styles.abilityCost} data-direction={direction}>
        <span>{shown}</span>
      </span>
      <VisuallyHidden>: </VisuallyHidden>
      <span className={styles.abilityText}>
        <RulesLine line={text} symbolSize={symbolSize} />
      </span>
    </p>
  );
}

/**
 * Rules text one paragraph per line, with each {X} shown as its mana symbol and each loyalty ability with its cost
 * mark; empty lines are left out.
 */
export function RulesText(props: { text: string; className?: string | undefined; symbolSize?: string; boxRef?: RefObject<HTMLDivElement | null> }) {
  const { text, className, symbolSize = "1em", boxRef } = props;
  return (
    <div className={className} ref={boxRef}>
      {text
        .split("\n")
        .filter((line) => line.trim() !== "")
        .map((line, index) => {
          const ability = LOYALTY_COST.exec(line);
          return ability !== null ? (
            <LoyaltyAbility key={index} cost={ability[1]!} text={ability[2]!} symbolSize={symbolSize} />
          ) : (
            <p key={index}>
              <RulesLine line={line} symbolSize={symbolSize} />
            </p>
          );
        })}
    </div>
  );
}

function starsOf(seed: number, count: number, width: number, height: number) {
  const random = seeded(seed);
  return Array.from({ length: count }, () => ({ x: random() * width, y: random() * height, r: 0.12 + random() * random() * 0.5, o: 0.3 + random() * 0.6 }));
}

const BACK_STARS = starsOf(19, 90, 63, 88);

/** The rarity as a small star in the type line: faint for common, then ink, violet and cyan. */
function Rarity({ rarity }: { rarity: string }) {
  return (
    <span className={styles.rarity} data-rarity={rarity} role="img" aria-label={`Rarity: ${rarity}`}>
      <StarGlyph size={10} />
    </span>
  );
}

function Frame(props: {
  colors: readonly ManaColor[];
  children: ReactNode;
  className?: string | undefined;
  state?: string;
  forging?: boolean;
  cardRef?: RefObject<HTMLDivElement | null>;
}) {
  const { colors, children, className, state, forging, cardRef } = props;
  return (
    <div className={[styles.card, className].filter(Boolean).join(" ")} data-state={state} data-forging={forging ? "true" : undefined} ref={cardRef}>
      <div className={styles.frame} style={{ "--frame": frameOf(colors) } as Vars}>
        <div className={styles.face}>
          <span className={styles.tick} data-corner="tl" aria-hidden="true" />
          <span className={styles.tick} data-corner="br" aria-hidden="true" />
          {children}
        </div>
      </div>
    </div>
  );
}

/**
 * The finished card. With textHidden set, its text repeats words shown beside it and is hidden from assistive
 * technology, while the art keeps its text alternative. A planeswalker's starting loyalty sits in the foot.
 */
export function ChartCard(props: {
  version: CardVersion;
  image: CardImage | null;
  /** Shown in place of the version's starting loyalty, for previews. */
  loyalty?: string | undefined;
  /** The card's language code for the foot, such as "EN"; left out when the card does not carry one. */
  language?: string | undefined;
  textHidden?: boolean;
  className?: string | undefined;
}) {
  const { version, image, language, textHidden = false, className } = props;
  const loyalty = props.loyalty ?? (version.starting_loyalty !== null ? String(version.starting_loyalty) : undefined);
  const long = version.rules_text.length > LONG_TEXT;
  const hidden = textHidden ? ("true" as const) : undefined;
  const cardRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLSpanElement>(null);
  const typeRef = useRef<HTMLSpanElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  useFitted(cardRef, [nameRef, typeRef, textRef], `${version.name}\n${version.type_line}\n${version.rules_text}`);
  return (
    <div className={className}>
      <Frame colors={colorsOfCost(version.mana_cost)} cardRef={cardRef}>
        <div className={styles.nameBar} aria-hidden={hidden}>
          <span className={styles.name} ref={nameRef}>
            {version.name}
          </span>
          {version.mana_cost ? <ManaCostSymbols cost={version.mana_cost} size="5.2cqi" className={styles.cost} /> : null}
        </div>
        <div className={styles.art} data-long={long ? "true" : "false"}>
          {image ? <img className={styles.image} src={image.src} alt={image.alt} /> : <CardSky colors={colorsOfCost(version.mana_cost)} />}
        </div>
        <div className={styles.typeBar} aria-hidden={hidden}>
          <span className={styles.type} ref={typeRef}>
            {version.type_line}
          </span>
          <Rarity rarity={version.rarity} />
        </div>
        <div aria-hidden={hidden} className={styles.textWrap}>
          <RulesText text={version.rules_text} className={styles.text} symbolSize="1.05em" boxRef={textRef} />
        </div>
        <div className={styles.foot} data-long={long ? "true" : "false"} aria-hidden={hidden}>
          <span className={styles.meta}>
            CF · {String(version.mana_value).padStart(2, "0")}
            {language ? ` · ${language}` : ""}
          </span>
          {version.power !== null && version.toughness !== null ? (
            <span className={styles.stat}>
              {version.power}/{version.toughness}
            </span>
          ) : loyalty ? (
            <span className={styles.loyalty}>
              <span>{loyalty}</span>
            </span>
          ) : null}
        </div>
      </Frame>
    </div>
  );
}

/**
 * The card before it exists, for a request being written: the frame in the chosen colors, an untitled name bar, the
 * art window's reticle, an open type line and the idea set in the text box. Drawn only; the form says it all.
 */
export function OutlineCard(props: { colors: readonly ManaColor[]; idea: string; untitled: string; noIdea: string; className?: string | undefined }) {
  const { colors, idea, untitled, noIdea, className } = props;
  const empty = idea.trim() === "";
  return (
    <div className={className} aria-hidden="true">
      <Frame colors={colors} className={styles.outline}>
        <div className={styles.nameBar}>
          <span className={styles.name} data-empty="true">
            {untitled}
          </span>
          <span className={styles.pips}>
            {(colors.length > 0 ? colors : ["C"]).map((color) => (
              <span key={color} data-color={color} />
            ))}
          </span>
        </div>
        <div className={styles.art}>
          <span className={styles.reticle} />
        </div>
        <div className={styles.typeBar}>
          <span className={styles.guide} data-short="true" />
          <span className={styles.rarityMark}>
            <StarGlyph size={10} />
          </span>
        </div>
        <div className={styles.text}>
          <p className={styles.idea} data-empty={empty ? "true" : "false"}>
            {empty ? noIdea : idea}
          </p>
        </div>
        <div className={styles.foot}>
          <span className={styles.meta}>CF · 63 × 88</span>
          <span className={styles.veilStat} />
        </div>
      </Frame>
    </div>
  );
}

/** When each part of the card is written, in milliseconds from the draft step: the name, the type line, the text. */
const WRITE = { name: 0, type: 520, text: 860, namePace: 40, typePace: 26, textPace: 10 };
/** The runes of the forging card in words: the name, the type line and four lines of rules text. */
const NAME_WORDS = [7, 5];
const TYPE_WORDS = [6, 1, 5, 6];
const TEXT_LINES = [
  [4, 3, 6, 2, 5, 3, 4],
  [2, 5, 4, 7, 3, 4, 2],
  [5, 2, 3, 6, 4, 5, 3],
  [4, 2, 6, 3, 5, 4, 3],
  [3, 6, 2, 5],
];

/**
 * The card while it is generated, step by step (RN-55): the frame is drawn and the figure of the art window lights
 * star by star as related cards are found; from the draft on, runes write the card top to bottom: the name, the
 * type line, then the rules text. Validation sends a shimmer through the writing, revision writes a few runes again,
 * the art step gathers the sky's dust, and the finished figure glows once.
 */
export function ChartInProgress({ step, colors }: { step: number; colors: readonly ManaColor[] }) {
  const writing = step >= 2;
  const pips = colors.length > 0 ? colors.length : 1;
  return (
    <div aria-hidden="true">
      <Frame colors={colors} className={styles.working} state={step >= 6 ? "done" : `step-${step}`} forging>
        <div className={styles.nameBar}>
          {writing ? (
            <span className={styles.runeName}>
              <RuneLine hand="name" words={NAME_WORDS} seed={3} start={WRITE.name} pace={WRITE.namePace} />
            </span>
          ) : (
            <span className={styles.guide} />
          )}
          <span className={styles.pips} data-on={writing ? "true" : "false"}>
            {Array.from({ length: pips }, (_, at) => (
              <span key={at} style={{ transitionDelay: `${WRITE.type - 180 + at * 90}ms` }} />
            ))}
          </span>
        </div>
        <div className={styles.art}>
          <CardSky colors={colors} drawn={step >= 1} />
        </div>
        <div className={styles.typeBar}>
          {writing ? (
            <span className={styles.runeType}>
              <RuneLine hand="type" words={TYPE_WORDS} seed={5} start={WRITE.type} pace={WRITE.typePace} />
            </span>
          ) : (
            <span className={styles.guide} data-short="true" />
          )}
          <span className={styles.rarityMark} data-on={writing ? "true" : "false"}>
            <StarGlyph size={10} />
          </span>
        </div>
        <div className={styles.text}>
          {writing ? (
            <div className={styles.runeText}>
              {TEXT_LINES.map((words, line) => {
                const before = TEXT_LINES.slice(0, line).reduce((sum, value) => sum + value.reduce((total, length) => total + length, 0), 0);
                return (
                  <span key={line} className={styles.runeRow}>
                    <RuneLine hand="text" words={words} seed={11 + line} start={WRITE.text + before * WRITE.textPace} pace={WRITE.textPace} index={line} />
                  </span>
                );
              })}
            </div>
          ) : null}
        </div>
        <div className={styles.foot}>
          <span />
          <span className={styles.veilStat} data-on={step >= 4 ? "true" : "false"} />
        </div>
      </Frame>
    </div>
  );
}

/** The back of every card: deep indigo, a fine star chart and a small arcane sigil at its centre. */
export function CardBack({ className }: { className?: string | undefined }) {
  const rings = [9, 16, 23, 30];
  const figure = [
    [12, 20],
    [19, 14],
    [27, 17],
    [31, 9],
    [44, 12],
    [50, 21],
  ];
  return (
    <svg className={[styles.back, className].filter(Boolean).join(" ")} viewBox="0 0 63 88" aria-hidden="true" focusable="false">
      <rect width="63" height="88" rx="2.6" fill="#141533" />
      <rect x="2.2" y="2.2" width="58.6" height="83.6" rx="1.6" fill="#1b1c3a" stroke="#2c2e5c" strokeWidth="0.3" />
      <g fill="none" stroke="#e9f1fb" strokeOpacity="0.1" strokeWidth="0.18">
        {rings.map((r) => (
          <circle key={r} cx="31.5" cy="47" r={r} />
        ))}
        {Array.from({ length: 12 }, (_, index) => {
          const angle = (index * Math.PI) / 6;
          return <line key={index} x1={31.5 + Math.cos(angle) * 9} y1={47 + Math.sin(angle) * 9} x2={31.5 + Math.cos(angle) * 30} y2={47 + Math.sin(angle) * 30} />;
        })}
        <ellipse cx="31.5" cy="47" rx="30" ry="9" transform="rotate(-22 31.5 47)" strokeOpacity="0.18" />
      </g>
      {BACK_STARS.map((star, index) => (
        <circle key={index} cx={star.x} cy={star.y} r={star.r * 0.7} fill="#e9f1fb" opacity={star.o * 0.7} />
      ))}
      <polyline points={figure.map((point) => point.join(",")).join(" ")} fill="none" stroke="#5bd2fe" strokeOpacity="0.55" strokeWidth="0.22" />
      {figure.map(([x, y], index) => (
        <circle key={index} cx={x} cy={y} r="0.55" fill="#e9f1fb" />
      ))}
      {/* The sigil: a ring, a triangle within it and a four-pointed star at the heart. */}
      <g transform="translate(31.5 47)">
        <circle r="6.2" fill="#141533" stroke="#b98eff" strokeWidth="0.3" />
        <circle r="4.6" fill="none" stroke="#b98eff" strokeOpacity="0.5" strokeWidth="0.2" />
        <path d="M0 -4.6 L3.98 2.3 L-3.98 2.3 Z" fill="none" stroke="#b98eff" strokeWidth="0.25" />
        <path d="M0 -2.4 L0.42 -0.42 L2.4 0 L0.42 0.42 L0 2.4 L-0.42 0.42 L-2.4 0 L-0.42 -0.42 Z" fill="#e9f1fb" />
        <circle cx="5.6" cy="-2.8" r="0.5" fill="#5bd2fe" />
      </g>
      <line x1="22" y1="79" x2="41" y2="79" stroke="#e9f1fb" strokeOpacity="0.2" strokeWidth="0.2" />
      <circle cx="31.5" cy="79" r="0.6" fill="#b98eff" />
    </svg>
  );
}
