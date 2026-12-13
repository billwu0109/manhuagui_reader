import ShelfBook from "./ShelfBook";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Subscriptions from "./Subscriptions";
import type { Site } from "./Settings";
import React, { useEffect, useState } from "react";
import { FlatList, View, useWindowDimensions } from "react-native";
import {
  Text,
  Button,
  ActivityIndicator,
  Icon,
  IconButton,
  SegmentedButtons,
} from "react-native-paper";
import { recentBooks, type RecentBook } from "../utils/reading";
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
  const [opened, setOpened] = useState(false);
  const [books, setBooks] = useState<RecentBook[]>();
  const [failed, setFailed] = useState(false);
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
          if (value === "subscriptions") setOpened(true);
        }}
        buttons={[
          { value: "subscriptions", label: "我的订阅" },
          { value: "recent", label: "最近阅读" },
        ]}
      />
      {opened && (
        <View
          style={{
            flex: 1,
            display: tab === "subscriptions" ? "flex" : "none",
          }}
        >
          <Subscriptions
            key={revision}
            active={visible && tab === "subscriptions"}
            columns={columns}
            site={site}
            select={select}
            profile={profile}
          />
        </View>
      )}
      <View style={{ flex: 1, display: tab === "recent" ? "flex" : "none" }}>
        <Text
          variant="titleSmall"
          style={{ marginVertical: 16, color: "#51655F" }}
        >
          仅保存在本机
        </Text>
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
              color="#006957"
              size={52}
            />
            <Text variant="titleMedium">还没有阅读记录</Text>
            <Text style={{ color: "#51655F" }}>读过的漫画会显示在这里</Text>
            <Button mode="contained-tonal" onPress={home}>
              去首页看看
            </Button>
          </View>
        ) : (
          <FlatList
            key={columns}
            numColumns={columns}
            data={books}
            keyExtractor={(item) => item.book.path}
            renderItem={({ item }) => (
              <ShelfBook
                book={item.book}
                progress={item}
                columns={columns}
                origin={origin}
                select={select}
              />
            )}
          />
        )}
      </View>
    </View>
  );
}
