import ShelfBook from "./ShelfBook";
import React, { useEffect, useRef, useState } from "react";
import { FlatList, View } from "react-native";
import { ActivityIndicator, Button, Icon, Text } from "react-native-paper";
import { requireNativeModule } from "expo";
import type { Site } from "./Settings";
import type { Comic } from "../utils/catalog";

const account = requireNativeModule<{
  subscriptions(site: Site, page: number, refresh: boolean): Promise<string>;
}>("ManhuaguiAccount");
export default function Subscriptions({
  site,
  select,
  profile,
  columns,
  active,
}: {
  site: Site;
  select: (book: Comic) => void;
  profile: () => void;
  columns: number;
  active: boolean;
}) {
  const [books, setBooks] = useState<Comic[]>([]);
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
            ? "登录当前站点后查看官网订阅"
            : "登录已过期，请重新登录",
        );
        return;
      }
      const result = JSON.parse(response) as { books: Comic[]; next: number };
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
      setMessage("暂时无法读取官网订阅");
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
          alignItems: "center",
          justifyContent: "space-between",
          marginVertical: 6,
        }}
      >
        <Text variant="titleSmall" style={{ color: "#51655F" }}>
          {site}.manhuagui.com
        </Text>
        {!guest && (
          <Button icon="refresh" disabled={busy} onPress={() => load(1, true)}>
            刷新
          </Button>
        )}
      </View>
      <FlatList
        key={columns}
        numColumns={columns}
        data={books}
        keyExtractor={(book) => book.path}
        onEndReachedThreshold={0.55}
        onEndReached={() => {
          if (active && next && !busy && !message && !guest) void load(next);
        }}
        renderItem={({ item }) => (
          <ShelfBook
            book={item}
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
                    color="#006957"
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
