import { confirmDownload } from "../utils/downloadConfirmation";
import { useTranslation } from "../utils/language";
import { useTheme } from "react-native-paper";
import ChapterGrid from "./ChapterGrid";
import React, { useState } from "react";
import { ScrollView, Pressable, Modal, View, ToastAndroid } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Icon, IconButton, Text } from "react-native-paper";
import type { Comic } from "../utils/catalog";
import { organizeSections, type Section } from "../utils/chapters";
import { downloadKey, type DownloadTask } from "../utils/downloads";
import { enqueue, useDownloads } from "../utils/downloadQueue";
import type { Site } from "./Settings";
export default function DownloadPicker({
  site,
  book,
  sections,
  warning,
  close,
  manage,
}: {
  site: Site;
  book: Comic;
  sections: Section[];
  warning?: DownloadTask["warning"];
  close: () => void;
  manage: () => void;
}) {
  const translate = useTranslation();

  const { colors } = useTheme();
  const tasks = useDownloads();
  const known = new Map(tasks.map((item) => [item.key, item.state]));
  const [selected, setSelected] = useState(new Set<string>());
  const rows = React.useMemo(
    () =>
      organizeSections(sections)
        .flatMap((group) =>
          group.tabs.flatMap((tab) =>
            tab.chapters.map((chapter) => ({
              chapter,
              group: group.label,
              key: downloadKey(site, chapter.path),
            })),
          ),
        )
        .map((row, order) => ({ ...row, order })),
    [sections, site],
  );
  const available = [
    ...new Map(
      rows.filter((row) => !known.has(row.key)).map((row) => [row.key, row]),
    ).values(),
  ];
  const picked = available.filter((row) => selected.has(row.key));
  return (
    <Modal visible animationType="slide" onRequestClose={close}>
      <SafeAreaView
        style={{
          flex: 1,
          paddingHorizontal: 14,
          backgroundColor: colors.background,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <IconButton
            icon="arrow-left"
            size={30}
            accessibilityLabel={translate("返回")}
            onPress={close}
          />
          <Text variant="titleLarge" style={{ flex: 1 }}>
            {translate("选择章节")}
          </Text>
          <Button onPress={manage}>{translate("下载管理")}</Button>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled">
          <Text variant="titleMedium">{book.title}</Text>
          <Text style={{ marginVertical: 8 }}>
            {translate(
              "请仅保存获授权的内容，仅供参考学习，下载后请24小时内删除。",
            )}
          </Text>
          <View style={{ flexDirection: "row" }}>
            <Button
              onPress={() =>
                setSelected(new Set(available.map((row) => row.key)))
              }
            >
              {translate("全选所有分组")}
            </Button>
            <Button onPress={() => setSelected(new Set())}>
              {translate("取消全选")}
            </Button>
          </View>
          <ChapterGrid
            sections={sections}
            active={false}
            renderSelection={(path, title, width) => {
              const key = downloadKey(site, path);
              const state = known.get(key);
              const checked = selected.has(key);
              const label =
                state === "complete"
                  ? translate("已下载")
                  : state
                    ? translate("任务中")
                    : checked
                      ? translate("已选择")
                      : translate("未选择");
              return (
                <Pressable
                  key={path}
                  accessibilityRole="checkbox"
                  accessibilityLabel={title + " " + label}
                  accessibilityState={{
                    checked: checked || !!state,
                    disabled: !!state,
                  }}
                  disabled={!!state}
                  onPress={() => {
                    const next = new Set(selected);
                    if (!next.delete(key)) next.add(key);
                    setSelected(next);
                  }}
                  style={{
                    width,
                    minHeight: 64,
                    padding: 6,
                    borderRadius: 12,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: state
                      ? colors.surfaceVariant
                      : checked
                        ? colors.primaryContainer
                        : colors.tertiaryContainer,
                    borderWidth: 1,
                    borderColor: checked ? colors.primary : "transparent",
                  }}
                >
                  <Text
                    variant="labelLarge"
                    numberOfLines={2}
                    style={{
                      paddingBottom: 12,
                      color: state ? colors.onSurfaceVariant : colors.onSurface,
                    }}
                  >
                    {title}
                  </Text>
                  <View style={{ position: "absolute", right: 5, bottom: 4 }}>
                    <Icon
                      size={17}
                      color={
                        state || checked
                          ? colors.primary
                          : colors.onSurfaceVariant
                      }
                      source={
                        state === "complete"
                          ? "download-circle"
                          : state
                            ? "clock-outline"
                            : checked
                              ? "check-circle"
                              : "circle-outline"
                      }
                    />
                  </View>
                </Pressable>
              );
            }}
          />
        </ScrollView>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            paddingTop: 6,
          }}
        >
          <Icon source="check-circle" size={16} color={colors.primary} />
          <Text variant="labelSmall">{translate("已选择")}</Text>
          <Icon source="clock-outline" size={16} color={colors.primary} />
          <Text variant="labelSmall">{translate("任务中")}</Text>
          <Icon source="download-circle" size={16} color={colors.primary} />
          <Text variant="labelSmall">{translate("已下载")}</Text>
        </View>
        <Button
          style={{ marginVertical: 12 }}
          mode="contained"
          disabled={!picked.length}
          onPress={() =>
            confirmDownload(translate, picked.length, () => {
              enqueue(
                picked.map((item) => ({
                  ...item,
                  book,
                  site,
                  warning,
                  count: 0,
                  total: 0,
                  bytes: 0,
                  state: "queued",
                })),
              );
              ToastAndroid.show(
                translate("已加入队列 · 我的 → 下载管理"),
                ToastAndroid.SHORT,
              );
              close();
            })
          }
        >
          {translate("下载所选章节（")}
          {picked.length}）
        </Button>
      </SafeAreaView>
    </Modal>
  );
}
