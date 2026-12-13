import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import type { Comic } from "./catalog";

export function rememberUpdates(books: Comic[]) {
  const pairs: [string, string][] = [];
  for (const book of books)
    if (book.updated) pairs.push(["updated" + book.path, book.updated]);
  if (pairs.length) AsyncStorage.multiSet(pairs).catch(() => {});
}
export function useUpdateDates(paths: string[], active: boolean) {
  const [dates, setDates] = useState(new Map<string, string>());
  const keys = [...new Set(paths)].join(",");
  useEffect(() => {
    if (!keys || !active) return;
    let disposed = false;
    AsyncStorage.multiGet(keys.split(",").map((path) => "updated" + path))
      .then((rows) => {
        if (!disposed)
          setDates(
            new Map(
              rows.map(([key, date]) => [
                key.slice("updated".length),
                date ?? "",
              ]),
            ),
          );
      })
      .catch(() => {});
    return () => {
      disposed = true;
    };
  }, [keys, active]);
  return dates;
}
