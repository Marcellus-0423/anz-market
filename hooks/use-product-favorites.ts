"use client";

import { useCallback, useEffect, useState } from "react";

const keyPrefix = "anz-market-favorite-v1:";

export function useProductFavorites() {
  const [favorites, setFavorites] = useState<ReadonlySet<string> | null>(null);

  useEffect(() => {
    function restore() {
      try {
        const saved = new Set<string>();
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key?.startsWith(keyPrefix)) saved.add(key.slice(keyPrefix.length));
        }
        setFavorites(saved);
      } catch {
        setFavorites((current) => current ?? new Set<string>());
      }
    }

    function sync(event: StorageEvent) {
      if (event.key === null || event.key.startsWith(keyPrefix)) restore();
    }

    restore();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  const onFavorite = useCallback((id: string, saved: boolean) => {
    try {
      if (saved) localStorage.setItem(keyPrefix + id, "1");
      else localStorage.removeItem(keyPrefix + id);
    } catch { /* The in-memory selection still works. */ }
    setFavorites((current) => {
      const next = new Set(current ?? []);
      if (saved) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  return { favorites, onFavorite };
}
