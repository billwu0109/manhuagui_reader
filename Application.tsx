import { useTranslation } from "./utils/language";
import { LanguageContext, languages, type Language } from "./utils/language";
import { configureAlerts } from "./utils/alerts";
import { siteKey } from "./components/Settings";
import React, { useState, useEffect } from "react";
import { View, ScrollView, StatusBar, useWindowDimensions } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import {
  PaperProvider,
  Text,
  Button,
  Checkbox,
  ActivityIndicator,
} from "react-native-paper";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Navigation from "./components/Navigation";
import FirstRun from "./components/FirstRun";
import type { Site } from "./components/Settings";

import {
  AppearanceContext,
  useApplicationTheme,
} from "./components/Appearance";
const agreementKey = "notice.version.2";
export default function Application() {
  const [language, setLanguage] = useState<Language>();

  async function change(next: Language) {
    const selected =
      (await AsyncStorage.getItem(siteKey)) === "tw" ? "tw" : "www";
    await configureAlerts(selected, { language: next });
    setLanguage(next);
  }
  useEffect(() => {
    (async () => {
      const selected =
        (await AsyncStorage.getItem(siteKey)) === "tw" ? "tw" : "www";
      const current = await configureAlerts(selected);
      const next = Object.hasOwn(languages, current.language)
        ? current.language
        : "zh-CN";
      setLanguage(next);
      await configureAlerts(selected, { language: next });
    })().catch(() => setLanguage((previous) => previous ?? "zh-CN"));
  }, []);
  if (!language) return null;
  return (
    <LanguageContext.Provider value={{ language, change }}>
      <ApplicationContent />
    </LanguageContext.Provider>
  );
}
function ApplicationContent() {
  const translate = useTranslation();

  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 370;
  const { theme, mode, change } = useApplicationTheme();
  const [step, setStep] = useState<
    "notice" | "site" | "login" | "notifications" | "done"
  >();
  const [site, setSite] = useState<Site>("www");
  const setupKey = "onboarding.step";
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    AsyncStorage.multiGet([agreementKey, setupKey, siteKey])
      .then((entries) => {
        const saved = new Map(entries);
        setSite(saved.get(siteKey) === "tw" ? "tw" : "www");
        const pending = saved.get(setupKey);
        setStep(
          !saved.get(agreementKey)
            ? "notice"
            : pending === "site" ||
                pending === "login" ||
                pending === "notifications"
              ? pending
              : "done",
        );
      })
      .catch(() => setStep("notice"));
  }, []);
  async function agree() {
    try {
      await AsyncStorage.multiSet([
        [agreementKey, new Date().toISOString()],
        [setupKey, "site"],
      ]);
      setStep("site");
    } catch {
      setError(true);
    }
  }
  return (
    <SafeAreaProvider>
      <AppearanceContext.Provider value={{ mode, change }}>
        <PaperProvider theme={theme}>
          <SafeAreaView
            style={{ flex: 1, backgroundColor: theme.colors.background }}
          >
            <StatusBar
              barStyle={theme.dark ? "light-content" : "dark-content"}
            />
            {step === undefined ? (
              <ActivityIndicator />
            ) : step === "done" ? (
              <View style={{ flex: 1 }}>
                <Navigation />
              </View>
            ) : step !== "notice" ? (
              <FirstRun
                step={step}
                site={site}
                setSite={setSite}
                advance={async (next) => {
                  if (next === "login") {
                    await configureAlerts(site);
                    await AsyncStorage.multiSet([
                      [siteKey, site],
                      [setupKey, "login"],
                    ]);
                  } else await AsyncStorage.setItem(setupKey, next);
                  setStep(next);
                }}
              />
            ) : (
              <ScrollView
                contentContainerStyle={{
                  padding: compact ? 16 : 28,
                  flexGrow: 1,
                  justifyContent: "center",
                  maxWidth: 580,
                  width: "100%",
                  alignSelf: "center",
                  gap: compact ? 14 : 20,
                }}
              >
                <Text
                  variant="labelLarge"
                  style={{ color: theme.colors.primary, letterSpacing: 3 }}
                >
                  MANHUAGUI / READER
                </Text>
                <Text
                  variant={compact ? "headlineSmall" : "headlineLarge"}
                  style={{ fontWeight: "700" }}
                >
                  {translate("漫画柜阅读器")}
                </Text>
                <Text
                  variant="labelLarge"
                  style={{ color: theme.colors.primary }}
                >
                  1 / 4 · {translate("使用声明")}
                </Text>
                <Text variant="bodyLarge">
                  {translate(
                    "这是非官方客户端。浏览目录时，设备会直接访问漫画柜和封面图片服务。本机将保存你的确认记录和最近浏览的目录。",
                  )}
                </Text>
                <View
                  style={{
                    padding: compact ? 14 : 20,
                    backgroundColor: theme.colors.tertiaryContainer,
                    borderRadius: 22,
                    gap: 8,
                  }}
                >
                  <Text variant="titleMedium">
                    {translate("内容与下载须知")}
                  </Text>
                  <Text variant="bodyLarge">
                    {translate(
                      "作品版权归原作者及发行商所有。漫画柜声明禁止下载，频繁访问可能导致访问受限。请遵守来源站点的规定。阅读进度仅保存在本机，订阅与当前站点同步。同意后启用离线功能，仅可手动保存已获授权且允许下载的内容。下载会消耗流量与本机存储，相关风险由使用者承担。评论会公开发布到当前站点。",
                    )}
                  </Text>
                </View>
                <Checkbox.Item
                  label={translate("我已阅读并同意以上声明")}
                  style={{ paddingHorizontal: 0 }}
                  labelStyle={{ textAlign: "left", flexShrink: 1 }}
                  position="leading"
                  status={checked ? "checked" : "unchecked"}
                  onPress={() => setChecked(!checked)}
                />
                {error && (
                  <Text>{translate("保存失败，请检查设备存储后重试。")}</Text>
                )}
                <Button
                  mode="contained"
                  disabled={!checked}
                  onPress={agree}
                  contentStyle={{ minHeight: 54 }}
                >
                  {translate("同意并继续")}
                </Button>
              </ScrollView>
            )}
          </SafeAreaView>
        </PaperProvider>
      </AppearanceContext.Provider>
    </SafeAreaProvider>
  );
}
