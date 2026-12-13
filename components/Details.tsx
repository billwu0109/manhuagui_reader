import ScreenTransition from "./ScreenTransition";
import SubscriptionButton, { useSubscription } from "./SubscriptionButton";
import type { Site } from "./Settings";
import BackPreview from "./BackPreview";
import ContentWarning from "./ContentWarning";
import Reader from "./reader/Reader";
import { organizeSections, type Chapter } from "../utils/chapters";
import { keysFor, readLocal, type Progress } from "../utils/reading";
import ChapterGrid from "./ChapterGrid";
import { readerHeaders } from "../utils/network";
import React, { useEffect, useState, useMemo } from "react";
import {
  BackHandler,
  View,
  ScrollView,
  Image,
  Linking,
  Share,
  Alert,
} from "react-native";
import { Text, Button, ActivityIndicator, Chip } from "react-native-paper";
import { parseDetails, type Comic, type Tag } from "../utils/catalog";

export default function Details({
  comic,
  site,
  changed,
  showTag,
  origin,
  close,
}: {
  comic: Comic;
  site: Site;
  changed: () => void;
  showTag: (tag: Tag) => void;
  origin: string;
  close: () => void;
}) {
  const subscription = useSubscription({ site, comic, changed });
  const [details, setDetails] = useState<ReturnType<typeof parseDetails>>();
  const [chapter, setChapter] = useState<Chapter & { start?: number }>();
  const [recent, setRecent] = useState<Progress | null>(null);
  const sequences = useMemo(
    () =>
      organizeSections(details?.sections ?? []).map((group) =>
        group.tabs.flatMap((tab) => tab.chapters),
      ),
    [details],
  );
  const sequence = sequences.find((list) =>
    list.some((entry) => entry.path === chapter?.path),
  );
  const navigate = (target: Chapter, start?: number) =>
    setChapter({ path: target.path, title: target.title, start });
  const read = (path: string) => {
    const entry = sequences.flat().find((item) => item.path === path);
    if (entry) navigate(entry);
  };
  useEffect(() => {
    if (!chapter)
      readLocal<Progress | null>(keysFor(comic.path).last, null).then(
        setRecent,
      );
  }, [chapter, comic.path]);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (chapter) return;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        close();
        return true;
      },
    );
    return () => subscription.remove();
  }, [close, chapter]);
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
    <View collapsable={false} style={{ flex: 1, backgroundColor: "#F6FAF7" }}>
      <ScreenTransition forward />
      {!chapter && <BackPreview close={close} />}
      <View style={{ flex: 1, paddingHorizontal: 18 }}>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            paddingVertical: 10,
          }}
        >
          <Button onPress={close}>← 返回</Button>
          <View style={{ flexDirection: "row" }}>
            <Button
              icon="share-variant-outline"
              onPress={() =>
                Share.share({
                  message: "《" + comic.title + "》 " + origin + comic.path,
                }).catch(() => Alert.alert("无法打开分享菜单"))
              }
            >
              分享
            </Button>
            <Button onPress={() => open(comic.path)}>打开官网 ↗</Button>
          </View>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled">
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
                {!!(details?.authors || comic.authors) && (
                  <Text selectable>
                    作者 · {details?.authors || comic.authors}
                  </Text>
                )}
                <Text>{comic.chapter}</Text>
                {!!(details?.status || details?.updated) && (
                  <Text variant="bodySmall" style={{ color: "#006957" }}>
                    {[
                      details.status,
                      details.updated && details.updated + " 更新",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                )}
                <Text>评分 {comic.score || "暂无"}</Text>
              </View>
            </View>
            {!!details?.aliases && (
              <Text selectable style={{ color: "#51655F" }}>
                别名 · {details.aliases}
              </Text>
            )}
            {!!details?.tags?.length && (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {details.tags.map((tag) => (
                  <Chip
                    compact
                    key={tag.value}
                    accessibilityLabel={"查看分类 " + tag.label}
                    onPress={() => showTag(tag)}
                    style={{ backgroundColor: "#DCF3EC", borderRadius: 18 }}
                    textStyle={{ color: "#006957" }}
                  >
                    {tag.label}
                  </Chip>
                ))}
              </View>
            )}
            <SubscriptionButton subscription={subscription} />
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
            ) : details.warning ? (
              <ContentWarning
                message={details.warning.message}
                action={details.warning.action}
                close={close}
                confirm={() => {
                  if (!details.warning) return;
                  try {
                    setDetails(details.warning.confirm());
                  } catch (reason) {
                    Alert.alert(
                      "无法显示章节",
                      reason instanceof Error ? reason.message : "请稍后再试",
                    );
                  }
                }}
              />
            ) : details.sections.length ? (
              <>
                {recent &&
                  sequences.some((list) =>
                    list.some((item) => item.path === recent.path),
                  ) && (
                    <Button mode="contained" onPress={() => read(recent.path)}>
                      继续阅读 · {recent.title} · 第 {recent.page + 1} 页
                    </Button>
                  )}
                <ChapterGrid
                  sections={details.sections}
                  open={read}
                  active={!chapter}
                />
              </>
            ) : (
              <Button onPress={() => open(comic.path)}>前往官网查看章节</Button>
            )}
          </View>
        </ScrollView>
      </View>
      {chapter && sequence && (
        <Reader
          key={chapter.path}
          chapter={chapter}
          confirmedFor={details?.confirmedFor}
          book={comic}
          subscription={subscription}
          origin={origin}
          sequence={sequence}
          close={() => setChapter(undefined)}
          navigate={navigate}
        />
      )}
    </View>
  );
}
