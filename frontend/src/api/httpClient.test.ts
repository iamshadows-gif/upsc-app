import { describe, expect, it, vi } from "vitest";
import { createClientFromEnv } from "./createClient";
import { ApiError } from "./errors";
import { HttpClient } from "./httpClient";
import { MockClient } from "../mocks/mockClient";

const BASE = "http://127.0.0.1:8000/api/v1";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function setup(res: Response | (() => Promise<Response>)) {
  const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => (typeof res === "function" ? res() : res));
  return { client: new HttpClient(`${BASE}/`, fetchMock), fetchMock };
}

describe("HttpClient", () => {
  it("posts multipart with file and study_language and returns job_id", async () => {
    const { client, fetchMock } = setup(jsonResponse({ job_id: "j1" }, 202));
    const file = new File(["%PDF-1.4"], "paper.pdf", { type: "application/pdf" });
    const out = await client.createEdition(file, "hi");
    expect(out).toEqual({ job_id: "j1" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${BASE}/editions`);
    expect(init?.method).toBe("POST");
    const form = init?.body as FormData;
    expect(form).toBeInstanceOf(FormData);
    expect((form.get("file") as File).name).toBe("paper.pdf");
    expect(form.get("study_language")).toBe("hi");
    // the browser must set the multipart boundary itself
    expect((init?.headers as Record<string, string>)["Content-Type"]).toBeUndefined();
  });

  it("lists PYQs with backend filter and pagination query names and fetches details by id", async () => {
    const record = { id: "q/1", year: 2020, exam_type: "prelims", paper: "GS I", question_number: "1", language: "en", question_text: "Question?", options: ["A", "B"], source_title: "Official paper", source_url: "https://example.test/paper.pdf", source_page: 2 };
    const { client, fetchMock } = setup(jsonResponse({ items: [record], limit: 21, offset: 40 }));
    await expect(client.listPyqs({ year: 2020, examType: "prelims", limit: 21, offset: 40 })).resolves.toEqual({ items: [record], limit: 21, offset: 40 });
    expect(fetchMock.mock.calls[0][0]).toBe(`${BASE}/pyqs?limit=21&offset=40&year=2020&exam_type=prelims`);
    fetchMock.mockResolvedValueOnce(jsonResponse(record));
    await expect(client.getPyq("q/1")).resolves.toEqual(record);
    expect(fetchMock.mock.calls[1][0]).toBe(`${BASE}/pyqs/q%2F1`);
  });

  it("handles 204 responses for PUT and DELETE bookmarks", async () => {
    const { client, fetchMock } = setup(() => Promise.resolve(new Response(null, { status: 204 })));
    await expect(client.saveBookmark("a/b")).resolves.toBeUndefined();
    await expect(client.removeBookmark("a/b")).resolves.toBeUndefined();
    expect(fetchMock.mock.calls[0][0]).toBe(`${BASE}/bookmarks/a%2Fb`);
    expect(fetchMock.mock.calls[0][1]?.method).toBe("PUT");
    expect(fetchMock.mock.calls[1][1]?.method).toBe("DELETE");
  });

  it("treats an empty 200 body as no content", async () => {
    const { client } = setup(new Response("", { status: 200 }));
    await expect(client.saveBookmark("x")).resolves.toBeUndefined();
  });

  it("sends JSON with attempt_id for attempts and review_id for reviews", async () => {
    const { client, fetchMock } = setup(jsonResponse({ correct: true, correct_index: 1, explanation: { en: "x" }, sources: [] }));
    await client.submitAttempt({ attempt_id: "att1", question_id: "q1", selected_index: 1 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${BASE}/attempts`);
    expect(JSON.parse(init?.body as string)).toEqual({ attempt_id: "att1", question_id: "q1", selected_index: 1 });
    expect((init?.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
    fetchMock.mockResolvedValueOnce(jsonResponse({ next_due_at: "2026-02-01T00:00:00Z" }));
    await expect(client.submitReview({ review_id: "r1", card_id: "c1", rating: "good" })).resolves.toEqual({ next_due_at: "2026-02-01T00:00:00Z" });
    expect(JSON.parse(fetchMock.mock.calls[1][1]?.body as string)).toEqual({ review_id: "r1", card_id: "c1", rating: "good" });
  });

  it("parses the contract error envelope", async () => {
    const { client } = setup(jsonResponse({ error: { code: "bad_pdf", message: "Not a PDF", retryable: false } }, 422));
    const err = await client.getJob("j").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ code: "bad_pdf", message: "Not a PDF", retryable: false, status: 422 });
  });

  it("maps 413 and 5xx without a JSON body", async () => {
    const big = setup(new Response("too big", { status: 413 }));
    await expect(big.client.getProgress()).rejects.toMatchObject({ code: "payload_too_large", status: 413, retryable: false });
    const down = setup(new Response("<html>bad gateway</html>", { status: 502 }));
    await expect(down.client.getProgress()).rejects.toMatchObject({ code: "server_error", status: 502, retryable: true });
  });

  it("reports network failure as a retryable network_error", async () => {
    const { client } = setup(() => Promise.reject(new TypeError("Failed to fetch")));
    await expect(client.listEditions()).rejects.toMatchObject({ code: "network_error", retryable: true, status: 0 });
  });

  it("rethrows aborts untouched and passes the signal to fetch", async () => {
    const ctrl = new AbortController();
    const fetchMock = vi.fn((_u: string, init?: RequestInit) =>
      new Promise<Response>((_res, rej) => {
        init?.signal?.addEventListener("abort", () => rej(Object.assign(new Error("Aborted"), { name: "AbortError" })));
      }),
    );
    const client = new HttpClient(BASE, fetchMock);
    const p = client.getArticle("a1", ctrl.signal);
    ctrl.abort();
    await expect(p).rejects.toMatchObject({ name: "AbortError" });
    expect(fetchMock.mock.calls[0][1]?.signal).toBe(ctrl.signal);
  });

  it("fills optional arrays and rejects non-JSON success bodies", async () => {
    const a = setup(jsonResponse({ id: "a", edition_id: "e", title: { en: "T" }, subject: "S", topic: {}, relevance: "low", reason: {}, source: {}, gs_papers: null }));
    const article = await a.client.getArticle("a");
    expect(article.pyqs).toEqual([]);
    expect(article.gs_papers).toEqual([]);
    const bad = setup(new Response("not json", { status: 200 }));
    await expect(bad.client.getProgress()).rejects.toMatchObject({ code: "invalid_response" });
  });

  it("chooses the client from env without silent fallback", () => {
    expect(createClientFromEnv({ VITE_DATA_MODE: "http", VITE_API_BASE_URL: BASE } as ImportMetaEnv).client).toBeInstanceOf(HttpClient);
    expect(createClientFromEnv({} as ImportMetaEnv).client).toBeInstanceOf(MockClient);
  });
});
