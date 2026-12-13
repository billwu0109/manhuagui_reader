import { publicPage } from "../utils/publicPages";
import { useTranslation } from "../utils/language";
import ShelfBook from "./ShelfBook";
import { useTheme } from "react-native-paper";
import { readerHeaders } from "../utils/network";
import React, { useState, useEffect, useRef } from "react";
import {
  FlatList,
  Image,
  Pressable,
  View,
  useWindowDimensions,
} from "react-native";
import { ActivityIndicator, Button, Text } from "react-native-paper";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  type FilterGroup,
  parseCatalog,
  type Catalog,
  type Comic,
} from "../utils/catalog";
import type { Site } from "./Settings";
export default function CatalogGrid({
  site,
  path: category,
  select,
  search = false,
  list = false,
  header,
  filters,
  cache = false,
}: {
  site: Site;
  path: string;
  select: (comic: Comic) => void;
  search?: boolean;
  list?: boolean;
  header?: React.ReactElement | null;
  filters?: (groups: FilterGroup[]) => void;
  cache?: boolean;
}) {
  const translate = useTranslation();

  const { colors } = useTheme();
  const [page, setPage] = useState<Catalog>({ books: [] });
  const [retry, setRetry] = useState({ path: category, append: false });
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  const origin = "https://" + site + ".manhuagui.com";
  const width = useWindowDimensions().width;
  const columns = list ? 1 : Math.max(2, Math.min(8, Math.floor(width / 126)));
  async function load(path: string, append = false) {
    if (active.current) return;
    const request = new AbortController();
    active.current = request;
    setBusy(true);
    setRetry({ path, append });
    setError("");
    const timer = setTimeout(() => request.abort(), 16000);
    const key = "directory:" + site + category;
    try {
      const response = await publicPage(origin + path, {
        signal: request.signal,
        headers: readerHeaders,
        credentials: "omit",
      });
      if (!response.ok) throw Error("HTTP " + response.status);
      const result = parseCatalog(await response.text(), search);
      if (active.current !== request) return;
      if (!append && result.filters) filters?.(result.filters);
      if (cache && !append)
        AsyncStorage.setItem(key, JSON.stringify(result)).catch(() => {});
      setPage((previous) =>
        append
          ? {
              ...result,
              books: [
                ...new Map(
                  [...previous.books, ...result.books].map((book) => [
                    book.path,
                    book,
                  ]),
                ).values(),
              ],
            }
          : result,
      );
    } catch (reason) {
      const cached =
        cache && !append
          ? await AsyncStorage.getItem(key).catch(() => null)
          : null;
      if (active.current !== request) return;
      if (cached) {
        try {
          const saved: Catalog = JSON.parse(cached);
          setPage(saved);
          if (saved.filters) filters?.(saved.filters);
        } catch {
          setPage({ books: [] });
        }
      }
      setError(
        cached
          ? translate("网络异常，显示上次保存的目录")
          : translate("加载失败 · ") +
              (reason instanceof Error
                ? translate(reason.message)
                : translate("请稍后重试")),
      );
    } finally {
      clearTimeout(timer);
      if (active.current === request) {
        active.current = null;
        setBusy(false);
      }
    }
  }
  useEffect(() => {
    setPage({ books: [] });
    load(category);
    return () => {
      active.current?.abort();
      active.current = null;
    };
  }, [site, category]);
  return (
    <View style={{ flex: 1 }}>
      {error ? (
        <View style={{ alignItems: "center" }}>
          <Text>{error}</Text>
          <Button onPress={() => load(retry.path, retry.append)}>
            {translate("重新加载")}
          </Button>
        </View>
      ) : null}
      <FlatList
        key={columns + category + site}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        numColumns={columns}
        ListHeaderComponent={header ?? undefined}
        ListEmptyComponent={
          busy ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {Array.from({ length: columns * 3 }, (_, index) => (
                <View
                  key={index}
                  style={{
                    width: (100 / columns + "%") as `${number}%`,
                    flexDirection: list ? "row" : "column",
                    gap: list ? 14 : 0,
                    paddingHorizontal: 5,
                    marginBottom: 16,
                  }}
                >
                  <View
                    style={{
                      width: list ? 74 : "100%",
                      aspectRatio: 0.71,
                      borderRadius: 13,
                      backgroundColor: colors.surfaceVariant,
                    }}
                  />
                  <View
                    style={{
                      height: 12,
                      width: list ? "58%" : "72%",
                      marginTop: 9,
                      backgroundColor: colors.surfaceVariant,
                      borderRadius: 6,
                    }}
                  />
                </View>
              ))}
            </View>
          ) : !error ? (
            <Text style={{ textAlign: "center", padding: 32 }}>
              {search
                ? translate("没有找到相关漫画，试试其他名称或作者")
                : translate("没有符合条件的漫画")}
            </Text>
          ) : undefined
        }
        data={page.books}
        keyExtractor={(comic) => comic.path}
        onRefresh={() => load(category)}
        refreshing={busy && !retry.append && !!page.books.length}
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (!error && !busy && page.next) load(page.next, true);
        }}
        ListFooterComponent={
          busy && page.books.length ? (
            <ActivityIndicator style={{ margin: 24 }} />
          ) : undefined
        }
        renderItem={({ item }) =>
          list ? (
            <ShelfBook
              book={item}
              columns={1}
              select={select}
              origin={origin}
              subtitle={[item.chapter, item.score && "★ " + item.score]
                .filter(Boolean)
                .join(" · ")}
            />
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => select(item)}
              style={{
                width: (100 / columns + "%") as `${number}%`,
                paddingHorizontal: 5,
                paddingBottom: 18,
              }}
            >
              <Image
                source={{
                  uri: item.cover,
                  headers: { ...readerHeaders, Referer: origin + "/" },
                }}
                style={{
                  width: "100%",
                  aspectRatio: 0.71,
                  borderRadius: 13,
                  backgroundColor: colors.surfaceVariant,
                }}
              />
              {item.score ? (
                <Text
                  style={{
                    position: "absolute",
                    top: 7,
                    right: 12,
                    backgroundColor: "#123C34",
                    color: "white",
                    borderRadius: 9,
                    paddingHorizontal: 7,
                    paddingVertical: 2,
                  }}
                >
                  {item.score}
                </Text>
              ) : null}
              <Text
                numberOfLines={1}
                variant="titleSmall"
                style={{ fontWeight: "700", marginTop: 7 }}
              >
                {item.title}
              </Text>
              {!!item.authors && (
                <Text
                  numberOfLines={1}
                  variant="bodySmall"
                  style={{ color: colors.primary }}
                >
                  {item.authors}
                </Text>
              )}
              <Text
                numberOfLines={1}
                variant="bodySmall"
                style={{ color: colors.onSurfaceVariant }}
              >
                {item.chapter}
              </Text>
            </Pressable>
          )
        }
      />
    </View>
  );
}
