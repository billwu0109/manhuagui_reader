import { useTheme } from "react-native-paper";
import React, { useMemo, useState, useEffect } from "react";
import {
  Alert,
  Keyboard,
  ScrollView,
  View,
  Pressable,
  useWindowDimensions,
} from "react-native";
import {
  Text,
  TouchableRipple,
  Button,
  IconButton,
  Searchbar,
} from "react-native-paper";
import { chapterProgress } from "../utils/reading";
import {
  displayedTabs,
  searchChapters,
  organizeSections,
  type Section,
} from "../utils/chapters";

export default function ChapterGrid({
  sections,
  downloaded,
  renderSelection,
  active,
  open,
}: {
  sections: Section[];
  downloaded?: Set<string>;
  renderSelection?: (
    path: string,
    title: string,
    width?: number,
  ) => React.ReactNode;
  active: boolean;
  open?: (path: string) => void;
}) {
  const { colors } = useTheme();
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
  const [descending, setDescending] = useState(false);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(30);
  const matches = useMemo(
    () =>
      query.trim()
        ? searchChapters(
            groups.map((group) => ({
              label: group.label,
              chapters: displayedTabs(group.tabs, descending).flatMap(
                (tab) => tab.chapters,
              ),
            })),
            query,
          )
        : [],
    [groups, query, descending],
  );
  const tabs = useMemo(
    () => displayedTabs(current.tabs, descending),
    [current, descending],
  );
  const page = tabs[range];
  const [progress, setProgress] = useState(new Map<string, string>());
  useEffect(() => {
    if (!active) return;
    let mounted = true;
    chapterProgress(page.chapters.map((chapter) => chapter.path))
      .then((labels) => {
        if (mounted) setProgress(labels);
      })
      .catch(() => {
        if (mounted) setProgress(new Map());
      });
    return () => {
      mounted = false;
    };
  }, [page, active]);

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
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Button
            compact
            icon={descending ? "sort-descending" : "sort-ascending"}
            onPress={() => {
              setDescending(!descending);
              setRange(0);
            }}
          >
            {descending ? "倒序" : "正序"}
          </Button>
          <IconButton
            icon={searching ? "close" : "magnify"}
            accessibilityLabel={searching ? "退出章节搜索" : "搜索章节"}
            onPress={() => {
              setSearching(!searching);
              setQuery("");
              setLimit(30);
            }}
          />
        </View>
      </View>
      {searching && (
        <Searchbar
          autoFocus
          placeholder="输入话数或章节标题"
          value={query}
          onChangeText={(text) => {
            setQuery(text);
            setLimit(30);
          }}
          onSubmitEditing={() => {
            if (!renderSelection && matches.length === 1)
              open?.(matches[0].path);
          }}
        />
      )}
      {query.trim() ? (
        <View style={{ gap: 6 }}>
          <Text>
            {matches.length
              ? "找到 " + matches.length + " 个章节"
              : "没有匹配的章节"}
          </Text>
          {matches.slice(0, limit).map((item) =>
            renderSelection ? (
              renderSelection(item.path, item.label + " · " + item.title)
            ) : (
              <Button
                key={item.label + item.path}
                mode="contained-tonal"
                onPress={() => {
                  Keyboard.dismiss();
                  open?.(item.path);
                }}
              >
                {item.label} · {item.title}
              </Button>
            ),
          )}
          {matches.length > limit && (
            <Button onPress={() => setLimit(limit + 30)}>更多章节</Button>
          )}
        </View>
      ) : (
        <>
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
                    backgroundColor:
                      section === index
                        ? colors.primary
                        : colors.surfaceVariant,
                  }}
                >
                  <Text
                    variant="labelLarge"
                    style={{
                      color:
                        section === index ? colors.onPrimary : colors.onSurface,
                    }}
                  >
                    {group.label} · {group.count}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
          {current.tabs.length > 1 && (
            <ScrollView
              key={section + String(descending)}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 4 }}
            >
              {tabs.map((tab, index) => (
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
                    borderBottomColor:
                      range === index ? colors.primary : "transparent",
                  }}
                >
                  <Text
                    variant="labelLarge"
                    style={{
                      fontWeight: range === index ? "700" : "400",
                      color:
                        range === index
                          ? colors.primary
                          : colors.onSurfaceVariant,
                    }}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {page.chapters.map((chapter) =>
              renderSelection ? (
                renderSelection(
                  chapter.path,
                  chapter.title,
                  Math.floor((available + 8) / columns) - 8,
                )
              ) : (
                <TouchableRipple
                  key={chapter.path}
                  accessibilityRole="button"
                  accessibilityLabel={[
                    chapter.title,
                    progress.get(chapter.path),
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onPress={() => open?.(chapter.path)}
                  onLongPress={() => Alert.alert(chapter.title)}
                  style={{
                    width: Math.floor((available + 8) / columns) - 8,
                    backgroundColor: progress.has(chapter.path)
                      ? colors.surfaceVariant
                      : colors.tertiaryContainer,
                    minHeight: 48,
                    borderRadius: 12,
                    overflow: "hidden",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 5,
                  }}
                >
                  <View style={{ alignItems: "center" }}>
                    <Text
                      variant="labelLarge"
                      numberOfLines={progress.has(chapter.path) ? 1 : 2}
                      style={{ textAlign: "center", color: colors.onSurface }}
                    >
                      {downloaded?.has(chapter.path) ? "↓ " : ""}
                      {chapter.title}
                    </Text>
                    {progress.has(chapter.path) && (
                      <Text
                        variant="labelSmall"
                        style={{ color: colors.onSurfaceVariant }}
                      >
                        {progress.get(chapter.path)}
                      </Text>
                    )}
                  </View>
                </TouchableRipple>
              ),
            )}
          </View>
        </>
      )}
    </View>
  );
}
