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
  filters,
  cache = false,
}: {
  site: Site;
  path: string;
  select: (comic: Comic) => void;
  search?: boolean;
  filters?: (groups: FilterGroup[]) => void;
  cache?: boolean;
}) {
  const [page, setPage] = useState<Catalog>({ books: [] });
  const [retry, setRetry] = useState({ path: category, append: false });
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  const origin = "https://" + site + ".manhuagui.com";
  const columns = Math.max(
    2,
    Math.min(8, Math.floor(useWindowDimensions().width / 126)),
  );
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
      const response = await fetch(origin + path, {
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
          ? "网络异常，显示上次保存的目录"
          : "加载失败 · " +
              (reason instanceof Error ? reason.message : "请稍后重试"),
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
            重新加载
          </Button>
        </View>
      ) : null}
      <FlatList
        key={columns + category + site}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        numColumns={columns}
        ListEmptyComponent={
          busy ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {Array.from({ length: columns * 3 }, (_, index) => (
                <View
                  key={index}
                  style={{
                    width: (100 / columns + "%") as `${number}%`,
                    paddingHorizontal: 5,
                    marginBottom: 16,
                  }}
                >
                  <View
                    style={{
                      aspectRatio: 0.71,
                      borderRadius: 13,
                      backgroundColor: "#E1ECE5",
                    }}
                  />
                  <View
                    style={{
                      height: 12,
                      width: "72%",
                      marginTop: 9,
                      backgroundColor: "#E1ECE5",
                      borderRadius: 6,
                    }}
                  />
                </View>
              ))}
            </View>
          ) : !error ? (
            <Text style={{ textAlign: "center", padding: 32 }}>
              {search
                ? "没有找到相关漫画，试试其他名称或作者"
                : "没有符合条件的漫画"}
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
        renderItem={({ item }) => (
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
                backgroundColor: "#DFE9E4",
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
                style={{ color: "#006957" }}
              >
                {item.authors}
              </Text>
            )}
            <Text
              numberOfLines={1}
              variant="bodySmall"
              style={{ color: "#51655F" }}
            >
              {item.chapter}
            </Text>
          </Pressable>
        )}
      />
    </View>
  );
}
