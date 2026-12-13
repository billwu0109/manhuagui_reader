import { confirmDownload } from "../utils/downloadConfirmation";
import { useTranslation } from "../utils/language";
import { useUpdateDates } from "../utils/updateDates";
import { recentBooks } from "../utils/reading";
import { sorted } from "../utils/bookSort";
import { useBookSort } from "./BookSort";
import { useTheme } from "react-native-paper";
import ShelfBook from "./ShelfBook";
import React, { useEffect, useState } from "react";
import {
  Alert,
  View,
  FlatList,
  SectionList,
  BackHandler,
  useWindowDimensions,
} from "react-native";
import { Text, Button, ProgressBar, IconButton } from "react-native-paper";
import { control, useDownloads } from "../utils/downloadQueue";
import type { DownloadTask } from "../utils/downloads";
import BackPreview from "./BackPreview";
import ScreenTransition from "./ScreenTransition";
import Reader from "./reader/Reader";

export default function Downloads({
  close,
  online,
  active,
}: {
  close: () => void;
  online: (task: DownloadTask) => void;
  active: boolean;
}) {
  const translate = useTranslation();

  function resume(items: DownloadTask[]) {
    const keys = items.map((item) => item.key);
    confirmDownload(translate, keys.length, () => control(keys, "queued"));
  }
  const labels = {
    running: translate("下载中"),
    queued: translate("排队中"),
    complete: translate("已下载"),
    failed: translate("失败"),
    paused: translate("已暂停"),
    deleting: translate("删除中"),
  };
  function remove(items: DownloadTask[]) {
    Alert.alert(
      items.length === 1
        ? translate("移除 ") + items[0].chapter.title + "？"
        : translate("移除整部漫画的 ") + items.length + translate(" 个任务？"),
      translate("本机离线文件会被删除，阅读记录和网站订阅会保留。"),
      [
        { text: translate("保留") },
        {
          text: translate("移除"),
          style: "destructive",
          onPress: () =>
            control(
              items.map((item) => item.key),
              "deleting",
            ),
        },
      ],
    );
  }
  const { colors } = useTheme();
  const tasks = useDownloads();
  const [opened, setOpened] = useState<string>();
  const [grid, setGrid] = useState(true);
  const screenWidth = useWindowDimensions().width;
  const columns = grid
    ? Math.max(2, Math.min(8, Math.floor((screenWidth - 28) / 115)))
    : 1;

  const [selected, select] = useState<DownloadTask>();
  const groups = new Map<string, DownloadTask[]>();
  for (const task of tasks) {
    const key = task.site + task.book.path;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(task);
  }
  const bookSort = useBookSort("downloads");
  const chapterSort = useBookSort("chapters");
  const [times, setTimes] = useState(new Map<string, number>());
  useEffect(() => {
    if (active && !selected && bookSort.order === "read")
      recentBooks()
        .then((records) =>
          setTimes(new Map(records.map((item) => [item.book.path, item.time]))),
        )
        .catch(() => {});
  }, [active, selected, bookSort.order]);
  const dates = useUpdateDates(
    [...groups.values()].map((items) => items[0].book.path),
    active && bookSort.order === "updated",
  );
  const positions = new Map(
    tasks.map((task, index) => [task.key, task.addedAt ?? index + 1]),
  );
  const books = sorted([...groups.entries()], bookSort.order, ([, items]) => {
    const last = items[items.length - 1];
    return {
      title: last.book.title,
      added: positions.get(last.key),
      read: times.get(last.book.path),
      updated: dates.get(last.book.path) || last.book.updated,
      size: items.reduce((sum, t) => sum + t.bytes, 0),
    };
  });
  const current = opened ? groups.get(opened) : undefined;
  const chapters = new Map<string, DownloadTask[]>();
  for (const task of sorted(current ?? [], chapterSort.order, (task) => ({
    order: task.order,
    size: task.bytes,
    added: positions.get(task.key),
  }))) {
    if (!chapters.has(task.group)) chapters.set(task.group, []);
    chapters.get(task.group)!.push(task);
  }
  const sections = [...chapters].map(([key, data]) => ({ key, data }));
  const back = () => (current ? setOpened(undefined) : close());
  useEffect(() => {
    if (opened && !current) setOpened(undefined);
  }, [opened, current]);
  useEffect(() => {
    if (selected || !active) return;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        back();
        return true;
      },
    );
    return () => subscription.remove();
  }, [selected, close, active, opened]);
  function read(item: DownloadTask) {
    if (item.warning)
      Alert.alert(translate("18+ · 内容提醒"), item.warning.message, [
        { text: translate("返回") },
        { text: item.warning.action, onPress: () => select(item) },
      ]);
    else select(item);
  }
  const sequence = selected
    ? (groups
        .get(selected.site + selected.book.path)
        ?.filter(
          (item) => item.state === "complete" && item.group === selected.group,
        )
        .sort((a, b) => a.order - b.order)
        .map((item) => item.chapter) ?? [])
    : [];
  return (
    <View
      collapsable={false}
      style={{
        flex: 1,
        backgroundColor: colors.background,
        paddingHorizontal: 14,
      }}
    >
      <ScreenTransition forward />
      {active && !selected && (
        <BackPreview key={opened ?? "books"} close={back} />
      )}
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <IconButton
          icon="arrow-left"
          size={30}
          accessibilityLabel={translate("返回")}
          onPress={back}
        />
        <Text variant="titleLarge" numberOfLines={1} style={{ flex: 1 }}>
          {current?.[0].book.title ?? translate("下载管理")}
        </Text>
        {current ? (
          <Button compact icon="web" onPress={() => online(current[0])}>
            {translate("在线详情")}
          </Button>
        ) : (
          <IconButton
            icon={grid ? "format-list-bulleted" : "view-grid-outline"}
            accessibilityLabel={translate("切换布局")}
            onPress={() => setGrid(!grid)}
          />
        )}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text
          style={{ flex: 1, color: colors.onSurfaceVariant, marginVertical: 6 }}
        >
          {current
            ? translate("点已下载的章节离线阅读")
            : tasks.some((item) => item.waiting)
              ? translate("等待 Wi-Fi 连接")
              : translate("支持后台下载，重启后可继续任务。")}
        </Text>
        {current ? chapterSort.menu : bookSort.menu}
      </View>
      {(current ?? tasks).some((task) =>
        ["running", "queued", "paused"].includes(task.state),
      ) && (
        <View style={{ flexDirection: "row" }}>
          <Button
            onPress={() =>
              control(
                (current ?? tasks)
                  .filter((t) => t.state === "running" || t.state === "queued")
                  .map((t) => t.key),
                "paused",
              )
            }
          >
            {translate("全部暂停")}
          </Button>
          <Button
            disabled={
              !(current ?? tasks).some((item) => item.state === "paused")
            }
            onPress={() =>
              resume(
                (current ?? tasks).filter((item) => item.state === "paused"),
              )
            }
          >
            {translate("全部继续")}
          </Button>
        </View>
      )}
      {current && (
        <Button textColor={colors.error} onPress={() => remove(current)}>
          {translate("删除整部 ·")}{" "}
          {(current.reduce((sum, t) => sum + t.bytes, 0) / 1048576).toFixed(1)}{" "}
          MB
        </Button>
      )}
      {!current ? (
        <FlatList
          key={columns + bookSort.order}
          data={books}
          numColumns={columns}
          keyExtractor={(item) => item[0]}
          ListEmptyComponent={
            <Text style={{ padding: 24 }}>
              {translate("暂无任务，在漫画详情页点「下载」选择章节。")}
            </Text>
          }
          renderItem={({ item: [key, data] }) => {
            const first = data[0];
            const completed = data.filter(
              (item) => item.state === "complete",
            ).length;
            return (
              <ShelfBook
                book={first.book}
                columns={columns}
                origin={"https://" + first.site + ".manhuagui.com"}
                select={() => setOpened(key)}
                subtitle={
                  completed +
                  "/" +
                  data.length +
                  translate(" 已下载") +
                  (data.some((t) => t.state === "failed")
                    ? translate(" · 失败")
                    : "")
                }
              />
            );
          }}
        />
      ) : (
        <SectionList
          key={chapterSort.order}
          sections={sections}
          keyExtractor={(item) => item.key}
          renderSectionHeader={({ section }) => (
            <Text
              variant="titleMedium"
              style={{
                backgroundColor: colors.tertiaryContainer,
                color: colors.primary,
                padding: 10,
                borderRadius: 12,
              }}
            >
              {section.key} · {section.data.length}
            </Text>
          )}
          renderItem={({ item }) => (
            <View style={{ paddingVertical: 10, gap: 4 }}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <View style={{ flex: 1 }}>
                  <Text variant="titleSmall">
                    {item.group} · {item.chapter.title}
                  </Text>
                  <Text variant="bodySmall">
                    {item.waiting
                      ? translate("等待 Wi-Fi")
                      : labels[item.state]}{" "}
                    · {item.count}/{item.total || "?"} {translate("页")}
                  </Text>
                </View>
                {item.state === "complete" ? (
                  <Button onPress={() => read(item)}>
                    {translate("离线阅读")}
                  </Button>
                ) : (
                  item.state !== "deleting" && (
                    <Button
                      onPress={() =>
                        item.state === "running" || item.state === "queued"
                          ? control([item.key], "paused")
                          : resume([item])
                      }
                    >
                      {item.state === "failed"
                        ? translate("重试")
                        : item.state === "paused"
                          ? translate("继续")
                          : translate("暂停")}
                    </Button>
                  )
                )}
                <IconButton
                  icon={item.state === "complete" ? "delete-outline" : "close"}
                  accessibilityLabel={
                    item.state === "complete"
                      ? translate("删除章节")
                      : translate("取消任务")
                  }
                  disabled={item.state === "deleting"}
                  onPress={() => remove([item])}
                />
              </View>
              {!!item.error && (
                <Text style={{ color: colors.error }}>
                  {translate(item.error)} {translate("· 队列已暂停")}
                </Text>
              )}
              <ProgressBar
                progress={item.total ? item.count / item.total : 0}
              />
            </View>
          )}
        />
      )}
      {selected && (
        <Reader
          key={selected.key}
          offline={selected}
          chapter={selected.chapter}
          book={selected.book}
          origin={"https://" + selected.site + ".manhuagui.com"}
          sequence={sequence}
          close={() => select(undefined)}
          navigate={(chapter, start) => {
            const next = tasks.find(
              (t) =>
                t.site === selected.site &&
                t.chapter.path === chapter.path &&
                t.state === "complete",
            );
            if (next)
              select({
                ...next,
                chapter: {
                  ...chapter,
                  ...(start === undefined ? {} : { start }),
                },
              });
          }}
        />
      )}
    </View>
  );
}
