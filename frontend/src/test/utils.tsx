import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AppProviders } from "../App";
import { AppRoutes } from "../AppRoutes";
import type { StudyClient } from "../api/studyClient";
import { MockClient, createMockClient } from "../mocks/mockClient";
import type { ScenarioId } from "../mocks/scenarios";

interface MediaHooks {
  notify: () => void;
  setPrefersDark: (dark: boolean) => void;
}

/** Simulates a browser width. Breakpoints and component behaviour re-evaluate. */
export function setViewport(width: number): void {
  Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: width });
  (window as unknown as { __upscMedia?: MediaHooks }).__upscMedia?.notify();
}

/** Simulates the OS light/dark preference for the "system" theme setting. */
export function setPrefersDark(dark: boolean): void {
  (window as unknown as { __upscMedia?: MediaHooks }).__upscMedia?.setPrefersDark(dark);
}

export function makeMock(scenarios: ScenarioId[] = [], now?: () => Date): MockClient {
  const c = createMockClient({ storage: window.localStorage, latencyMs: 0, now });
  if (scenarios.length) c.setScenarios(scenarios);
  return c;
}

export function renderApp(opts: { route?: string; client?: StudyClient } = {}) {
  const client = opts.client ?? makeMock();
  const mock = client instanceof MockClient ? client : null;
  return {
    client,
    ...render(
      <MemoryRouter initialEntries={[opts.route ?? "/"]}>
        <AppProviders bundle={{ client, mock }}>
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    ),
  };
}

export const REPO_EN = "art_en_repo";
export const MONSOON_EN = "art_en_monsoon";

export function pdfFile(name = "paper.pdf", size = 1024, type = "application/pdf"): File {
  return new File([new Uint8Array(size)], name, { type });
}
