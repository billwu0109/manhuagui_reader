import React from "react";
import { ScrollView, View } from "react-native";
import { Text, Chip, Button, Switch } from "react-native-paper";
import Slider from "@react-native-community/slider";
import type { Preferences, Bookmarks, Progress } from "../../utils/reading";

export default function PreferencesPanel({
  preferences,
  update,
  close,
  bookmarks,
  visit,
  remove,
}: {
  preferences: Preferences;
  update: (changes: Partial<Preferences>) => void;
  close: () => void;
  bookmarks: Bookmarks;
  visit: (entry: Progress) => void;
  remove: (entry: Progress) => void;
}) {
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
      <Text variant="bodyLarge">{label}</Text>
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
        backgroundColor: "#F6FAF7",
        borderTopLeftRadius: 26,
        borderTopRightRadius: 26,
        padding: 20,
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
        <Text variant="titleLarge">阅读设置 · 仅本作品</Text>
        <Button onPress={close}>完成</Button>
      </View>
      <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 28 }}>
        {choices("mode", [
          ["向右读", "ltr"],
          ["向左读", "rtl"],
          ["上下滚动", "scroll"],
        ])}
        {preferences.mode !== "scroll" && toggle("spread", "双页并排")}
        {!preferences.spread &&
          preferences.mode !== "scroll" &&
          choices("fit", [
            ["完整显示", "contain"],
            ["适应宽度", "width"],
            ["适应高度", "height"],
          ])}
        {toggle("crop", "自动裁剪白边")}
        {toggle("next", "读完自动进入下一章")}
        {toggle("volume", "音量键翻页")}
        {toggle("display", "显示页码、时间和电量")}
        <Text variant="titleMedium">自动翻页</Text>
        {choices("automatic", [
          ["关闭", 0],
          ["5 秒", 5],
          ["10 秒", 10],
          ["20 秒", 20],
        ])}
        <Text variant="titleMedium">点击翻页区域 · 每侧</Text>
        {choices("edge", [
          ["20%", 0.2],
          ["30%", 0.3],
          ["40%", 0.4],
        ])}
        <Text variant="titleMedium">阅读背景</Text>
        {choices("background", [
          ["墨黑", "#101311"],
          ["米白", "#FAF3DF"],
          ["灰绿", "#9BB6A7"],
        ])}
        {toggle("warm", "护眼暖色")}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Text>
            亮度 ·{" "}
            {preferences.brightness < 0
              ? "跟随系统"
              : Math.round(preferences.brightness * 100) + "%"}
          </Text>
          <Button onPress={() => update({ brightness: -1 })}>恢复系统</Button>
        </View>
        <Slider
          accessibilityLabel="阅读亮度"
          minimumValue={0.06}
          maximumValue={1}
          value={preferences.brightness < 0 ? 0.5 : preferences.brightness}
          onSlidingComplete={(brightness) => update({ brightness })}
          minimumTrackTintColor="#006957"
          thumbTintColor="#006957"
        />
        <Text variant="titleMedium">
          本书书签 · {Object.keys(bookmarks).length}
        </Text>
        {Object.values(bookmarks)
          .sort((a, b) => b.time - a.time)
          .map((entry) => (
            <View
              key={entry.path + entry.page}
              style={{ flexDirection: "row" }}
            >
              <Button style={{ flex: 1 }} onPress={() => visit(entry)}>
                {entry.title} · 第 {entry.page + 1} 页
              </Button>
              <Button onPress={() => remove(entry)}>移除</Button>
            </View>
          ))}
      </ScrollView>
    </View>
  );
}
