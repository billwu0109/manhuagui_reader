import { readerHeaders } from "../utils/network";
import React, { useState, useEffect, useRef } from "react";
import {
  FlatList,
  Image,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
} from "react-native";
import { ActivityIndicator, Button, Chip, Text } from "react-native-paper";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  categories,
  parseCatalog,
  type Catalog,
  type Comic,
} from "../utils/catalog";
import Settings, { type Site, siteKey } from "./Settings";
import Details from "./Details";

export default function Discover() {
  const [site, setSite] = useState<Site>();
  const [settingsOpen, setSettingsOpen] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(siteKey)
      .then((saved) => setSite(saved === "tw" ? "tw" : "www"))
      .catch(() => setSite("www"));
  }, []);
  const [category, setCategory] = useState<string>(categories.热门);
  const [selected, setSelected] = useState<Comic>();
  const [page, setPage] = useState<Catalog>({ books: [] });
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
      const result = parseCatalog(await response.text());
      if (active.current !== request) return;
      if (!append)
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
      const cached = !append
        ? await AsyncStorage.getItem(key).catch(() => null)
        : null;
      if (active.current !== request) return;
      if (cached) {
        try {
          setPage(JSON.parse(cached));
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
    if (!site) return;
    setPage({ books: [] });
    load(category);
    return () => {
      active.current?.abort();
      active.current = null;
    };
  }, [site, category]);
  if (!site) return <ActivityIndicator />;
  if (selected)
    return (
      <Details
        key={origin + selected.path}
        comic={selected}
        origin={origin}
        close={() => setSelected(undefined)}
      />
    );
  return (
    <View style={{ flex: 1, paddingHorizontal: 12 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 6,
          paddingVertical: 10,
        }}
      >
        <Text variant="headlineMedium" style={{ fontWeight: "700" }}>
          发现
        </Text>
        <Button icon="cog-outline" onPress={() => setSettingsOpen(true)}>
          设置
        </Button>
        {settingsOpen && (
          <Settings
            site={site}
            close={() => setSettingsOpen(false)}
            select={setSite}
          />
        )}
      </View>
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, padding: 5, paddingBottom: 14 }}
        >
          {Object.entries(categories).map(([label, path]) => (
            <Chip
              key={path}
              selected={category === path}
              showSelectedCheck={false}
              style={{
                borderRadius: 18,
                backgroundColor: category === path ? "#A3EAD4" : "#E6EFEB",
              }}
              onPress={() => setCategory(path)}
            >
              {label}
            </Chip>
          ))}
        </ScrollView>
      </View>
      {error ? (
        <View style={{ alignItems: "center" }}>
          <Text>{error}</Text>
          <Button onPress={() => load(category)}>重新加载</Button>
        </View>
      ) : null}
      <FlatList
        key={columns + category + site}
        numColumns={columns}
        data={page.books}
        keyExtractor={(comic) => comic.path}
        onRefresh={() => load(category)}
        refreshing={busy && !page.next && !!page.books.length}
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (!error && !busy && page.next) load(page.next, true);
        }}
        ListFooterComponent={
          busy ? <ActivityIndicator style={{ margin: 24 }} /> : undefined
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => setSelected(item)}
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
