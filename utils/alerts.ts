import { requireNativeModule } from "expo";
import { PermissionsAndroid, Platform } from "react-native";
import type { Site } from "../components/Settings";
import { translate, type Language } from "./language";

export type AlertSettings = {
  hours: number;
  chapters: boolean;
  complete: boolean;
  failed: boolean;
  allowed: boolean;
  language: Language;
  result: string;
  checked: number;
  revision: number;
};
const account = requireNativeModule<{
  alerts(site: Site, changes: string): Promise<string>;
  checkUpdates(site: Site): Promise<string>;
}>("ManhuaguiAccount");
const nativeLabels = [
  "下载完成",
  "下载失败",
  "订阅漫画有新章节",
  "漫画柜阅读器 · 下载管理",
  "下载进度",
  "等待 Wi-Fi 连接",
  "正在读取章节",
  "正在下载",
  "加载中",
  "页加载失败 · 点击重试",
  "第",
  "页",
];
export async function configureAlerts(
  site: Site,
  changes: Partial<AlertSettings> = {},
): Promise<AlertSettings> {
  const language = changes.language;
  const strings = language
    ? Object.fromEntries(
        nativeLabels.map((key) => [key, translate(language, key)]),
      )
    : undefined;
  return JSON.parse(
    await account.alerts(site, JSON.stringify({ ...changes, strings })),
  );
}
export const checkUpdates = (site: Site) => account.checkUpdates(site);
export async function requestNotifications() {
  if (Platform.OS !== "android" || Platform.Version < 33) return;
  const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
  if (!(await PermissionsAndroid.check(permission).catch(() => false)))
    await PermissionsAndroid.request(permission).catch(() => {});
}
