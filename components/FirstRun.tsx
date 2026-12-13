import { requestNotifications } from "../utils/alerts";
import React, { useEffect, useState } from "react";
import { ScrollView, View, BackHandler, Alert } from "react-native";
import { Icon, Button, RadioButton, Text, useTheme } from "react-native-paper";
import { useTranslation } from "../utils/language";
import type { Site } from "./Settings";
import Account from "./Account";

export default function FirstRun({
  step,
  site,
  setSite,
  advance,
}: {
  step: "site" | "login" | "notifications";
  site: Site;
  setSite: (site: Site) => void;
  advance: (next: "site" | "login" | "notifications" | "done") => Promise<void>;
}) {
  const translate = useTranslation();
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);
  const notifications = step === "notifications";
  const login = step === "login";
  async function move(next: "site" | "login" | "notifications" | "done") {
    if (busy) return;
    setBusy(true);
    try {
      await advance(next);
    } catch {
      Alert.alert(translate("保存失败，请检查设备存储后重试。"));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!login && !notifications) return;
    const handler = BackHandler.addEventListener("hardwareBackPress", () => {
      void move(notifications ? "login" : "site");
      return true;
    });
    return () => handler.remove();
  }, [login, notifications, busy]);
  return (
    <ScrollView
      contentContainerStyle={{
        flexGrow: 1,
        justifyContent: "center",
        width: "100%",
        maxWidth: 560,
        alignSelf: "center",
        padding: 24,
        gap: 20,
      }}
    >
      <Icon
        source={
          notifications
            ? "bell-outline"
            : login
              ? "account-circle-outline"
              : "web"
        }
        size={54}
        color={colors.primary}
      />
      <Text variant="labelLarge" style={{ color: colors.primary }}>
        {notifications ? "4 / 4" : login ? "3 / 4" : "2 / 4"} ·{" "}
        {translate("漫画柜阅读器")}
      </Text>
      <Text variant="headlineMedium" style={{ fontWeight: "700" }}>
        {notifications
          ? translate("开启通知")
          : login
            ? translate("推荐登录")
            : translate("选择站点")}
      </Text>
      {notifications ? (
        <>
          <Text variant="bodyLarge">
            {translate(
              "允许通知后，可以在系统通知栏查看下载进度、完成和失败提醒。需要新章节提醒时，可在「设置」的「实验室」中开启自动检查。",
            )}
          </Text>
          <Button
            mode="contained"
            contentStyle={{ minHeight: 50 }}
            disabled={busy}
            onPress={async () => {
              await requestNotifications();
              await move("done");
            }}
          >
            {translate("允许通知")}
          </Button>
          <Button mode="outlined" disabled={busy} onPress={() => move("done")}>
            {translate("暂不开启")}
          </Button>
        </>
      ) : login ? (
        <>
          <Text variant="bodyLarge">
            {translate(
              "登录后可以同步网站订阅、发表评论。也可以先跳过，在「我的」中登录。",
            )}
          </Text>
          <View
            style={{
              gap: 12,
              backgroundColor: colors.surface,
              borderRadius: 20,
              padding: 18,
            }}
          >
            <Text variant="bodyMedium">https://{site}.manhuagui.com</Text>
            <Account
              key={site}
              site={site}
              actionLabel={translate("立即登录")}
              afterLogin={() => void move("notifications")}
            />
            <Button
              mode="outlined"
              disabled={busy}
              onPress={() => move("notifications")}
            >
              {translate("跳过登录")}
            </Button>
          </View>
          <Button disabled={busy} onPress={() => move("site")}>
            {translate("重新选择站点")}
          </Button>
        </>
      ) : (
        <>
          <Text variant="bodyLarge">
            {translate(
              "站点决定漫画来源和登录账号，不影响界面语言。以后可以在设置中更改。",
            )}
          </Text>
          <View style={{ backgroundColor: colors.surface, borderRadius: 20 }}>
            <RadioButton.Group
              value={site}
              onValueChange={(value) => setSite(value as Site)}
            >
              {(["www", "tw"] as const).map((value) => (
                <RadioButton.Item
                  key={value}
                  value={value}
                  disabled={busy}
                  label={"https://" + value + ".manhuagui.com"}
                  labelStyle={{ fontSize: 14 }}
                />
              ))}
            </RadioButton.Group>
          </View>
          <Button
            mode="contained"
            contentStyle={{ minHeight: 50 }}
            disabled={busy}
            onPress={() => move("login")}
          >
            {translate("下一步")}
          </Button>
        </>
      )}
    </ScrollView>
  );
}
