"use client";

import { useCallback, useEffect, useState } from "react";
import { getPublic } from "./public-api";

// The answer for one address. A short wait keeps typing in a search box from asking at every key.
export function usePublic<T>(path: string) {
  const [state, setState] = useState<{ path: string; data?: T; status?: number }>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      getPublic<T>(path, controller.signal).then(
        (data) => setState({ path, data }),
        (error: { status?: number }) => { if (!controller.signal.aborted) setState({ path, status: error.status ?? 0 }); },
      );
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [path, attempt]);

  const retry = useCallback(() => { setState(undefined); setAttempt((value) => value + 1); }, []);
  const current = state?.path === path ? state : undefined;
  return { data: current?.data, status: current?.status, retry };
}
