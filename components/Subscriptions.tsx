import { useShelfTools } from "./ShelfTools";
import { useTranslation } from "../utils/language";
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
  removeFromShelf(site: Site, owner: string, id: string): Promise<string>;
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
  const translate = useTranslation();

  const { colors } = useTheme();
  const [owner, setOwner] = useState("");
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
        setOwner("");
        setGuest(true);
        setBooks([]);
        setNext(0);
        setMessage(
          response === "guest"
            ? translate("登录当前站点后查看网站订阅")
            : translate("登录已过期，请重新登录"),
        );
        return;
      }
      const result = JSON.parse(response) as {
        shelfId: string;
        books: Subscription[];
        next: number;
      };
      setOwner(result.shelfId);
      setGuest(false);
      rememberUpdates(result.books);
      setBooks((previous) =>
        Array.from(
          new Map(
            [
              ...(page === 1 || owner !== result.shelfId ? [] : previous),
              ...result.books,
            ].map((book) => [book.path, book]),
          ).values(),
        ),
      );
      setNext(result.next);
    } catch {
      setMessage(translate("暂时无法读取网站订阅"));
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
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  async function unsubscribe(
    paths: string[],
    shouldStop: (completed: number) => boolean,
  ) {
    const removed: string[] = [];
    if (loading.current) return removed;
    loading.current = true;
    try {
      for (const path of paths) {
        if (removed.length)
          await new Promise((resolve) => setTimeout(resolve, 2000));
        if (
          !mounted.current ||
          shouldStop(removed.length) ||
          (await account.removeFromShelf(site, owner, path.split("/")[2])) !==
            "available"
        )
          break;
        removed.push(path);
        if (shouldStop(removed.length)) break;
      }
    } catch {
      // Stop after the first unconfirmed website change.
    } finally {
      loading.current = false;
      if (mounted.current && removed.length) {
        const deleted = new Set(removed);
        setBooks((current) =>
          current.filter((item) => !deleted.has(item.path)),
        );
        if (next) void load(1, true);
      }
    }
    return removed;
  }
  function more() {
    if (active && next && !busy && !message && !guest) void load(next);
  }
  const tools = useShelfTools(
    owner,
    sorted(books, sort.order, (item) => ({
      title: item.title,
      updated: item.updated,
      added: item.addedAt,
      read: history.get(item.path)?.time,
    })),
    (item) => item,
    unsubscribe,
    more,
  );
  useEffect(() => {
    if (!active || !next || busy || message || !tools.missing || tools.busy)
      return;
    const timer = setTimeout(more, 2000);
    return () => clearTimeout(timer);
  }, [active, next, busy, message, tools.missing, tools.busy]);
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
        {tools.controls}
        {!guest && sort.menu}
        {!guest && (
          <Button icon="refresh" disabled={busy} onPress={() => load(1, true)}>
            {translate("刷新")}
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
              ? translate("按本机订阅时间排序，未知时间排在最后。")
              : ""}
            {!!next &&
              translate("已加载 ") +
                books.length +
                translate(" 部，下滑加载后一起排序。")}
          </Text>
        )}
      <FlatList
        key={JSON.stringify([columns, sort.order, tools.filter])}
        numColumns={columns}
        data={tools.items}
        keyExtractor={(book) => book.path}
        onEndReachedThreshold={0.55}
        onEndReached={more}
        renderItem={({ item }) => (
          <ShelfBook
            book={item}
            pinned={tools.pins.has(item.path)}
            onManage={tools.open ? () => tools.open?.(item.path) : undefined}
            updateLine={
              (updates.has(item.path)
                ? translate("已更新")
                : item.chapter
                  ? translate("更新至")
                  : translate("暂无更新信息")) +
              (item.chapter ? " · " + item.chapter : "")
            }
            highlighted={updates.has(item.path)}
            progress={history.get(item.path)}
            subtitle={
              history.has(item.path) ? undefined : translate("尚未阅读")
            }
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
                    {translate("前往我的")}
                  </Button>
                ) : message ? (
                  <Button mode="outlined" onPress={() => load(next, true)}>
                    {translate("重新加载")}
                  </Button>
                ) : next ? null : (
                  <Text>
                    {tools.items.length
                      ? translate("已加载全部 ") +
                        tools.items.length +
                        translate(" 部")
                      : tools.filter !== null
                        ? translate("本组暂无漫画")
                        : translate("当前站点暂无订阅")}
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
