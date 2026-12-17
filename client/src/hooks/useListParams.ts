import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router";

/**
 * Keeps list filters, sorting and page in the URL so views are shareable and
 * insight links (e.g. ?status=pending) land on the right filter.
 * `defaults` must be a stable object (declare it at module level).
 */
export function useListParams<T extends Record<string, string>>(defaults: T) {
  const [params, setParams] = useSearchParams();

  const values = useMemo(
    () =>
      Object.fromEntries(
        Object.keys(defaults).map((key) => [key, params.get(key) ?? defaults[key]]),
      ) as T,
    [params, defaults],
  );

  const page = Math.max(1, Number(params.get("page")) || 1);

  const set = useCallback(
    (patch: Partial<Record<keyof T | "page", string>>) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(patch)) {
            if (!value || value === defaults[key]) next.delete(key);
            else next.set(key, value);
          }
          if (!("page" in patch)) next.delete("page");
          return next;
        },
        { replace: true },
      ),
    [setParams, defaults],
  );

  return { values, page, set };
}
