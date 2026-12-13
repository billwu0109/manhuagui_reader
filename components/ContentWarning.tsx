import { useTranslation } from "../utils/language";
import { useTheme } from "react-native-paper";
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
  const translate = useTranslation();

  const { colors } = useTheme();

  return (
    <View
      style={{
        borderRadius: 20,
        padding: 18,
        backgroundColor: colors.errorContainer,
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
          style={{ color: colors.onErrorContainer, fontWeight: "700" }}
        >
          {translate("限制级内容提醒")}
        </Text>
      </View>
      <Text
        accessibilityRole="alert"
        variant="bodyLarge"
        style={{ color: colors.onErrorContainer, lineHeight: 25 }}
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
      <Button textColor={colors.onErrorContainer} onPress={close}>
        {translate("返回")}
      </Button>
    </View>
  );
}
