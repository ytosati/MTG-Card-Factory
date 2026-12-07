// The screens of the preview gallery and their states. Screen previews add their entries here.
import { starfieldStates } from "./concepts/starfield/starfield.states";
import { directionStates } from "./direction.states";
import { libraryStates } from "./library.states";
import type { PreviewScreen } from "./types";
import { requestStates } from "./request.states";
import { resultStates } from "./result.states";
import { setupStates, statusStates } from "./setupStatus.states";
import { sharedComponentStates } from "./sharedComponents.states";

export const previewScreens: PreviewScreen[] = [
  { id: "concept-starfield", name: "Concept E: Starfield", states: starfieldStates },
  { id: "direction", name: "Design direction", states: directionStates },
  { id: "components", name: "Shared components", states: sharedComponentStates },
  { id: "request", name: "Request", states: requestStates },
  { id: "result", name: "Result", states: resultStates },
  { id: "library", name: "Library", states: libraryStates },
  { id: "setup", name: "Setup", states: setupStates },
  { id: "status", name: "Status", states: statusStates },
];
