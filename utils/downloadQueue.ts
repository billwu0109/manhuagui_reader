import AsyncStorage from "@react-native-async-storage/async-storage";
import { requireNativeModule } from "expo";
import { useSyncExternalStore } from "react";
import { Alert } from "react-native";
import { type DownloadTask, restoreTasks } from "./downloads";
import { chapterPages } from "./manifest";
import { Region_Required } from "./region.ts";

const storage = requireNativeModule<{
  downloadStatus(text: string): Promise<void>;
  downloadAllowed(): Promise<boolean>;
  downloadText(key: string, region: boolean): Promise<string>;
  downloadDelay(milliseconds: number): Promise<void>;
  savePage(key: string, index: number, url: string): Promise<number>;
  deleteChapter(key: string): Promise<boolean>;
}>("ChapterSurface");
const notifications = requireNativeModule<{
  downloadResult(success: boolean, key: string, body: string): Promise<void>;
}>("ManhuaguiAccount");
async function notifyResult(task: DownloadTask, success: boolean) {
  try {
    await notifications.downloadResult(
      success,
      task.key,
      task.book.title + " · " + task.chapter.title,
    );
  } catch {
    // Notification permissions must never affect the queue.
  }
}
const queueKey = "offline.queue.v1";
let tasks: DownloadTask[] = [];
let ready = false;
let working = false;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const snapshot = () => tasks;
export function useDownloads() {
  return useSyncExternalStore(subscribe, snapshot);
}
let writes = Promise.resolve();
let warned = false;
function commit(next: DownloadTask[]) {
  tasks = next;
  listeners.forEach((listener) => listener());
  const saved = JSON.stringify(next);
  writes = writes
    .then(() => AsyncStorage.setItem(queueKey, saved))
    .catch(() => {
      if (!warned) Alert.alert("无法保存下载进度", "请检查设备存储空间");
      warned = true;
    });
}
function patch(key: string, changes: Partial<DownloadTask>) {
  commit(
    tasks.map((item) => (item.key === key ? { ...item, ...changes } : item)),
  );
}
export async function restoreDownloads() {
  if (ready) return;
  try {
    const saved = await AsyncStorage.getItem(queueKey);
    const next = restoreTasks(JSON.parse(saved ?? "[]"));
    ready = true;
    commit(next);
    void run();
  } catch {
    Alert.alert("无法读取下载记录", "请重新打开应用。");
  }
}
export function enqueue(items: DownloadTask[]) {
  if (!ready) return Alert.alert("下载记录尚未加载，请稍后再试");
  const known = new Set(tasks.map((task) => task.key));
  const fresh = items.filter((item) => {
    if (known.has(item.key)) return false;
    known.add(item.key);
    return true;
  });
  if (fresh.length)
    commit([
      ...tasks,
      ...fresh.map((item) => ({ ...item, addedAt: Date.now() })),
    ]);
  void run();
}
export function control(
  keys: string[],
  state: "paused" | "queued" | "deleting",
) {
  const selected = new Set(keys);
  commit(
    tasks.map((item) =>
      selected.has(item.key) &&
      item.state !== "deleting" &&
      (state === "deleting" || item.state !== "complete")
        ? { ...item, state, waiting: false, error: undefined }
        : item,
    ),
  );
  void run();
}

// Leave more idle time after slow transfers, even when the next page starts a new chapter.
export function pageDelay(elapsedMs: number) {
  return 2000 + Math.min(8000, Math.max(0, Math.ceil(elapsedMs)));
}
async function run() {
  if (working) return;
  working = true;
  let service = false;
  try {
    while (true) {
      const removal = tasks.find((task) => task.state === "deleting");
      if (removal) {
        const deleted = await storage
          .deleteChapter(removal.key)
          .catch(() => false);
        if (deleted) commit(tasks.filter((task) => task.key !== removal.key));
        else
          patch(removal.key, {
            state: "failed",
            error: "删除失败，请重新删除",
          });
        continue;
      }
      const task = tasks.find((task) => task.state === "queued");
      if (!task) return;
      const { key, chapter, site, warning, book } = task;
      const running = () =>
        tasks.some((item) => item.key === key && item.state === "running");
      patch(key, { state: "running" });
      await writes;
      try {
        if (!running()) continue;
        const status = async (text: string) => {
          try {
            await storage.downloadStatus(text);
            service = true;
          } catch {
            throw Error("后台下载服务不可用，请回到应用后重试");
          }
        };
        await status("正在读取章节");
        if (!(await storage.downloadAllowed())) {
          await status("等待 Wi-Fi 连接");
          if (running()) patch(key, { waiting: true });
          while (
            running() &&
            !tasks.some((item) => item.state === "deleting") &&
            !(await storage.downloadAllowed())
          )
            await storage.downloadDelay(3000);
          if (running()) patch(key, { state: "queued", waiting: false });
          continue;
        }
        if (!running()) continue;
        const html = await storage.downloadText(key, false);
        const parse = (country?: string) =>
          chapterPages(
            html,
            chapter.path,
            warning ? book.path : undefined,
            country,
          );
        let pages: string[];
        try {
          pages = parse();
        } catch (reason) {
          if (!(reason instanceof Region_Required)) throw reason;
          if (!running()) continue;
          const country = JSON.parse(
            await storage.downloadText(key, true),
          ).country;
          if (
            typeof country !== "string" ||
            !/^[A-Z]{2}$/.test(country) ||
            ["XX", "ZZ", "HX"].includes(country)
          )
            throw Error("网站未能确认当前地区，请稍后重试");
          pages = parse(country);
        }
        if (!running()) continue;
        if (task.total && task.total !== pages.length)
          throw Error("章节已变更，请删除后重新下载");
        patch(key, { total: pages.length });
        let bytes = task.bytes;
        for (let index = task.count; index < pages.length; index++) {
          if (!running()) break;
          if (!(await storage.downloadAllowed())) {
            if (running()) patch(key, { state: "queued" });
            break;
          }
          await status(
            "正在下载 · 第 " + (index + 1) + " / " + pages.length + " 页",
          );
          if (!running()) break;
          const started = performance.now();
          const length = await storage.savePage(key, index, pages[index]);
          const delay = pageDelay(performance.now() - started);
          if (!running()) break;
          if (length === -1) throw Error("存储空间不足");
          if (length <= 0) throw Error("图片请求失败 · HTTP " + -length);
          bytes += length;
          patch(key, {
            count: index + 1,
            bytes,
            state: index + 1 === pages.length ? "complete" : "running",
          });
          if (index + 1 === pages.length) {
            await writes;
            await notifyResult(task, true);
          }
          await storage.downloadDelay(delay);
        }
      } catch (error) {
        const blocked = await storage
          .downloadAllowed()
          .then((allowed) => !allowed)
          .catch(() => false);
        if (
          running() &&
          blocked &&
          !(error instanceof Error && error.message.includes("后台下载服务"))
        ) {
          patch(key, { state: "queued" });
          continue;
        }
        if (running()) {
          const message =
            error instanceof Error && !error.message.includes("http")
              ? error.message
              : "图片加载失败";
          patch(key, { state: "failed", error: message });
          control(
            tasks
              .filter((item) => item.state === "queued")
              .map((item) => item.key),
            "paused",
          );
          await notifyResult(task, false);
        }
      }
    }
  } finally {
    if (service) await storage.downloadStatus("").catch(() => {});
    working = false;
    if (
      tasks.some((task) => task.state === "queued" || task.state === "deleting")
    )
      void run();
  }
}
