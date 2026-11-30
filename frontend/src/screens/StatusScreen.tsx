// Status screen container: reads the status, runs the connection test and hands each state to the view.
// Details: specs/spec.md, RN-01, RN-08, CA-08, CA-25, CA-77 and "Screens" (Status).
import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError, getStatus, testConnection } from "../api/client";
import type { ConnectionTestState } from "./status/ConnectionTest";
import { statusCopy } from "./status/copy";
import { StatusView } from "./status/StatusView";
import type { StatusViewState } from "./status/StatusView";

function errorState(reason: unknown): StatusViewState {
  if (reason instanceof Error) {
    const setting = "setting" in reason && typeof reason.setting === "string" ? reason.setting : null;
    return { kind: "error", message: reason.message, setting };
  }
  return { kind: "error", message: statusCopy.loadFailed, setting: null };
}

/** A connection test that got no answer per model: a setting to fix stops it before any call (plan section 6). */
function connectionFailure(reason: unknown): ConnectionTestState {
  if (reason instanceof ApiError) {
    return { kind: "failed", message: reason.message, setting: reason.setting, sent: reason.code !== "config_invalid" };
  }
  const message = reason instanceof Error ? reason.message : statusCopy.connectionNotRun;
  return { kind: "failed", message, setting: null, sent: true };
}

/** The Status screen; it reads GET /api/status each time it opens (spec CA-73). */
export function StatusScreen() {
  const [state, setState] = useState<StatusViewState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusHeadingAfterLoad = useRef(false);
  const [connection, setConnection] = useState<ConnectionTestState>({ kind: "idle" });
  // Each run, and each reload, takes a new number; an answer for an older number is dropped.
  const connectionRun = useRef(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    // A result from before the reload may describe settings that have changed since.
    connectionRun.current += 1;
    setConnection({ kind: "idle" });
    getStatus().then(
      (status) => {
        if (active) setState({ kind: "ready", status });
      },
      (reason: unknown) => {
        if (active) setState(errorState(reason));
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  // The button that asked for the reload disappears while loading, so focus returns to the heading.
  useEffect(() => {
    if (state.kind !== "loading" && focusHeadingAfterLoad.current) {
      focusHeadingAfterLoad.current = false;
      headingRef.current?.focus();
    }
  }, [state]);

  const reload = useCallback(() => {
    focusHeadingAfterLoad.current = true;
    setAttempt((value) => value + 1);
  }, []);

  const runConnectionTest = useCallback(() => {
    connectionRun.current += 1;
    const run = connectionRun.current;
    setConnection({ kind: "running" });
    testConnection().then(
      (response) => {
        if (connectionRun.current === run) setConnection({ kind: "done", results: response.text });
      },
      (reason: unknown) => {
        if (connectionRun.current === run) setConnection(connectionFailure(reason));
      },
    );
  }, []);

  return (
    <StatusView
      state={state}
      headingRef={headingRef}
      onReload={reload}
      connection={connection}
      onTestConnection={runConnectionTest}
    />
  );
}
