import { rememberUpdates } from "../utils/updateDates";
import { subscriptionUpdates, type RecentBook } from "../utils/reading";
import { sorted } from "../utils/bookSort";
import { useBookSort } from "./BookSort";
import { useTheme } from "react-native-paper";
import ShelfBook from "./ShelfBook";
import React, { useEffect, useRef, useState } from "react";
import { FlatList, View } from "react-native";
import { ActivityIndicator, Button, Icon, Text } from "react-native-paper";
import { requireNativeModule } from "expo";
import type { Site } from "./Settings";
import type { Comic } from "../utils/catalog";

type Subscription = Comic & { addedAt?: number; latestPath?: string };
const account = requireNativeModule<{
  subscriptions(site: Site, page: number, refresh: boolean): Promise<string>;
}>("ManhuaguiAccount");
export default function Subscriptions({
  site,
  select,
  profile,
  columns,
  active,
  recent,
}: {
  site: Site;
  select: (book: Comic) => void;
  profile: () => void;
  columns: number;
  active: boolean;
  recent: RecentBook[];
}) {
  const { colors } = useTheme();
  const [books, setBooks] = useState<Subscription[]>([]);
  const [updates, setUpdates] = useState(new Set<string>());
  useEffect(() => {
    if (!active || !books.length) return;
    let disposed = false;
    subscriptionUpdates(books, site, recent)
      .then((value) => {
        if (!disposed) setUpdates(value);
      })
      .catch(() => {
        if (!disposed) setUpdates(new Set());
      });
    return () => {
      disposed = true;
    };
  }, [active, site, books, recent]);
  const sort = useBookSort("subscriptions");
  const history = new Map(recent.map((record) => [record.book.path, record]));

  const [next, setNext] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [guest, setGuest] = useState(false);
  const started = useRef(false);
  const loading = useRef(false);
  async function load(page: number, refresh = false) {
    if (loading.current) return;
    loading.current = true;
    setBusy(true);
    setMessage("");
    try {
      const response = await account.subscriptions(site, page, refresh);
      if (response === "guest" || response === "expired") {
        setGuest(true);
        setBooks([]);
        setNext(0);
        setMessage(
          response === "guest"
            ? "登录当前站点后查看网站订阅"
            : "登录已过期，请重新登录",
        );
        return;
      }
      const result = JSON.parse(response) as {
        books: Subscription[];
        next: number;
      };
      rememberUpdates(result.books);
      setBooks((previous) =>
        Array.from(
          new Map(
            [...(page === 1 ? [] : previous), ...result.books].map((book) => [
              book.path,
              book,
            ]),
          ).values(),
        ),
      );
      setNext(result.next);
    } catch {
      setMessage("暂时无法读取网站订阅");
      setNext(page);
    } finally {
      loading.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (active && !started.current) {
      started.current = true;
      void load(1);
    }
  }, [active]);
  return (
    <>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          marginVertical: 6,
        }}
      >
        {!guest && sort.menu}
        {!guest && (
          <Button icon="refresh" disabled={busy} onPress={() => load(1, true)}>
            刷新
          </Button>
        )}
      </View>
      {!guest &&
        sort.order !== "updated" &&
        (sort.order === "added" || !!next) && (
          <Text
            variant="bodySmall"
            style={{ color: colors.onSurfaceVariant, marginBottom: 6 }}
          >
            {sort.order === "added"
              ? "按本机订阅时间排序，未知时间排在最后。"
              : ""}
            {!!next && "已加载 " + books.length + " 部，下滑加载后一起排序。"}
          </Text>
        )}
      <FlatList
        key={columns + sort.order}
        numColumns={columns}
        data={sorted(books, sort.order, (item) => ({
          title: item.title,
          updated: item.updated,
          added: item.addedAt,
          read: history.get(item.path)?.time,
        }))}
        keyExtractor={(book) => book.path}
        onEndReachedThreshold={0.55}
        onEndReached={() => {
          if (active && next && !busy && !message && !guest) void load(next);
        }}
        renderItem={({ item }) => (
          <ShelfBook
            book={item}
            updateLine={
              (updates.has(item.path)
                ? "已更新"
                : item.chapter
                  ? "更新至"
                  : "暂无更新信息") + (item.chapter ? " · " + item.chapter : "")
            }
            highlighted={updates.has(item.path)}
            progress={history.get(item.path)}
            subtitle={history.has(item.path) ? undefined : "尚未阅读"}
            columns={columns}
            select={select}
            origin={"https://" + site + ".manhuagui.com"}
          />
        )}
        ListFooterComponent={
          <View
            style={{
              alignItems: "center",
              gap: 14,
              marginVertical: books.length ? 12 : 66,
            }}
          >
            {busy ? (
              <ActivityIndicator />
            ) : (
              <>
                {guest && (
                  <Icon
                    source="account-circle-outline"
                    color={colors.primary}
                    size={52}
                  />
                )}
                {!!message && <Text>{message}</Text>}
                {guest ? (
                  <Button mode="contained-tonal" onPress={profile}>
                    前往我的
                  </Button>
                ) : message ? (
                  <Button mode="outlined" onPress={() => load(next, true)}>
                    重新加载
                  </Button>
                ) : next ? null : (
                  <Text>
                    {books.length
                      ? "已加载全部 " + books.length + " 部"
                      : "当前站点暂无订阅"}
                  </Text>
                )}
              </>
            )}
          </View>
        }
      />
    </>
  );
}
