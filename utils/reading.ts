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
  preload: 1,
  next: true,
  display: true,
};
export type Preferences = typeof defaults;
export type Progress = {
  addedAt?: number;
  path: string;
  title: string;
  page: number;
  time: number;
  total: number;
};
export const preferenceKey = "reader.settings.global";
export async function readerPreferences(): Promise<Preferences> {
  const saved = await readLocal<Preferences | null>(preferenceKey, null);
  if (saved) return saved;
  // Migrate once, independently of which title is opened after upgrading.
  try {
    const oldKeys = (await AsyncStorage.getAllKeys()).filter((key) =>
      /^reader\.settings\/comic\/\d+\/$/.test(key),
    );
    let settings = defaults;
    if (oldKeys.length) {
      const legacy = new Map(await AsyncStorage.multiGet(oldKeys));
      for (const record of await recentBooks()) {
        const raw = legacy.get("reader.settings" + record.book.path);
        if (!raw) continue;
        try {
          settings = { ...defaults, ...JSON.parse(raw) };
          break;
        } catch {
          continue;
        }
      }
    }
    await AsyncStorage.setItem(preferenceKey, JSON.stringify(settings));
    return settings;
  } catch {
    return defaults;
  }
}
export function keysFor(path: string) {
  return {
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

export async function removeHistory(bookPath?: string | string[]) {
  const selected =
    bookPath === undefined
      ? undefined
      : new Set(Array.isArray(bookPath) ? bookPath : [bookPath]);
  if (selected && [...selected].some((path) => !/^\/comic\/\d+\/$/.test(path)))
    throw Error("无效漫画路径");
  const keys = (await AsyncStorage.getAllKeys()).filter((key) => {
    const path =
      /^reader\.last(\/comic\/\d+\/)$/.exec(key)?.[1] ??
      /^reader\.page(\/comic\/\d+\/)\d+\.html$/.exec(key)?.[1];
    return path !== undefined && (!selected || selected.has(path));
  });
  if (keys.length) await AsyncStorage.multiRemove(keys);
}

type ShelfEntry = { path: string; latestPath?: string; updated?: string };
export async function subscriptionUpdates(
  books: ShelfEntry[],
  site: string,
  recent: RecentBook[],
) {
  const latest = books.filter((book) => book.latestPath);
  if (!latest.length) return new Set<string>();
  const prefix = "subscription.latest." + site;
  const [opened, records] = await Promise.all([
    chapterProgress(latest.map((book) => book.latestPath!)),
    AsyncStorage.multiGet(latest.map((book) => prefix + book.path)),
  ]);
  const previous = new Map(records);
  const times = new Map(
    recent.map((record) => [record.book.path, record.time]),
  );
  const updates = new Set<string>();
  const changes: [string, string][] = [];
  for (const book of latest) {
    const key = prefix + book.path;
    const baseline = previous.get(key);
    const path = book.latestPath!;
    const lastRead = times.get(book.path);
    const newer =
      lastRead &&
      book.updated &&
      book.updated >
        new Date(lastRead + 8 * 3600000).toISOString().slice(0, 10);
    // First observation establishes a baseline. Merely visiting details never acknowledges an update.
    if (!opened.has(path) && (baseline ? baseline !== path : newer)) {
      updates.add(book.path);
    } else if (baseline !== path) changes.push([key, path]);
  }
  if (changes.length) await AsyncStorage.multiSet(changes);
  return updates;
}
