// @vitest-environment jsdom
// Tests for the connection test of the Status screen (spec RN-05, RN-08, RN-49; CA-25, CA-76).
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { StatusScreen } from "./StatusScreen";
import {
  connectionTestKeyRejected,
  connectionTestWorking,
  statusFullConfiguration,
} from "../api/contract/samples";
import type { StatusResponse } from "../api/types";
import { calledUrl, jsonResponse, stubFetchByPath } from "../test/fetchMock";
import { pressTab } from "../test/keyboard";

const CONNECTION_TEST = "/api/status/connection-test";

const STATUS_WITH_FAST_MODEL: StatusResponse = { ...statusFullConfiguration, text_model_fast: "fake-fast-model-1" };

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function renderWith(connection: (url: string, init?: RequestInit) => Promise<Response>) {
  const fetchMock = stubFetchByPath({ "/api/status": STATUS_WITH_FAST_MODEL, [CONNECTION_TEST]: connection });
  render(<StatusScreen />);
  await screen.findByText("Text provider");
  return fetchMock;
}

function testButton(): HTMLElement {
  return screen.getByRole("button", { name: /test the connection|testing|test again/i });
}

function connectionRegion(): HTMLElement {
  return screen.getByRole("region", { name: "Connection" });
}

function connectionCalls(fetchMock: ReturnType<typeof stubFetchByPath>) {
  return fetchMock.mock.calls.filter(([input]) => calledUrl(input) === CONNECTION_TEST);
}

describe("StatusScreen: connection test (RN-08, CA-25)", () => {
  it("RN-05: shows the fast text model next to the main one", async () => {
    await renderWith(async () => jsonResponse(connectionTestWorking));

    expect(screen.getByText("Fast text model").nextElementSibling?.textContent).toBe("fake-fast-model-1");
  });

  it("RN-08: a working key reports each model tried with its answer time", async () => {
    const fetchMock = await renderWith(async () => jsonResponse(connectionTestWorking));

    fireEvent.click(testButton());

    const region = connectionRegion();
    const rows = await within(region).findAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[0]!.textContent).toContain("Main text model");
    expect(rows[0]!.textContent).toContain("fake-text-model-1");
    expect(rows[0]!.textContent).toContain("0.2 seconds");
    expect(rows[1]!.textContent).toContain("Fast text model");
    expect(rows[1]!.textContent).toContain("fake-fast-model-1");
    expect(within(region).getByText("2 of 2 text models answered.")).toBeTruthy();

    const calls = connectionCalls(fetchMock);
    expect(calls).toHaveLength(1);
    expect(calls[0]![1]?.method).toBe("POST");
  });

  it("CA-25: a rejected key shows the cause and names the setting to fix", async () => {
    await renderWith(async () => jsonResponse(connectionTestKeyRejected));

    fireEvent.click(testButton());

    const region = connectionRegion();
    const row = await within(region).findByRole("listitem");
    expect(row.textContent).toContain("The provider rejected the API key.");
    expect(within(row).getByText("LLM_API_KEY")).toBeTruthy();
  });

  it("RN-08: a setting to fix (400 config_invalid) names the setting and says nothing was sent", async () => {
    await renderWith(async () =>
      jsonResponse(
        {
          error: {
            code: "config_invalid",
            message: "LLM_API_KEY contains a space or #. Remove the comment after the key.",
            setting: "LLM_API_KEY",
            fields: null,
          },
        },
        400,
      ),
    );

    fireEvent.click(testButton());

    const region = connectionRegion();
    await within(region).findByText("Nothing was sent to the provider.");
    expect(within(region).getByText("LLM_API_KEY")).toBeTruthy();
  });

  it("RN-49: the button is reached with Tab, waits in a live region, and keeps the focus while it runs", async () => {
    let answer: (response: Response) => void = () => undefined;
    const fetchMock = await renderWith(
      () =>
        new Promise<Response>((resolve) => {
          answer = resolve;
        }),
    );

    const button = testButton();
    (document.activeElement as HTMLElement | null)?.blur();
    let reached: HTMLElement | null = null;
    for (let step = 0; step < 20 && reached !== button; step += 1) reached = pressTab();
    expect(reached).toBe(button);

    // A native button turns Enter and Space into a click.
    fireEvent.click(button);

    await waitFor(() => expect(button.getAttribute("aria-disabled")).toBe("true"));
    expect(document.activeElement).toBe(button);
    const live = connectionRegion().querySelector("[aria-live='polite']");
    expect(live?.textContent).toMatch(/waiting/i);

    // A press during the wait starts nothing.
    fireEvent.click(button);
    expect(connectionCalls(fetchMock)).toHaveLength(1);

    await act(async () => answer(jsonResponse(connectionTestWorking)));
    await waitFor(() => expect(button.getAttribute("aria-disabled")).toBeNull());
    expect(live?.textContent).toContain("2 of 2 text models answered.");
    expect(button.textContent).toContain("Test again");
  });
});
