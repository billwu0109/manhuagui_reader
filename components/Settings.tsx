import { useTranslation } from "../utils/language";
import { LanguageContext, languages, type Language } from "../utils/language";
import NotificationSettings from "./AlertSettings";
import { configureAlerts } from "../utils/alerts";
import StorageSettings from "./StorageSettings";
import { useAppearance } from "./Appearance";
import { useTheme } from "react-native-paper";
import React, { useState, useEffect } from "react";
import { View, ScrollView, Alert, BackHandler } from "react-native";
import { Text, RadioButton, IconButton, List } from "react-native-paper";
import AsyncStorage from "@react-native-async-storage/async-storage";
import BackPreview from "./BackPreview";

export type Site = "www" | "tw";
export const siteKey = "preferences.site";

export default function Settings({
  site,
  close,
  select,
}: {
  site: Site;
  close: () => void;
  select: (site: Site) => void;
}) {
  const translate = useTranslation();

  const { colors } = useTheme();
  const locale = React.useContext(LanguageContext);
  const appearance = useAppearance();
  const [expanded, setExpanded] = useState(false);

  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!saving) close();
      return true;
    });
    return () => listener.remove();
  }, [saving, close]);
  async function switchSite(choice: Site) {
    if (choice === site || saving) return;
    setSaving(true);
    try {
      await AsyncStorage.setItem(siteKey, choice);
      await configureAlerts(choice);
      select(choice);
    } catch {
      await AsyncStorage.setItem(siteKey, site).catch(() => {});
      Alert.alert(translate("无法保存站点"), translate("请稍后重试"));
    } finally {
      setSaving(false);
    }
  }
  return (
    <View
      collapsable={false}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      {!saving && <BackPreview close={close} />}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingVertical: 6,
        }}
      >
        <IconButton
          icon="arrow-left"
          size={30}
          accessibilityLabel={translate("返回我的")}
          disabled={saving}
          onPress={close}
        />
        <Text variant="headlineSmall" style={{ flex: 1, fontWeight: "700" }}>
          {translate("设置")}
        </Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
        <Text variant="titleMedium" style={{ color: colors.primary }}>
          {translate("外观")}
        </Text>
        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 18,
            paddingVertical: 6,
          }}
        >
          <RadioButton.Group
            value={appearance.mode}
            onValueChange={(value) =>
              appearance.change(
                value === "light" || value === "dark" ? value : "system",
              )
            }
          >
            <RadioButton.Item label={translate("跟随设备")} value="system" />
            <RadioButton.Item label={translate("浅色")} value="light" />
            <RadioButton.Item label={translate("深色")} value="dark" />
          </RadioButton.Group>
        </View>
        <Text variant="titleMedium" style={{ color: colors.primary }}>
          {translate("界面语言")}
        </Text>
        <View style={{ backgroundColor: colors.surface, borderRadius: 18 }}>
          <RadioButton.Group
            value={locale.language}
            onValueChange={(next) =>
              locale
                .change(next as Language)
                .catch(() => Alert.alert(translate("无法保存语言设置")))
            }
          >
            {Object.entries(languages).map(([code, value]) => (
              <RadioButton.Item key={code} value={code} label={value.name} />
            ))}
          </RadioButton.Group>
        </View>
        <List.Accordion
          title={translate("站点选择")}
          expanded={expanded}
          onPress={() => setExpanded(!expanded)}
          style={{ backgroundColor: colors.surface, borderRadius: 18 }}
        >
          <View
            style={{
              backgroundColor: colors.surface,
              borderRadius: 18,
              paddingVertical: 6,
            }}
          >
            <RadioButton.Group
              value={site}
              onValueChange={(value) => switchSite(value as Site)}
            >
              {(["www", "tw"] as const).map((value) => (
                <RadioButton.Item
                  key={value}
                  disabled={saving}
                  labelStyle={{ fontSize: 14 }}
                  style={{ paddingHorizontal: 8 }}
                  label={"https://" + value + ".manhuagui.com"}
                  value={value}
                />
              ))}
            </RadioButton.Group>
          </View>
          <Text style={{ color: colors.onSurfaceVariant }}>
            {translate("各站点分别登录，订阅随站点切换。最近阅读保存在本机。")}
          </Text>
        </List.Accordion>
        <NotificationSettings key={site} site={site} />
        <StorageSettings />
      </ScrollView>
    </View>
  );
}
