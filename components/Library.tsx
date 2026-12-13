import { useUpdateDates } from "../utils/updateDates";
import { sorted } from "../utils/bookSort";
import { useBookSort } from "./BookSort";
import { useTheme } from "react-native-paper";
import ShelfBook from "./ShelfBook";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Subscriptions from "./Subscriptions";
import type { Site } from "./Settings";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  FlatList,
  ScrollView,
  View,
  useWindowDimensions,
} from "react-native";
import {
  Text,
  Button,
  ActivityIndicator,
  Icon,
  IconButton,
  SegmentedButtons,
} from "react-native-paper";
import { removeHistory, recentBooks, type RecentBook } from "../utils/reading";
import type { Comic } from "../utils/catalog";
const layoutKey = "preferences.shelfLayout";

export default function Library({
  origin,
  select,
  home,
  site,
  profile,
  visible,
  revision,
}: {
  origin: string;
  select: (comic: Comic) => void;
  home: () => void;
  site: Site;
  profile: () => void;
  visible: boolean;
  revision: number;
}) {
  const { colors } = useTheme();
  const [grid, setGrid] = useState<boolean>();
  const width = useWindowDimensions().width;
  const columns = grid
    ? Math.max(2, Math.min(8, Math.floor((width - 32) / 112)))
    : 1;
  useEffect(() => {
    AsyncStorage.getItem(layoutKey)
      .then((value) => setGrid(value === "grid"))
      .catch(() => setGrid(false));
  }, []);
  function toggle() {
    setGrid(!grid);
    AsyncStorage.setItem(layoutKey, grid ? "list" : "grid").catch(() => {});
  }
  const [tab, setTab] = useState("recent");
  const pager = useRef<React.ElementRef<typeof ScrollView>>(null);
  const [pageWidth, setPageWidth] = useState(Math.max(1, width - 40));
  const pageOffset = tab === "recent" ? pageWidth : 0;

  const [books, setBooks] = useState<RecentBook[]>();
  const sort = useBookSort("recent");
  const dates = useUpdateDates(
    books?.map((item) => item.book.path) ?? [],
    visible && sort.order === "updated",
  );
  const [failed, setFailed] = useState(false);
  function confirmRemoval(book?: Comic) {
    Alert.alert(
      book ? "删除《" + book.title + "》的阅读记录？" : "清空全部阅读历史？",
      "将删除" +
        (book ? "这部漫画" : "所有漫画") +
        "的本机页码和已读标记，保留下载、订阅和阅读设置。",
      [
        { text: "取消", style: "cancel" },
        {
          text: book ? "删除" : "清空",
          style: "destructive",
          onPress: () => {
            removeHistory(book?.path)
              .then(refresh)
              .catch(() => Alert.alert("删除失败", "请稍后重试"));
          },
        },
      ],
    );
  }
  function refresh() {
    setFailed(false);
    recentBooks()
      .then(setBooks)
      .catch(() => setFailed(true));
  }
  useEffect(() => {
    if (visible) refresh();
  }, [visible]);
  return (
    <View style={{ flex: 1, paddingHorizontal: 20, paddingTop: 10 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Text variant="headlineMedium" style={{ fontWeight: "700" }}>
          书架
        </Text>
        <IconButton
          icon={grid ? "format-list-bulleted" : "view-grid-outline"}
          accessibilityLabel={grid ? "切换为列表" : "切换为网格"}
          onPress={toggle}
          disabled={grid === undefined}
          style={{ margin: 0 }}
        />
      </View>
      <SegmentedButtons
        style={{ marginTop: 12 }}
        value={tab}
        onValueChange={(value) => {
          setTab(value);
          pager.current?.scrollTo({
            x: value === "recent" ? pageWidth : 0,
            animated: true,
          });
        }}
        buttons={[
          { value: "subscriptions", label: "我的订阅" },
          { value: "recent", label: "最近阅读" },
        ]}
      />
      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        style={{ flex: 1 }}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onLayout={({ nativeEvent: { layout } }) => {
          if (layout.width > 0) setPageWidth(layout.width);
        }}
        onContentSizeChange={() =>
          pager.current?.scrollTo({ x: pageOffset, animated: false })
        }
        onMomentumScrollEnd={({ nativeEvent }) =>
          setTab(
            nativeEvent.contentOffset.x > pageWidth / 2
              ? "recent"
              : "subscriptions",
          )
        }
      >
        <View
          style={{ width: pageWidth }}
          accessibilityElementsHidden={tab !== "subscriptions"}
          importantForAccessibility={
            tab === "subscriptions" ? "auto" : "no-hide-descendants"
          }
        >
          <Subscriptions
            key={revision}
            recent={books ?? []}
            active={visible && tab === "subscriptions"}
            columns={columns}
            site={site}
            select={select}
            profile={profile}
          />
        </View>
        <View
          style={{ width: pageWidth }}
          accessibilityElementsHidden={tab !== "recent"}
          importantForAccessibility={
            tab === "recent" ? "auto" : "no-hide-descendants"
          }
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
            }}
          >
            <Text
              variant="titleSmall"
              style={{ marginVertical: 16, color: colors.onSurfaceVariant }}
            >
              仅保存在本机
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              {sort.menu}
              {!!books?.length && (
                <IconButton
                  style={{ margin: 0 }}
                  icon="delete-sweep-outline"
                  accessibilityLabel="清空阅读历史"
                  onPress={() => confirmRemoval()}
                />
              )}
            </View>
          </View>
          {failed ? (
            <Button onPress={refresh}>读取失败，点此重试</Button>
          ) : !books ? (
            <ActivityIndicator />
          ) : !books.length ? (
            <View
              style={{
                flex: 1,
                justifyContent: "center",
                alignItems: "center",
                gap: 14,
                paddingBottom: 70,
              }}
            >
              <Icon
                source="book-open-page-variant-outline"
                color={colors.primary}
                size={52}
              />
              <Text variant="titleMedium">还没有阅读记录</Text>
              <Text style={{ color: colors.onSurfaceVariant }}>
                读过的漫画会显示在这里
              </Text>
              <Button mode="contained-tonal" onPress={home}>
                去首页看看
              </Button>
            </View>
          ) : (
            <FlatList
              key={columns + sort.order}
              numColumns={columns}
              data={sorted(books, sort.order, (item) => ({
                title: item.book.title,
                updated: dates.get(item.book.path) || item.book.updated,
                added: item.addedAt ?? item.time,
                read: item.time,
              }))}
              ListFooterComponent={
                <Text
                  style={{
                    textAlign: "center",
                    color: colors.onSurfaceVariant,
                    marginBottom: 16,
                  }}
                >
                  长按作品可删除单条记录
                </Text>
              }
              keyExtractor={(item) => item.book.path}
              renderItem={({ item }) => (
                <ShelfBook
                  book={item.book}
                  progress={item}
                  onRemove={() => confirmRemoval(item.book)}
                  columns={columns}
                  origin={origin}
                  select={select}
                />
              )}
            />
          )}
        </View>
      </ScrollView>
    </View>
  );
}
