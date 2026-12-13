import NetworkStats from "./NetworkStats";
import { useTranslation } from "../utils/language";
import React, { useEffect, useState } from "react";
import { Alert, AppState, Linking, View } from "react-native";
import { Button, Chip, List, Switch, Text, useTheme } from "react-native-paper";
import type { Site } from "./Settings";
import {
  checkUpdates,
  configureAlerts,
  requestNotifications,
  type AlertSettings,
} from "../utils/alerts";
export default function NotificationSettings({ site }: { site: Site }) {
  const translate = useTranslation();

  const { colors } = useTheme();
  const [settings, setSettings] = useState<AlertSettings>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function save(changes: Partial<AlertSettings> = {}, ask = false) {
    setBusy(true);
    try {
      if (ask) await requestNotifications();
      setSettings(await configureAlerts(site, changes));
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void save();
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") void save();
    });
    return () => listener.remove();
  }, [site]);
  useEffect(() => {
    if (!settings?.hours || settings.checked) return;
    const timer = setInterval(() => {
      void configureAlerts(site)
        .then(setSettings)
        .catch(() => setFailed(true));
    }, 5000);
    const timeout = setTimeout(() => clearInterval(timer), 60000);
    return () => {
      clearInterval(timer);
      clearTimeout(timeout);
    };
  }, [site, settings?.hours, settings?.checked]);
  async function check() {
    setBusy(true);
    try {
      await checkUpdates(site);
      await save();
    } catch {
      Alert.alert(translate("检查失败"), translate("请稍后重试"));
      setBusy(false);
    }
  }
  const toggle = (key: "chapters" | "complete" | "failed", label: string) => {
    if (!settings) return null;
    return (
      <List.Item
        title={label}
        style={{ paddingVertical: 0, paddingRight: 0 }}
        right={() => (
          <Switch
            accessibilityLabel={label}
            disabled={busy}
            value={settings[key]}
            onValueChange={(value) => save({ [key]: value }, value)}
          />
        )}
      />
    );
  };
  return (
    <>
      <Text variant="titleMedium" style={{ color: colors.primary }}>
        {translate("通知")}
      </Text>
      <View
        style={{
          padding: 16,
          borderRadius: 18,
          gap: 8,
          backgroundColor: colors.surface,
        }}
      >
        {settings && (
          <>
            {toggle("complete", translate("下载完成通知"))}
            {toggle("failed", translate("下载失败通知"))}
            {!settings.allowed && (
              <Button
                icon="bell-off-outline"
                onPress={async () => {
                  await requestNotifications();
                  const current = await configureAlerts(site);
                  setSettings(current);
                  if (!current.allowed) await Linking.openSettings();
                }}
              >
                {translate("开启系统通知权限")}
              </Button>
            )}
          </>
        )}
        {failed && (
          <Button onPress={() => save()}>
            {translate("加载失败，点击重试")}
          </Button>
        )}
      </View>
      {settings && (
        <List.Accordion
          title={translate("实验室")}
          left={(props) => <List.Icon {...props} icon="flask-outline" />}
          style={{ backgroundColor: colors.surface, borderRadius: 18 }}
        >
          <View
            style={{
              gap: 12,
              padding: 12,
              backgroundColor: colors.surface,
              borderRadius: 18,
            }}
          >
            {toggle("chapters", translate("新章节通知"))}
            <Text variant="titleMedium">{translate("自动检查订阅更新")}</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {[0, 1, 3, 6, 12, 24].map((hours) => (
                <Chip
                  key={hours}
                  disabled={busy}
                  selected={settings.hours === hours}
                  onPress={() =>
                    save({ hours }, hours > 0 && settings.chapters)
                  }
                >
                  {hours ? hours + translate(" 小时") : translate("关闭")}
                </Chip>
              ))}
            </View>
            <Text
              variant="bodySmall"
              style={{ color: colors.onSurfaceVariant }}
            >
              {translate(
                "需勾选「记住登录」。首次检查建立记录，之后有新章节时提醒。实际时间由系统安排。",
              )}
            </Text>
            {settings.checked > 0 && (
              <Text variant="bodySmall">
                {settings.result === "active"
                  ? translate("检查成功")
                  : settings.result === "guest"
                    ? translate("请先登录并记住登录")
                    : settings.result === "expired"
                      ? translate("登录已过期，请重新登录")
                      : translate("检查失败")}{" "}
                · {new Date(settings.checked).toLocaleString()}
              </Text>
            )}
            <Button disabled={busy} loading={busy} onPress={check}>
              {translate("立即检查")}
            </Button>
            <NetworkStats />
          </View>
        </List.Accordion>
      )}
    </>
  );
}
