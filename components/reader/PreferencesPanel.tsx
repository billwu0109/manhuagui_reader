import { useTranslation } from "../../utils/language";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "react-native-paper";
import React from "react";
import { ScrollView, View } from "react-native";
import { Text, Chip, Button, Switch } from "react-native-paper";
import Slider from "@react-native-community/slider";
import type { Preferences } from "../../utils/reading";

export default function PreferencesPanel({
  preferences,
  update,
  close,
}: {
  preferences: Preferences;
  update: (changes: Partial<Preferences>) => void;
  close: () => void;
}) {
  const translate = useTranslation();

  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const choices = (
    key: keyof Preferences,
    values: [string, string | number][],
  ) => (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {values.map(([label, value]) => (
        <Chip
          key={label}
          selected={preferences[key] === value}
          onPress={() => update({ [key]: value })}
        >
          {label}
        </Chip>
      ))}
    </View>
  );
  const toggle = (key: keyof Preferences, label: string) => (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <Text variant="bodyLarge" style={{ flex: 1 }}>
        {label}
      </Text>
      <Switch
        value={Boolean(preferences[key])}
        onValueChange={(value) => update({ [key]: value })}
      />
    </View>
  );
  return (
    <View
      style={{
        position: "absolute",
        bottom: 0,
        width: "100%",
        maxWidth: 600,
        maxHeight: "88%",
        alignSelf: "center",
        backgroundColor: colors.background,
        borderTopLeftRadius: 26,
        borderTopRightRadius: 26,
        padding: 20,
        paddingBottom: Math.max(20, insets.bottom + 8),
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 10,
        }}
      >
        <Text variant="titleLarge" style={{ flex: 1 }}>
          {translate("全局阅读设置")}
        </Text>
        <Button onPress={close}>{translate("完成")}</Button>
      </View>
      <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 28 }}>
        {choices("mode", [
          [translate("向右读"), "ltr"],
          [translate("向左读"), "rtl"],
          [translate("上下滚动"), "scroll"],
        ])}
        {preferences.mode !== "scroll" &&
          toggle("spread", translate("双页并排"))}
        {!preferences.spread &&
          preferences.mode !== "scroll" &&
          choices("fit", [
            [translate("完整显示"), "contain"],
            [translate("适应宽度"), "width"],
            [translate("适应高度"), "height"],
          ])}
        {toggle("crop", translate("自动裁剪白边"))}
        {toggle("next", translate("读完自动进入下一章"))}
        {toggle("volume", translate("音量键翻页"))}
        {toggle("display", translate("显示页码、时间和电量"))}
        <Text variant="titleMedium">{translate("预加载页数")}</Text>
        {choices("preload", [
          [translate("关闭"), 0],
          [translate("1 页"), 1],
          [translate("2 页"), 2],
        ])}
        <Text variant="bodySmall">
          {translate("按流量计费时只预加载后面的页面。")}
        </Text>
        <Text variant="titleMedium">{translate("自动翻页")}</Text>
        {choices("automatic", [
          [translate("关闭"), 0],
          [translate("5 秒"), 5],
          [translate("10 秒"), 10],
          [translate("20 秒"), 20],
        ])}
        <Text variant="titleMedium">{translate("点击翻页区域 · 每侧")}</Text>
        {choices("edge", [
          ["20%", 0.2],
          ["30%", 0.3],
          ["40%", 0.4],
        ])}
        <Text variant="titleMedium">{translate("阅读背景")}</Text>
        {choices("background", [
          [translate("墨黑"), "#101311"],
          [translate("米白"), "#FAF3DF"],
          [translate("灰绿"), "#9BB6A7"],
        ])}
        {toggle("warm", translate("护眼暖色"))}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Text>
            {translate("亮度 ·")}{" "}
            {preferences.brightness < 0
              ? translate("跟随系统")
              : Math.round(preferences.brightness * 100) + "%"}
          </Text>
          <Button onPress={() => update({ brightness: -1 })}>
            {translate("恢复系统")}
          </Button>
        </View>
        <Slider
          accessibilityLabel={translate("阅读亮度")}
          minimumValue={0.06}
          maximumValue={1}
          value={preferences.brightness < 0 ? 0.5 : preferences.brightness}
          onSlidingComplete={(brightness) => update({ brightness })}
          minimumTrackTintColor={colors.primary}
          thumbTintColor={colors.primary}
        />
      </ScrollView>
    </View>
  );
}
