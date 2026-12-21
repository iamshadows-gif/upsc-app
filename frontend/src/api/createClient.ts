import { createMockClient, type MockClient } from "../mocks/mockClient";
import { HttpClient } from "./httpClient";
import type { StudyClient } from "./studyClient";

export const DEFAULT_API_BASE_URL = "http://127.0.0.1:8000/api/v1";

export interface ClientBundle {
  client: StudyClient;
  /** Present only in mock mode: scenario switches and reset-demo. */
  mock: MockClient | null;
}

/** Chooses MockClient (default) or HttpClient from env. It never falls back from one to the other. */
export function createClientFromEnv(env: ImportMetaEnv = import.meta.env): ClientBundle {
  if (env.VITE_DATA_MODE === "http") {
    return { client: new HttpClient(env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL), mock: null };
  }
  const mock = createMockClient();
  return { client: mock, mock };
}
