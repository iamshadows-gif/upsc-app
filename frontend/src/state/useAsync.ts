import { useCallback, useEffect, useState } from "react";
import { ApiError, isAbortError, toApiError } from "../api/errors";

export type AsyncState<T> =
  | { status: "loading" }
  | { status: "error"; error: ApiError }
  | { status: "ready"; data: T };

/** Runs `loader` on mount / dependency change with an AbortController; aborts on cleanup. */
export function useAsync<T>(loader: (signal: AbortSignal) => Promise<T>, deps: readonly unknown[]) {
  const [state, setState] = useState<AsyncState<T>>({ status: "loading" });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    setState((s) => (s.status === "loading" ? s : { status: "loading" }));
    loader(ctrl.signal).then(
      (data) => {
        if (!ctrl.signal.aborted) setState({ status: "ready", data });
      },
      (err: unknown) => {
        if (ctrl.signal.aborted || isAbortError(err)) return;
        setState({ status: "error", error: toApiError(err) });
      },
    );
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const mutate = useCallback((fn: (data: T) => T) => {
    setState((s) => (s.status === "ready" ? { status: "ready", data: fn(s.data) } : s));
  }, []);
  return { state, reload, mutate };
}
