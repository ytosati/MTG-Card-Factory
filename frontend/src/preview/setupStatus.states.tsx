// Preview states of the Setup and Status screens: each state of the real views, fed by the contract samples.
// Details: specs/spec.md, RN-28, RN-08, RN-01 and "Screens" (First-run setup, Status).
import type { JobResponse, SetupResponse, StatusResponse } from "../api/types";
import {
  connectionTestFastModelUnknown,
  connectionTestKeyRejected,
  connectionTestWorking,
  setupBuildAccepted,
  setupBuildFailed,
  setupBuildRefusedForSpace,
  setupBuilding,
  setupListingUnreachable,
  setupNotReady,
  setupSettingsToFix,
  statusFullConfiguration,
  statusImageKeyIgnored,
  statusInvalidImageProvider,
  statusMissingTextKey,
  statusNextStartPort,
  statusNotReady,
  statusUnreadableConfiguration,
  statusWithSources,
} from "../api/contract/samples";
import { SetupView } from "../screens/setup/SetupView";
import type { ConnectionTestState } from "../screens/status/ConnectionTest";
import type { SetupAction } from "../screens/setup/SetupView";
import { StatusView } from "../screens/status/StatusView";
import type { StatusViewState } from "../screens/status/StatusView";
import type { PreviewState } from "./types";

const MIB = 1024 * 1024;
const GIB = 1024 * MIB;

/** The contract sample with sizes of a real build, so the numerals read at their usual length. */
const SIZES: SetupResponse = { ...setupNotReady, download_size: 165 * MIB, space_needed: 2.1 * GIB, free_space: 84.6 * GIB };

function running(progress: number): JobResponse {
  return { ...setupBuilding.job, progress };
}

function setupState(id: string, name: string, action: SetupAction, setup: SetupResponse | null, extra: { settingsToFix?: boolean; lacksSpace?: boolean } = {}): PreviewState {
  return {
    id,
    name,
    render: () => (
      <SetupView
        action={action}
        setup={setup}
        settingsToFix={extra.settingsToFix ?? false}
        lacksSpace={extra.lacksSpace ?? false}
        onStart={() => undefined}
        onReadAgain={() => undefined}
      />
    ),
  };
}

function statusState(
  id: string,
  name: string,
  state: StatusViewState,
  connection: ConnectionTestState = { kind: "idle" },
): PreviewState {
  return {
    id,
    name,
    render: () => (
      <StatusView state={state} onReload={() => undefined} connection={connection} onTestConnection={() => undefined} />
    ),
  };
}

/** A working configuration with a fast text model, as the connection test samples assume. */
const WITH_FAST_MODEL: StatusResponse = {
  ...statusFullConfiguration,
  text_model_fast: "fake-fast-model-1",
  database_ready: true,
  sources: statusWithSources.sources,
};

function ready(status: StatusResponse): StatusViewState {
  return { kind: "ready", status };
}

export const setupStates: PreviewState[] = [
  setupState("loading", "Reading what the build needs", { kind: "loading" }, null),
  setupState("start", "Not built, ready to start", { kind: "start", problem: null }, SIZES),
  setupState("settings-to-fix", "Settings to fix", { kind: "start", problem: null }, { ...SIZES, settings: setupSettingsToFix.settings }, { settingsToFix: true }),
  setupState("free-space-unknown", "Free space unknown", { kind: "start", problem: null }, { ...SIZES, free_space: null }),
  setupState("short", "Not enough free space", { kind: "short", missing: "1.4 GB" }, { ...SIZES, free_space: 0.7 * GIB }),
  setupState(
    "refused-for-space",
    "Build refused for space",
    { kind: "start", problem: { message: setupBuildRefusedForSpace.error.message } },
    SIZES,
    { lacksSpace: true },
  ),
  setupState("starting", "Starting the build", { kind: "starting" }, SIZES),
  setupState("queued", "Build waiting to start", { kind: "building", job: setupBuildAccepted }, SIZES),
  setupState("building", "Building", { kind: "building", job: running(0.48) }, SIZES),
  setupState("build-failed", "Build failed", { kind: "build-failed", message: setupBuildFailed.job.error.error.message }, SIZES),
  setupState("listing-unreachable", "Data source listing unreachable", { kind: "listing-failed", message: setupListingUnreachable.listing_error.error.message }, SIZES),
  setupState("load-failed", "Setup could not be read", { kind: "load-failed", message: "The server could not be reached. Try again." }, null),
  setupState("ready", "Ready, opening", { kind: "ready" }, null),
];

export const statusStates: PreviewState[] = [
  statusState("loading", "Loading", { kind: "loading" }),
  statusState("error", "Read failed", { kind: "error", message: "The status could not be loaded.", setting: null }),
  statusState("ready", "Ready, with sources", ready({ ...statusFullConfiguration, database_ready: true, sources: statusWithSources.sources })),
  statusState("missing-key", "Missing text key", ready(statusMissingTextKey)),
  statusState("invalid-provider", "Invalid image provider", ready(statusInvalidImageProvider)),
  statusState("ignored", "Ignored settings", ready(statusImageKeyIgnored)),
  statusState("next-start-port", "Port changes at the next start", ready(statusNextStartPort)),
  statusState("unreadable", "Unreadable configuration file", ready(statusUnreadableConfiguration)),
  statusState("not-ready", "Database not built", ready(statusNotReady)),
  statusState("connection-idle", "Connection test, not run", ready(WITH_FAST_MODEL)),
  statusState("connection-running", "Connection test running", ready(WITH_FAST_MODEL), { kind: "running" }),
  statusState("connection-ok", "Connection test, all answered", ready(WITH_FAST_MODEL), {
    kind: "done",
    results: connectionTestWorking.text,
  }),
  statusState("connection-key-rejected", "Connection test, key rejected", ready(WITH_FAST_MODEL), {
    kind: "done",
    results: connectionTestKeyRejected.text,
  }),
  statusState("connection-fast-model-unknown", "Connection test, fast model unknown", ready(WITH_FAST_MODEL), {
    kind: "done",
    results: connectionTestFastModelUnknown.text,
  }),
  statusState("connection-setting-to-fix", "Connection test, setting to fix", ready(statusMissingTextKey), {
    kind: "failed",
    message: statusMissingTextKey.settings[0]!.message,
    setting: statusMissingTextKey.settings[0]!.setting,
    sent: false,
  }),
];
