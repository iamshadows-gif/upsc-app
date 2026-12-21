import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { StudyClient } from "../api/studyClient";
import { ApiError, isAbortError, toApiError } from "../api/errors";
import type { MockClient } from "../mocks/mockClient";
import type { Article, Progress } from "../types/api";

type Loadable = "loading" | "ready" | "error";

interface StudyValue {
  client: StudyClient;
  mock: MockClient | null;
  bookmarkIds: ReadonlySet<string>;
  bookmarksStatus: Loadable;
  bookmarksError: ApiError | null;
  /** Optimistically toggles; rejects (after rolling back) when the server call fails. */
  toggleBookmark: (articleId: string) => Promise<void>;
  isBookmarkBusy: (articleId: string) => boolean;
  refreshBookmarks: () => Promise<void>;
  progress: Progress | null;
  progressStatus: Loadable;
  progressError: ApiError | null;
  refreshProgress: () => Promise<void>;
  /** Cached article lookup used for titles on Saved / Progress. */
  lookupArticle: (id: string) => Promise<Article>;
  /** Clears cached lookups (after demo scenario changes or reset). */
  invalidate: () => void;
  /** Bumped by invalidate() so dependent views reload. */
  epoch: number;
}

const StudyContext = createContext<StudyValue | null>(null);

export function StudyProvider({ client, mock = null, children }: { client: StudyClient; mock?: MockClient | null; children: ReactNode }) {
  const [bookmarkIds, setBookmarkIds] = useState<ReadonlySet<string>>(new Set());
  const [bookmarksStatus, setBookmarksStatus] = useState<Loadable>("loading");
  const [bookmarksError, setBookmarksError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const busyRef = useRef(new Set<string>());
  const [progress, setProgress] = useState<Progress | null>(null);
  const [progressStatus, setProgressStatus] = useState<Loadable>("loading");
  const [progressError, setProgressError] = useState<ApiError | null>(null);
  const [epoch, setEpoch] = useState(0);
  const cache = useRef(new Map<string, Promise<Article>>());
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const refreshBookmarks = useCallback(async () => {
    try {
      const out = await client.getBookmarks();
      if (!mounted.current) return;
      setBookmarkIds(new Set(out.article_ids));
      setBookmarksError(null);
      setBookmarksStatus("ready");
    } catch (e) {
      if (isAbortError(e) || !mounted.current) return;
      setBookmarksError(toApiError(e));
      setBookmarksStatus("error");
    }
  }, [client]);

  const refreshProgress = useCallback(async () => {
    try {
      const p = await client.getProgress();
      if (!mounted.current) return;
      setProgress(p);
      setProgressError(null);
      setProgressStatus("ready");
    } catch (e) {
      if (isAbortError(e) || !mounted.current) return;
      setProgressError(toApiError(e));
      setProgressStatus("error");
    }
  }, [client]);

  useEffect(() => {
    if (client.mode === "http") return;
    void refreshBookmarks();
    void refreshProgress();
  }, [client.mode, refreshBookmarks, refreshProgress, epoch]);

  const toggleBookmark = useCallback(
    async (articleId: string) => {
      if (busyRef.current.has(articleId)) return;
      busyRef.current.add(articleId);
      setBusy(new Set(busyRef.current));
      const wasSaved = bookmarkIds.has(articleId);
      const apply = (saved: boolean) =>
        setBookmarkIds((prev) => {
          const next = new Set(prev);
          if (saved) next.add(articleId);
          else next.delete(articleId);
          return next;
        });
      apply(!wasSaved);
      try {
        if (wasSaved) await client.removeBookmark(articleId);
        else await client.saveBookmark(articleId);
      } catch (e) {
        apply(wasSaved);
        throw toApiError(e);
      } finally {
        busyRef.current.delete(articleId);
        if (mounted.current) setBusy(new Set(busyRef.current));
      }
    },
    [client, bookmarkIds],
  );

  const lookupArticle = useCallback(
    (id: string) => {
      let p = cache.current.get(id);
      if (!p) {
        p = client.getArticle(id);
        p.catch(() => cache.current.delete(id));
        cache.current.set(id, p);
      }
      return p;
    },
    [client],
  );

  const invalidate = useCallback(() => {
    cache.current.clear();
    setEpoch((n) => n + 1);
  }, []);

  const value = useMemo<StudyValue>(
    () => ({
      client,
      mock,
      bookmarkIds,
      bookmarksStatus,
      bookmarksError,
      toggleBookmark,
      isBookmarkBusy: (id) => busy.has(id),
      refreshBookmarks,
      progress,
      progressStatus,
      progressError,
      refreshProgress,
      lookupArticle,
      invalidate,
      epoch,
    }),
    [client, mock, bookmarkIds, bookmarksStatus, bookmarksError, toggleBookmark, busy, refreshBookmarks, progress, progressStatus, progressError, refreshProgress, lookupArticle, invalidate, epoch],
  );
  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>;
}

export function useStudy(): StudyValue {
  const ctx = useContext(StudyContext);
  if (!ctx) throw new Error("useStudy must be used inside <StudyProvider>");
  return ctx;
}
