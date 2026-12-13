export const labels = {
  updated: "最近更新",
  added: "最近添加",
  read: "最近阅读",
  title: "书名",
  size: "占用空间",
  ascending: "章节正序",
  descending: "章节倒序",
};
export type Order = keyof typeof labels;
export const options: Record<string, Order[]> = {
  subscriptions: ["updated", "added", "read", "title"],
  recent: ["read", "added", "updated", "title"],
  downloads: ["added", "updated", "read", "title", "size"],
  chapters: ["ascending", "descending", "added", "size"],
};
type Fields = {
  title?: string;
  updated?: string;
  added?: number;
  read?: number;
  size?: number;
  order?: number;
};
export function sorted<T>(
  items: readonly T[],
  order: Order,
  fields: (item: T, index: number) => Fields,
) {
  const entries = items.map((item, index) => ({
    item,
    values: fields(item, index),
    index,
  }));
  function compare(a: Fields, b: Fields) {
    switch (order) {
      case "title":
        return (a.title ?? "").localeCompare(b.title ?? "", "zh-CN", {
          numeric: true,
        });
      case "updated":
        return (b.updated ?? "").localeCompare(a.updated ?? "");
      case "ascending":
        return (a.order ?? 0) - (b.order ?? 0);
      case "descending":
        return (b.order ?? 0) - (a.order ?? 0);
      default:
        return (b[order] ?? 0) - (a[order] ?? 0);
    }
  }
  return entries
    .sort((a, b) => compare(a.values, b.values) || a.index - b.index)
    .map((entry) => entry.item);
}
