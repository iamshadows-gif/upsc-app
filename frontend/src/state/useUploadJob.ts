import { useCallback, useEffect, useRef, useState } from "react";
import type { StudyClient } from "../api/studyClient";
import { ApiError, isAbortError, toApiError } from "../api/errors";
import type { Job, Lang } from "../types/api";

export const POLL_INTERVAL_MS = 2000;
export const POLL_TIMEOUT_MS = 30 * 60 * 1000;

export type FileProblem = "not_pdf" | "empty" | "multiple";

export type UploadPhase =
  | "idle"
  | "submitting"
  | "queued"
  | "processing"
  | "ready"
  | "failed"
  /** polling stopped (timeout or connection problem) but the job may still be running: offer Resume */
  | "interrupted";

export interface UploadState {
  phase: UploadPhase;
  file: File | null;
  fileProblem: FileProblem | null;
  stage: string | null;
  progress: number | null;
  editionId: string | null;
  ocr: Job["ocr"] | null;
  error: ApiError | null;
  jobId: string | null;
}

const initial: UploadState = {
  phase: "idle",
  file: null,
  fileProblem: null,
  stage: null,
  progress: null,
  editionId: null,
  ocr: null,
  error: null,
  jobId: null,
};

export function validateFile(file: File): FileProblem | null {
  const looksPdf = file.type === "application/pdf" || (file.type === "" && /\.pdf$/i.test(file.name));
  if (!looksPdf) return "not_pdf";
  if (file.size <= 0) return "empty";
  return null;
}

/**
 * Upload + polling state machine. The File lives only in memory.
 * Polling stops on unmount, on replacement/removal of the file, on a terminal status,
 * and after 30 minutes (phase "interrupted", resumable).
 */
export function useUploadJob(client: StudyClient, language: Lang) {
  const [state, setState] = useState<UploadState>(initial);
  const runRef = useRef(0);
  const ctrlRef = useRef<AbortController | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lockRef = useRef(false);

  const stop = useCallback(() => {
    runRef.current += 1;
    ctrlRef.current?.abort();
    ctrlRef.current = null;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    lockRef.current = false;
  }, []);

  useEffect(() => stop, [stop]);

  const poll = useCallback(
    (jobId: string, run: number) => {
      const startedAt = Date.now();
      const tick = async () => {
        if (run !== runRef.current) return;
        if (Date.now() - startedAt >= POLL_TIMEOUT_MS) {
          lockRef.current = false;
          setState((s) => ({
            ...s,
            phase: "interrupted",
            error: new ApiError({ code: "poll_timeout", message: "Stopped waiting after 30 minutes", retryable: true }),
          }));
          return;
        }
        const ctrl = new AbortController();
        ctrlRef.current = ctrl;
        try {
          const job = await client.getJob(jobId, ctrl.signal);
          if (run !== runRef.current) return;
          if (job.status === "ready") {
            lockRef.current = false;
            setState((s) => ({ ...s, phase: "ready", stage: job.stage, progress: job.progress ?? 100, editionId: job.edition_id, ocr: job.ocr ?? null, error: null }));
            return;
          }
          if (job.status === "failed") {
            lockRef.current = false;
            const e = job.error;
            setState((s) => ({
              ...s,
              phase: "failed",
              stage: job.stage,
              progress: job.progress,
              error: new ApiError({
                code: e?.code ?? "job_failed",
                message: e?.message ?? "Processing failed",
                retryable: e?.retryable ?? true,
              }),
            }));
            return;
          }
          setState((s) => ({
            ...s,
            phase: job.status === "queued" ? "queued" : "processing",
            stage: job.stage,
            progress: job.progress,
            ocr: job.ocr ?? null,
            error: null,
          }));
          timerRef.current = setTimeout(() => void tick(), POLL_INTERVAL_MS);
        } catch (e) {
          if (run !== runRef.current || isAbortError(e)) return;
          lockRef.current = false;
          setState((s) => ({ ...s, phase: "interrupted", error: toApiError(e) }));
        }
      };
      void tick();
    },
    [client],
  );

  const start = useCallback(
    async (file: File, englishPdf = false) => {
      if (lockRef.current) return; // prevents double submission
      lockRef.current = true;
      const run = ++runRef.current;
      const ctrl = new AbortController();
      ctrlRef.current = ctrl;
      setState((s) => ({ ...s, phase: "submitting", error: null, stage: null, progress: null, editionId: null, ocr: null, jobId: null }));
      try {
        const { job_id } = await client.createEdition(file, language, ctrl.signal, englishPdf);
        if (run !== runRef.current) return;
        setState((s) => ({ ...s, phase: "queued", jobId: job_id }));
        poll(job_id, run);
      } catch (e) {
        if (run !== runRef.current || isAbortError(e)) return;
        lockRef.current = false;
        setState((s) => ({ ...s, phase: "failed", error: toApiError(e) }));
      }
    },
    [client, language, poll],
  );

  const selectFiles = useCallback(
    (files: FileList | File[] | null) => {
      const list = files ? Array.from(files) : [];
      if (list.length === 0) return;
      stop(); // a new selection replaces any running job
      if (list.length > 1) {
        setState({ ...initial, fileProblem: "multiple" });
        return;
      }
      const file = list[0];
      const problem = validateFile(file);
      setState(problem ? { ...initial, fileProblem: problem } : { ...initial, file });
    },
    [stop],
  );

  const removeFile = useCallback(() => {
    stop();
    setState(initial);
  }, [stop]);

  const submit = useCallback((englishPdf = false) => {
    if (state.file && (state.phase === "idle" || state.phase === "failed")) void start(state.file, englishPdf);
  }, [state.file, state.phase, start]);

  const resume = useCallback(() => {
    if (!state.jobId || lockRef.current) return;
    lockRef.current = true;
    const run = ++runRef.current;
    setState((s) => ({ ...s, phase: "processing", error: null }));
    poll(state.jobId, run);
  }, [state.jobId, poll]);

  return { state, selectFiles, removeFile, submit, resume };
}
