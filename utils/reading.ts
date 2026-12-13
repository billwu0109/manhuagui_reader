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
export type Bookmarks = Record<string, Progress>;
export function keysFor(path: string) {
  return {
    preferences: "reader.settings" + path,
    bookmarks: "reader.bookmarks" + path,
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
export async function saveProgress(book: string, progress: Progress) {
  const value = JSON.stringify(progress);
  await AsyncStorage.multiSet([
    [keysFor(book).last, value],
    ["reader.page" + progress.path, value],
  ]);
}
