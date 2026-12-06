// A new request started from a saved card: reads the card and opens the Request screen with its request filled
// in. Nothing is sent until the person sends it. Details: specs/spec.md, RN-58 and CA-90.
import { useEffect, useState } from "react";

import { getCard } from "../api/client";
import type { GenerationRequest, GenerationResult } from "../api/types";
import { Notice } from "../components/Notice";
import { RequestScreen } from "./RequestScreen";
import { readCardResponse, requestOf } from "./ResultScreen";
import { resultCopy } from "./result/copy";

interface RequestFromCardScreenProps {
  cardId: string;
  onGenerated: (result: GenerationResult) => void;
}

type Load = { kind: "loading" } | { kind: "failed"; message: string } | { kind: "loaded"; request: GenerationRequest };

export function RequestFromCardScreen({ cardId, onGenerated }: RequestFromCardScreenProps) {
  const [load, setLoad] = useState<Load>({ kind: "loading" });

  useEffect(() => {
    let active = true;
    setLoad({ kind: "loading" });
    getCard(cardId).then(
      (answer) => {
        if (!active) return;
        const card = readCardResponse(answer);
        setLoad(card === null ? { kind: "failed", message: resultCopy.unreadableCard } : { kind: "loaded", request: requestOf(card) });
      },
      (reason: unknown) => {
        if (active) setLoad({ kind: "failed", message: reason instanceof Error ? reason.message : resultCopy.unknownFailure });
      },
    );
    return () => {
      active = false;
    };
  }, [cardId]);

  if (load.kind === "loaded") return <RequestScreen key={cardId} prefill={load.request} onGenerated={onGenerated} />;
  if (load.kind === "failed") return <Notice tone="danger">{load.message}</Notice>;
  return <p aria-live="polite">{resultCopy.loading}</p>;
}
