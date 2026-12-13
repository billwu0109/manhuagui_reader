import { readerHeaders } from "../utils/network";
import React, { useEffect, useState } from "react";
import {
  BackHandler,
  View,
  FlatList,
  Image,
  Linking,
  Alert,
} from "react-native";
import { Text, Button, ActivityIndicator } from "react-native-paper";
import { parseDetails, type Comic } from "../utils/catalog";

export default function Details({
  comic,
  origin,
  close,
}: {
  comic: Comic;
  origin: string;
  close: () => void;
}) {
  const [details, setDetails] = useState<ReturnType<typeof parseDetails>>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        close();
        return true;
      },
    );
    return () => subscription.remove();
  }, [close]);
  useEffect(() => {
    const request = new AbortController();
    const timeout = setTimeout(() => request.abort(), 16000);
    setFailed(false);
    fetch(origin + comic.path, {
      signal: request.signal,
      headers: readerHeaders,
      credentials: "omit",
    })
      .then((response) => {
        if (!response.ok) throw Error("HTTP " + response.status);
        return response.text();
      })
      .then((html) => setDetails(parseDetails(html, comic.path)))
      .catch(() => setFailed(true))
      .finally(() => clearTimeout(timeout));
    return () => {
      clearTimeout(timeout);
      request.abort();
    };
  }, [comic.path, origin, attempt]);
  const open = (path: string) =>
    Linking.openURL(origin + path).catch(() => Alert.alert("无法打开浏览器"));
  return (
    <View style={{ flex: 1, paddingHorizontal: 18 }}>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          paddingVertical: 10,
        }}
      >
        <Button onPress={close}>← 返回发现</Button>
        <Button onPress={() => open(comic.path)}>打开官网 ↗</Button>
      </View>
      <FlatList
        data={details?.chapters ?? []}
        keyExtractor={(chapter) => chapter.path}
        ListHeaderComponent={
          <View style={{ gap: 16, paddingVertical: 12 }}>
            <View
              style={{ flexDirection: "row", gap: 18, alignItems: "center" }}
            >
              <Image
                source={{
                  uri: comic.cover,
                  headers: { ...readerHeaders, Referer: origin + "/" },
                }}
                style={{ width: 112, height: 158, borderRadius: 18 }}
              />
              <View style={{ flex: 1, gap: 8 }}>
                <Text variant="headlineSmall" style={{ fontWeight: "700" }}>
                  {comic.title}
                </Text>
                <Text>{comic.chapter}</Text>
                <Text>评分 {comic.score || "暂无"}</Text>
              </View>
            </View>
            {details?.introduction ? (
              <Text
                variant="bodyLarge"
                numberOfLines={expanded ? undefined : 4}
                onPress={() => setExpanded(!expanded)}
              >
                {details.introduction}
              </Text>
            ) : null}
            {failed ? (
              <Button onPress={() => setAttempt(attempt + 1)}>
                加载失败，点击重试
              </Button>
            ) : !details ? (
              <ActivityIndicator />
            ) : details.chapters.length ? (
              <Text variant="titleMedium">
                章节 · {details.chapters.length}　点击在浏览器阅读
              </Text>
            ) : (
              <Button onPress={() => open(comic.path)}>前往官网查看章节</Button>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <Button
            style={{ marginVertical: 4 }}
            mode="contained-tonal"
            onPress={() => open(item.path)}
          >
            {item.title} ↗
          </Button>
        )}
      />
    </View>
  );
}
