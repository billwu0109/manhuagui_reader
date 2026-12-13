import React from "react";
import { View } from "react-native";
import { Button, Text } from "react-native-paper";

export default function ContentWarning({
  message,
  action,
  confirm,
  close,
}: {
  message: string;
  action: string;
  confirm: () => void;
  close: () => void;
}) {
  const traditional = message.includes("漫畫");
  return (
    <View
      style={{
        borderRadius: 20,
        padding: 18,
        backgroundColor: "#FFF1E7",
        gap: 14,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Text
          style={{
            fontWeight: "800",
            borderRadius: 9,
            color: "white",
            paddingHorizontal: 9,
            paddingVertical: 4,
            backgroundColor: "#9D351C",
          }}
        >
          18+
        </Text>
        <Text
          variant="titleMedium"
          style={{ color: "#762715", fontWeight: "700" }}
        >
          {traditional ? "限制級內容提醒" : "限制级内容提醒"}
        </Text>
      </View>
      <Text
        accessibilityRole="alert"
        variant="bodyLarge"
        style={{ color: "#4F2A1D", lineHeight: 25 }}
      >
        {message}
      </Text>
      <Button
        mode="contained"
        buttonColor="#94341D"
        textColor="white"
        onPress={confirm}
        contentStyle={{ minHeight: 48 }}
      >
        {action}
      </Button>
      <Button textColor="#71301D" onPress={close}>
        {traditional ? "返回發現" : "返回发现"}
      </Button>
    </View>
  );
}
