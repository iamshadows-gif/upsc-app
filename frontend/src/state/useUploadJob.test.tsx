import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StudyClient } from "../api/studyClient";
import type { Job } from "../types/api";
import { pdfFile } from "../test/utils";
import { POLL_INTERVAL_MS, POLL_TIMEOUT_MS, useUploadJob, validateFile } from "./useUploadJob";

function stubClient(jobs: Job[], createDelay = 0) {
  let i = 0;
  const getJob = vi.fn(async () => jobs[Math.min(i++, jobs.length - 1)]);
  const createEdition = vi.fn(async () => {
    if (createDelay) await new Promise((r) => setTimeout(r, createDelay));
    return { job_id: "job1" };
  });
  return { client: { mode: "mock", createEdition, getJob } as unknown as StudyClient, getJob, createEdition };
}

const processing: Job = { status: "processing", stage: "extracting_text", progress: 30, edition_id: null, error: null };
const ready: Job = { status: "ready", stage: "done", progress: 100, edition_id: "ed1", error: null };

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

describe("upload validation", () => {
  it("accepts pdfs and rejects wrong type or zero size", () => {
    expect(validateFile(pdfFile())).toBeNull();
    expect(validateFile(pdfFile("a.txt", 10, "text/plain"))).toBe("not_pdf");
    expect(validateFile(pdfFile("a.pdf", 0))).toBe("empty");
  });

  it("selecting an invalid file or several files shows a problem and keeps nothing", () => {
    const { client } = stubClient([ready]);
    const { result } = renderHook(() => useUploadJob(client, "en"));
    act(() => result.current.selectFiles([pdfFile("a.txt", 10, "text/plain")]));
    expect(result.current.state.fileProblem).toBe("not_pdf");
    expect(result.current.state.file).toBeNull();
    act(() => result.current.selectFiles([pdfFile("a.pdf"), pdfFile("b.pdf")]));
    expect(result.current.state.fileProblem).toBe("multiple");
    act(() => result.current.selectFiles([pdfFile("ok.pdf")]));
    expect(result.current.state.file?.name).toBe("ok.pdf");
    expect(result.current.state.fileProblem).toBeNull();
    act(() => result.current.removeFile());
    expect(result.current.state.file).toBeNull();
  });
});

describe("upload polling", () => {
  it("polls every two seconds until ready, then stops", async () => {
    const { client, getJob, createEdition } = stubClient([processing, processing, ready]);
    const { result } = renderHook(() => useUploadJob(client, "hi"));
    act(() => result.current.selectFiles([pdfFile()]));
    act(() => result.current.submit());
    await tick(0);
    expect(createEdition).toHaveBeenCalledWith(expect.any(File), "hi", expect.any(AbortSignal), false);
    expect(getJob).toHaveBeenCalledTimes(1);
    expect(result.current.state.phase).toBe("processing");
    await tick(POLL_INTERVAL_MS - 1);
    expect(getJob).toHaveBeenCalledTimes(1);
    await tick(1);
    expect(getJob).toHaveBeenCalledTimes(2);
    await tick(POLL_INTERVAL_MS);
    expect(result.current.state).toMatchObject({ phase: "ready", editionId: "ed1" });
    await tick(POLL_INTERVAL_MS * 5);
    expect(getJob).toHaveBeenCalledTimes(3);
  });

  it("passes the OCR opt-in and retains OCR progress and failures", async () => {
    const ocrJob: Job = { ...processing, stage: "ocr_pages", progress: 77, ocr: { completed: 1, total: 2, failed_pages: [1] } };
    const done: Job = { ...ready, ocr: { completed: 2, total: 2, failed_pages: [1] } };
    const { client, createEdition } = stubClient([ocrJob, done]);
    const { result } = renderHook(() => useUploadJob(client, "en"));
    act(() => result.current.selectFiles([pdfFile()]));
    act(() => result.current.submit(true));
    await tick(0);
    expect(createEdition).toHaveBeenCalledWith(expect.any(File), "en", expect.any(AbortSignal), true);
    expect(result.current.state.ocr).toEqual(ocrJob.ocr);
    await tick(POLL_INTERVAL_MS);
    expect(result.current.state.ocr).toEqual(done.ocr);
  });

  it("stops polling on unmount", async () => {
    const { client, getJob } = stubClient([processing]);
    const { result, unmount } = renderHook(() => useUploadJob(client, "en"));
    act(() => result.current.selectFiles([pdfFile()]));
    act(() => result.current.submit());
    await tick(0);
    await tick(POLL_INTERVAL_MS);
    const calls = getJob.mock.calls.length;
    unmount();
    await tick(POLL_INTERVAL_MS * 10);
    expect(getJob).toHaveBeenCalledTimes(calls);
  });

  it("stops polling when the file is replaced or removed", async () => {
    const { client, getJob } = stubClient([processing]);
    const { result } = renderHook(() => useUploadJob(client, "en"));
    act(() => result.current.selectFiles([pdfFile("one.pdf")]));
    act(() => result.current.submit());
    await tick(0);
    const calls = getJob.mock.calls.length;
    act(() => result.current.selectFiles([pdfFile("two.pdf")]));
    await tick(POLL_INTERVAL_MS * 5);
    expect(getJob).toHaveBeenCalledTimes(calls);
    expect(result.current.state).toMatchObject({ phase: "idle" });
    expect(result.current.state.file?.name).toBe("two.pdf");
  });

  it("prevents double submission", async () => {
    const { client, createEdition } = stubClient([processing], 50);
    const { result } = renderHook(() => useUploadJob(client, "en"));
    act(() => result.current.selectFiles([pdfFile()]));
    act(() => {
      result.current.submit();
      result.current.submit();
    });
    await tick(60);
    act(() => result.current.submit());
    expect(createEdition).toHaveBeenCalledTimes(1);
  });

  it("gives up after five minutes and can resume", async () => {
    const { client, getJob } = stubClient([processing]);
    const { result } = renderHook(() => useUploadJob(client, "en"));
    act(() => result.current.selectFiles([pdfFile()]));
    act(() => result.current.submit());
    await tick(POLL_TIMEOUT_MS + POLL_INTERVAL_MS);
    expect(result.current.state.phase).toBe("interrupted");
    expect(result.current.state.error?.code).toBe("poll_timeout");
    const calls = getJob.mock.calls.length;
    await tick(POLL_INTERVAL_MS * 5);
    expect(getJob).toHaveBeenCalledTimes(calls);
    act(() => result.current.resume());
    await tick(0);
    expect(getJob.mock.calls.length).toBeGreaterThan(calls);
    expect(result.current.state.phase).toBe("processing");
  });

  it("reports failed jobs and allows retry with a new job", async () => {
    const failed: Job = { status: "failed", stage: "extraction", progress: null, edition_id: null, error: { code: "x", message: "boom", retryable: true } };
    const { client, createEdition } = stubClient([failed]);
    const { result } = renderHook(() => useUploadJob(client, "en"));
    act(() => result.current.selectFiles([pdfFile()]));
    act(() => result.current.submit());
    await tick(0);
    expect(result.current.state).toMatchObject({ phase: "failed", error: { retryable: true } });
    act(() => result.current.submit());
    await tick(0);
    expect(createEdition).toHaveBeenCalledTimes(2);
  });
});
