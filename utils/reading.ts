import type { Comic } from "./catalog";
import AsyncStorage from "@react-native-async-storage/async-storage";
export const defaults = {
  mode: "ltr",
  fit: "contain",
  spread: false,
  crop: false,
  volume: false,
  background: "#101311",
  warm: false,
  brightness: -1,
  edge: 0.3,
  automatic: 0,
  next: true,
  display: true,
};
export type Preferences = typeof defaults;
export type Progress = {
  path: string;
  title: string;
  page: number;
  time: number;
  total: number;
};
export function keysFor(path: string) {
  return {
    preferences: "reader.settings" + path,
    last: "reader.last" + path,
  };
}
export async function readLocal<T>(key: string, fallback: T): Promise<T> {
  try {
    const saved = await AsyncStorage.getItem(key);
    return saved ? (JSON.parse(saved) ?? fallback) : fallback;
  } catch {
    return fallback;
  }
}
export async function saveProgress(book: Comic, progress: Progress) {
  const value = JSON.stringify(progress);
  await AsyncStorage.multiSet([
    [keysFor(book.path).last, JSON.stringify({ ...progress, book })],
    ["reader.page" + progress.path, value],
  ]);
}

export type RecentBook = Progress & { book: Comic };

export async function recentBooks(): Promise<RecentBook[]> {
  const keys = await AsyncStorage.getAllKeys();
  const entries = await AsyncStorage.multiGet(
    keys.filter((key) => /^reader\.last\/comic\/\d+\/$/.test(key)),
  );
  const books: RecentBook[] = [];
  let known: Map<string, Comic> | undefined;
  for (const [key, raw] of entries) {
    if (!raw) continue;
    const path = key.slice("reader.last".length);
    try {
      const progress = JSON.parse(raw);
      if (
        !progress.path?.startsWith(path) ||
        !Number.isInteger(progress.page) ||
        !Number.isFinite(progress.time)
      )
        continue;
      // Older releases stored chapter progress without cover or title.
      if (!known && !progress.book) {
        known = new Map();
        for (const directory of keys.filter((key) =>
          key.startsWith("directory:"),
        )) {
          const catalog = await readLocal<{ books: Comic[] }>(directory, {
            books: [],
          });
          if (Array.isArray(catalog.books))
            for (const book of catalog.books) known.set(book.path, book);
        }
      }
      const book =
        progress.book?.path === path
          ? progress.book
          : (known?.get(path) ?? {
              path,
              title: "漫画 " + path.split("/")[2],
              cover: "",
              score: "",
              chapter: "",
            });
      books.push({ ...progress, book });
    } catch {
      continue;
    }
  }
  return books.sort((first, second) => second.time - first.time);
}

export async function chapterProgress(paths: string[]) {
  const records = await AsyncStorage.multiGet(
    paths.map((path) => "reader.page" + path),
  );
  const labels = new Map<string, string>();
  for (const [key, raw] of records) {
    if (!raw) continue;
    try {
      const { path, page, total } = JSON.parse(raw);
      if (
        key !== "reader.page" + path ||
        !Number.isInteger(page) ||
        !Number.isInteger(total) ||
        page < 0 ||
        page >= total
      )
        continue;
      labels.set(path, page + 1 === total ? "已读" : `第${page + 1}页`);
    } catch {
      continue;
    }
  }
  return labels;
}
