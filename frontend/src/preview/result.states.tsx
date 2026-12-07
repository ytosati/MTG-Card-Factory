// Preview states of the Result screen: the real view fed by the contract samples, with the edit, the quick
// adjustments and the version history in their states; editing and adjusting respond in the gallery.
// Details: specs/spec.md, RN-23, RN-24, RN-25 and "Screens" (Result, Adjustments and versions); specs/tasks.md, T69.
import { useState } from "react";

import type { CardResponse } from "../api/types";
import {
  cardChanged,
  cardEditedMalformedCost,
  cardGenerated,
  cardVersions,
  generationRunning,
  jobGenerationKeyRejected,
} from "../api/contract/samples";
import { draftOf } from "../screens/result/changes";
import type { Activity, ChangeOutcome, ChangeProblem, ResultChanges, VersionsState } from "../screens/result/changes";
import { resultCopy } from "../screens/result/copy";
import { ResultView } from "../screens/result/ResultView";
import type { PreviewState } from "./types";

const [restoredVersion, editedVersion, firstVersion] = cardVersions.versions;

const edited: CardResponse = cardEditedMalformedCost;
const restored: CardResponse = { ...cardGenerated, current_version: restoredVersion! };
const afterEdit: VersionsState = { kind: "loaded", versions: [editedVersion!, firstVersion!] };
const allVersions: VersionsState = { kind: "loaded", versions: cardVersions.versions };

interface Fixture {
  card: CardResponse;
  activity?: Activity;
  versions?: VersionsState;
  problem?: ChangeProblem;
  outcome?: ChangeOutcome;
}

/** The view with local state, so the edit can be opened, typed and closed and an adjustment started. */
function ResultPreview({ fixture }: { fixture: Fixture }) {
  const { card } = fixture;
  const [activity, setActivity] = useState<Activity>(fixture.activity ?? { kind: "idle" });
  const changes: ResultChanges = {
    activity,
    versions: fixture.versions ?? { kind: "loaded", versions: [card.current_version] },
    problem: fixture.problem ?? null,
    outcome: fixture.outcome ?? null,
    focus: null,
    onEdit: () => setActivity({ kind: "editing", draft: draftOf(card.current_version), saving: false, errors: {} }),
    onDraftChange: (field, value) =>
      setActivity((previous) =>
        previous.kind === "editing" ? { ...previous, draft: { ...previous.draft, [field]: value } } : previous,
      ),
    onCancelEdit: () => setActivity({ kind: "idle" }),
    onSaveEdit: () => setActivity({ kind: "idle" }),
    onAdjust: (adjustment) => setActivity({ kind: "adjusting", adjustment }),
    onRestore: (number) => setActivity({ kind: "restoring", number }),
    onReloadVersions: () => undefined,
  };
  return <ResultView state={{ kind: "loaded", card }} onReload={() => undefined} changes={changes} />;
}

function state(id: string, name: string, fixture: Fixture): PreviewState {
  return { id, name, render: () => <ResultPreview fixture={fixture} /> };
}

const editingDraft = { ...draftOf(cardGenerated.current_version), mana_cost: "{1}{G}{W}" };

/** A draft whose cost is read as symbols but typed out of printed order. */
const unorderedDraft = { ...draftOf(cardGenerated.current_version), mana_cost: "{G}{W}{2}" };

/** The edited card after "Cheaper": version 3, assessed again. */
const adjusted: CardResponse = {
  ...cardGenerated,
  current_version: { ...cardGenerated.current_version, number: 3, origin: "adjusted", mana_cost: "{1}{G}{W}", mana_value: 3 },
};
const afterAdjust: VersionsState = { kind: "loaded", versions: [adjusted.current_version, editedVersion!, firstVersion!] };

/** A card the text model assessed as too weak, so the stronger move is the one suggested. */
const tooWeak: CardResponse = {
  ...cardGenerated,
  current_version: {
    ...cardGenerated.current_version,
    power_indicator: "too_weak",
    power_justification: "Weaker than Lanternroot Shaman at one mana more.",
  },
};

export const resultStates: PreviewState[] = [
  state("card", "Approved card, first version", { card: cardGenerated }),
  state("editing", "Editing the text", {
    card: cardGenerated,
    activity: { kind: "editing", draft: editingDraft, saving: false, errors: {} },
  }),
  state("editing-order", "Editing: cost out of printed order", {
    card: cardGenerated,
    activity: { kind: "editing", draft: unorderedDraft, saving: false, errors: {} },
  }),
  state("edit-rejected", "Edit saved, rejected", {
    card: edited,
    versions: afterEdit,
    outcome: { kind: "edited", version: edited.current_version },
  }),
  state("edit-refused", "Edit refused: the card changed", {
    card: restored,
    versions: allVersions,
    problem: { area: "edit", tone: "notice", title: resultCopy.changedTitle, message: cardChanged.error.message, setting: null },
  }),
  state("adjusting", "Adjusting: cheaper", {
    card: edited,
    versions: afterEdit,
    activity: { kind: "adjusting", adjustment: "cheaper" },
  }),
  state("adjusted", "Adjustment saved", {
    card: adjusted,
    versions: afterAdjust,
    outcome: { kind: "adjusted", version: adjusted.current_version, adjustment: "cheaper" },
  }),
  state("too-weak", "Too weak: stronger suggested", { card: tooWeak }),
  state("adjustment-failed", "Adjustment failed", {
    card: edited,
    versions: afterEdit,
    problem: {
      area: "adjust",
      tone: "danger",
      title: resultCopy.adjustFailedTitle,
      message: jobGenerationKeyRejected.error.error.message,
      setting: jobGenerationKeyRejected.error.error.setting,
    },
  }),
  state("adjustment-waits", "Adjustment waits: a generation runs", {
    card: edited,
    versions: afterEdit,
    problem: { area: "adjust", tone: "notice", title: null, message: generationRunning.error.message, setting: null },
  }),
  state("versions", "Version history after a restore", {
    card: restored,
    versions: allVersions,
    outcome: { kind: "restored", version: restored.current_version, from: 1 },
  }),
  state("restoring", "Restoring a version", {
    card: edited,
    versions: afterEdit,
    activity: { kind: "restoring", number: 1 },
  }),
  state("versions-loading", "Versions loading", { card: edited, versions: { kind: "loading" } }),
];
