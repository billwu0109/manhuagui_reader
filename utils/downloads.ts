import type { Comic } from "./catalog";
import type { Chapter } from "./chapters";
import type { Site } from "../components/Settings";

export type DownloadTask = {
  key: string;
  site: Site;
  book: Comic;
  chapter: Chapter;
  group: string;
  order: number;
  addedAt?: number;
  waiting?: boolean;
  warning?: { message: string; action: string };
  state: "queued" | "running" | "paused" | "failed" | "complete" | "deleting";
  count: number;
  total: number;
  bytes: number;
  error?: string;
};
export function downloadKey(site: Site, path: string) {
  const match = /^\/comic\/(\d+)\/(\d+)\.html$/.exec(path);
  if (!match) throw Error("无效章节");
  return [site, match[1], match[2]].join("/");
}
export function restoreTasks(tasks: DownloadTask[]) {
  return tasks
    .filter(
      (item) =>
        item.key === downloadKey(item.site, item.chapter.path) &&
        item.chapter.path.startsWith(item.book.path),
    )
    .map((item) =>
      item.state === "running" || item.state === "queued"
        ? { ...item, waiting: false, state: "paused" as const }
        : item,
    );
}
export function localPages(task: DownloadTask) {
  if (
    task.state !== "complete" ||
    task.total !== task.count ||
    task.total < 1 ||
    task.total > 3000
  )
    throw Error("本机章节不完整");
  return Array.from(
    { length: task.total },
    (_, index) => "offline:" + task.key + "/" + index,
  );
}
