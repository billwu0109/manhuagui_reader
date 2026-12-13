import React, { useState, useEffect } from "react";
import { View, ScrollView, Alert, BackHandler } from "react-native";
import { Text, RadioButton, Button, IconButton } from "react-native-paper";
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
  const [choice, setChoice] = useState(site);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!saving) close();
      return true;
    });
    return () => listener.remove();
  }, [saving, close]);
  async function save() {
    setSaving(true);
    try {
      await AsyncStorage.setItem(siteKey, choice);
      select(choice);
      close();
    } catch {
      setSaving(false);
      Alert.alert("无法保存站点", "请稍后重试");
    }
  }
  return (
    <View collapsable={false} style={{ flex: 1, backgroundColor: "#F6FAF7" }}>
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
          accessibilityLabel="返回我的"
          disabled={saving}
          onPress={close}
        />
        <Text variant="headlineSmall" style={{ flex: 1, fontWeight: "700" }}>
          设置
        </Text>
        <Button
          disabled={saving || choice === site}
          loading={saving}
          onPress={save}
        >
          保存
        </Button>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
        <Text variant="titleMedium" style={{ color: "#006957" }}>
          站点选择
        </Text>
        <View
          style={{
            backgroundColor: "white",
            borderRadius: 18,
            paddingVertical: 6,
          }}
        >
          <RadioButton.Group
            value={choice}
            onValueChange={(value) => setChoice(value as Site)}
          >
            {(["www", "tw"] as const).map((value) => (
              <RadioButton.Item
                key={value}
                disabled={saving}
                label={"https://" + value + ".manhuagui.com"}
                value={value}
              />
            ))}
          </RadioButton.Group>
        </View>
        <Text style={{ color: "#51655F" }}>
          各站点分别登录，订阅随站点切换。最近阅读保存在本机。
        </Text>
      </ScrollView>
    </View>
  );
}
