import React, { useState } from "react";
import { Modal, View, Alert } from "react-native";
import { Text, RadioButton, Button } from "react-native-paper";
import AsyncStorage from "@react-native-async-storage/async-storage";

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
  async function save() {
    if (choice === site) return close();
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
    <Modal
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!saving) close();
      }}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "#0D211D66",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <View
          style={{
            width: "100%",
            maxWidth: 420,
            backgroundColor: "#F6FAF7",
            padding: 22,
            borderRadius: 28,
            gap: 10,
          }}
        >
          <Text variant="headlineSmall">设置</Text>
          <Text variant="titleSmall" style={{ color: "#006957" }}>
            漫画柜站点
          </Text>
          <RadioButton.Group
            value={choice}
            onValueChange={(value) => setChoice(value as Site)}
          >
            <RadioButton.Item
              disabled={saving}
              label="简体站 · www"
              value="www"
            />
            <RadioButton.Item
              disabled={saving}
              label="繁體站 · tw"
              value="tw"
            />
          </RadioButton.Group>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "flex-end",
              gap: 10,
            }}
          >
            <Button disabled={saving} onPress={close}>
              取消
            </Button>
            <Button
              mode="contained"
              loading={saving}
              disabled={saving}
              onPress={save}
            >
              保存
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
}
