import React, { useMemo, useState } from "react";
import {
  Alert,
  ScrollView,
  View,
  Pressable,
  useWindowDimensions,
} from "react-native";
import { Text, TouchableRipple } from "react-native-paper";
import { organizeSections, type Section } from "../utils/chapters";

export default function ChapterGrid({
  sections,
  open,
}: {
  sections: Section[];
  open: (path: string) => void;
}) {
  const groups = useMemo(() => organizeSections(sections), [sections]);
  const [section, setSection] = useState(() =>
    Math.max(
      0,
      groups.findIndex((group) => /[单單][话話]/u.test(group.label)),
    ),
  );
  const [range, setRange] = useState(0);
  const { width, fontScale } = useWindowDimensions();
  const [available, setAvailable] = useState(width - 36);
  const columns = Math.min(
    10,
    Math.max(2, Math.floor((available + 8) / (94 * Math.max(1, fontScale)))),
  );
  const current = groups[section];
  const page = current.tabs[range];
  return (
    <View
      style={{ gap: 12, paddingBottom: 20 }}
      onLayout={(event) => setAvailable(event.nativeEvent.layout.width)}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Text variant="titleMedium" style={{ fontWeight: "700" }}>
          章节 · {current.count}
        </Text>
        <Text variant="bodySmall" style={{ color: "#51655F" }}>
          点击阅读 · 长按查看标题
        </Text>
      </View>
      {groups.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {groups.map((group, index) => (
            <Pressable
              key={index}
              accessibilityRole="tab"
              accessibilityState={{ selected: section === index }}
              onPress={() => {
                setSection(index);
                setRange(0);
              }}
              style={{
                paddingHorizontal: 15,
                minHeight: 42,
                justifyContent: "center",
                borderRadius: 22,
                backgroundColor: section === index ? "#006957" : "#E6EFEB",
              }}
            >
              <Text
                variant="labelLarge"
                style={{ color: section === index ? "white" : "#26493F" }}
              >
                {group.label} · {group.count}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
      {current.tabs.length > 1 && (
        <ScrollView
          key={section}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 4 }}
        >
          {current.tabs.map((tab, index) => (
            <Pressable
              key={index}
              accessibilityRole="tab"
              accessibilityState={{ selected: range === index }}
              onPress={() => setRange(index)}
              style={{
                paddingHorizontal: 12,
                minHeight: 44,
                justifyContent: "center",
                borderBottomWidth: 3,
                borderBottomColor: range === index ? "#006957" : "transparent",
              }}
            >
              <Text
                variant="labelLarge"
                style={{
                  fontWeight: range === index ? "700" : "400",
                  color: range === index ? "#006957" : "#51655F",
                }}
              >
                {tab.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {page.chapters.map((chapter) => (
          <TouchableRipple
            key={chapter.path}
            accessibilityRole="button"
            accessibilityLabel={chapter.title}
            onPress={() => open(chapter.path)}
            onLongPress={() => Alert.alert(chapter.title)}
            style={{
              width: Math.floor((available + 8) / columns) - 8,
              backgroundColor: "#DFEFE8",
              minHeight: 48,
              borderRadius: 12,
              overflow: "hidden",
              alignItems: "center",
              justifyContent: "center",
              padding: 5,
            }}
          >
            <Text
              variant="labelLarge"
              numberOfLines={2}
              style={{ textAlign: "center", color: "#103D32" }}
            >
              {chapter.title}
            </Text>
          </TouchableRipple>
        ))}
      </View>
    </View>
  );
}
