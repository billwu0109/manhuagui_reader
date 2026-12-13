import { rememberUpdates } from "../utils/updateDates";
import CatalogGrid from "./CatalogGrid";
import Rating from "./Rating";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "react-native-paper";
import Comments from "./Comments";
import DownloadPicker from "./DownloadPicker";
import { useDownloads } from "../utils/downloadQueue";
import type { DownloadTask } from "../utils/downloads";
import ScreenTransition from "./ScreenTransition";
import SubscriptionButton, { useSubscription } from "./SubscriptionButton";
import type { Site } from "./Settings";
import BackPreview from "./BackPreview";
import ContentWarning from "./ContentWarning";
import Reader from "./reader/Reader";
import { organizeSections, type Chapter } from "../utils/chapters";
import { keysFor, readLocal, type Progress } from "../utils/reading";
import ChapterGrid from "./ChapterGrid";
import { withSiteRegion, readerHeaders } from "../utils/network";
import React, { useEffect, useState, useMemo } from "react";
import {
  BackHandler,
  useWindowDimensions,
  Modal,
  View,
  ScrollView,
  Image,
  Linking,
  Share,
  Alert,
} from "react-native";
import {
  Text,
  Button,
  ActivityIndicator,
  Chip,
  Icon,
  TouchableRipple,
} from "react-native-paper";
import { parseDetails, type Comic, type Tag } from "../utils/catalog";

function HeaderAction({
  icon,
  label,
  onPress,
  hideLabel = false,
}: {
  icon: string;
  label: string;
  onPress: () => void;
  hideLabel?: boolean;
}) {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  return (
    <TouchableRipple
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ borderRadius: 24 }}
      borderless
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 4,
          paddingHorizontal: 4,
          minWidth: 48,
          minHeight: 48,
        }}
      >
        <Icon
          source={icon}
          size={Math.min(34, Math.max(24, 20 * fontScale))}
          color={colors.primary}
        />
        {!hideLabel && (
          <Text variant="labelLarge" style={{ color: colors.primary }}>
            {label}
          </Text>
        )}
      </View>
    </TouchableRipple>
  );
}
export default function Details({
  comic,
  resumePath,
  selectRelated,
  site,
  changed,
  showTag,
  manage,
  origin,
  close,
}: {
  comic: Comic;
  resumePath?: string;
  selectRelated: (comic: Comic) => void;
  site: Site;
  changed: () => void;
  showTag: (tag: Tag) => void;
  manage: () => void;
  origin: string;
  close: () => void;
}) {
  const { colors } = useTheme();
  const viewport = React.useRef(0);
  const tasks = useDownloads();
  const [warning, setWarning] = useState<DownloadTask["warning"]>();
  const [author, setAuthor] = useState<{ name: string; path: string }>();
  const [preview, setPreview] = useState(false);
  const [comments, setComments] = useState(false);
  const [picker, setPicker] = useState(false);
  const [offline, setOffline] = useState(false);
  const completed = tasks.filter(
    (task) =>
      task.site === site &&
      task.book.path === comic.path &&
      task.state === "complete",
  );
  const subscription = useSubscription({ site, comic, changed });
  const [details, setDetails] = useState<ReturnType<typeof parseDetails>>();
  const { width, fontScale } = useWindowDimensions();
  const compactHeader = (width - 36) / fontScale;
  const datedBook = useMemo(
    () => ({ ...comic, updated: details?.updated || comic.updated }),
    [comic, details?.updated],
  );
  useEffect(() => {
    if (details?.updated) rememberUpdates([datedBook]);
  }, [datedBook, details?.updated]);
  const [chapter, setChapter] = useState<Chapter & { start?: number }>();
  const [recent, setRecent] = useState<Progress | null>(null);
  const sequences = useMemo(
    () =>
      organizeSections(details?.sections ?? []).map((group) =>
        group.tabs.flatMap((tab) => tab.chapters),
      ),
    [details],
  );
  const pendingResume = React.useRef(resumePath);
  useEffect(() => {
    if (!details || details.warning || !pendingResume.current) return;
    const entry = sequences
      .flat()
      .find((item) => item.path === pendingResume.current);
    pendingResume.current = undefined;
    if (entry) setChapter(entry);
    else Alert.alert("上次章节暂不可用", "请从当前站点的目录选择章节。");
  }, [details, sequences]);
  const sequence = sequences.find((list) =>
    list.some((entry) => entry.path === chapter?.path),
  );
  const navigate = (target: Chapter, start?: number) =>
    setChapter({ path: target.path, title: target.title, start });
  const read = (path: string) => {
    if (offline && !completed.some((task) => task.chapter.path === path))
      return Alert.alert("尚未下载", "请切回在线阅读或先下载此章节。");
    const entry = sequences.flat().find((item) => item.path === path);
    if (entry) navigate(entry);
  };
  useEffect(() => {
    if (!chapter)
      readLocal<Progress | null>(keysFor(comic.path).last, null).then(
        setRecent,
      );
  }, [chapter, comic.path]);
  const [failed, setFailed] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (chapter || comments || picker || author) return;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        close();
        return true;
      },
    );
    return () => subscription.remove();
  }, [close, chapter, comments, picker, author]);
  useEffect(() => {
    const request = new AbortController();
    const timeout = setTimeout(() => request.abort(), 16000);
    setFailed("");
    fetch(origin + comic.path, {
      signal: request.signal,
      headers: readerHeaders,
      credentials: "omit",
    })
      .then((response) => {
        if (!response.ok) throw Error("HTTP " + response.status);
        return response.text();
      })
      .then((html) =>
        withSiteRegion(origin, request.signal, (country) =>
          parseDetails(html, comic.path, country),
        ),
      )
      .then(setDetails)
      .catch((error) =>
        setFailed(error instanceof Error ? error.message : "加载失败"),
      )
      .finally(() => clearTimeout(timeout));
    return () => {
      clearTimeout(timeout);
      request.abort();
    };
  }, [comic.path, origin, attempt]);
  const open = (path: string) =>
    Linking.openURL(origin + path).catch(() => Alert.alert("无法打开浏览器"));
  return (
    <View
      collapsable={false}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ScreenTransition forward />
      {!chapter && !picker && !comments && !author && (
        <BackPreview close={close} />
      )}
      <View style={{ flex: 1, paddingHorizontal: 18 }}>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            paddingVertical: 10,
          }}
        >
          <HeaderAction
            icon="arrow-left"
            label="返回"
            onPress={close}
            hideLabel={compactHeader < 195}
          />
          <View style={{ flexDirection: "row", gap: 8 }}>
            <HeaderAction
              label="分享"
              hideLabel={compactHeader < 265}
              icon="share-variant-outline"
              onPress={() =>
                Share.share({
                  message: "《" + comic.title + "》 " + origin + comic.path,
                }).catch(() => Alert.alert("无法打开分享菜单"))
              }
            />
            <HeaderAction
              icon="open-in-new"
              label="打开网站"
              hideLabel={compactHeader < 145}
              onPress={() => open(comic.path)}
            />
          </View>
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={120}
          onScroll={({ nativeEvent: event }) => {
            if (
              !preview &&
              event.contentOffset.y + event.layoutMeasurement.height >=
                event.contentSize.height - 240
            )
              setPreview(true);
          }}
          onContentSizeChange={(_, height) => {
            if (height > 0 && height <= viewport.current && details)
              setPreview(true);
          }}
          onLayout={(event) => {
            viewport.current = event.nativeEvent.layout.height;
          }}
        >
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
                {details?.authorLinks?.length ? (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 6,
                    }}
                  >
                    <Text>作者</Text>
                    {details.authorLinks.map((item) => (
                      <Text
                        key={item.path}
                        accessibilityRole="link"
                        style={{
                          color: colors.primary,
                          fontWeight: "600",
                          paddingVertical: 5,
                        }}
                        onPress={() => setAuthor(item)}
                      >
                        {item.name} ›
                      </Text>
                    ))}
                  </View>
                ) : comic.authors ? (
                  <Text>{comic.authors}</Text>
                ) : null}
                <Text>{comic.chapter}</Text>
                {!!(details?.status || details?.updated) && (
                  <Text variant="bodySmall" style={{ color: colors.primary }}>
                    {[
                      details.status,
                      details.updated && details.updated + " 更新",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                )}
                <Rating
                  id={comic.path.split("/")[2]}
                  score={comic.score}
                  site={site}
                />
              </View>
            </View>
            {!!details?.aliases && (
              <Text selectable style={{ color: colors.onSurfaceVariant }}>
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
                    style={{
                      backgroundColor: colors.tertiaryContainer,
                      borderRadius: 18,
                    }}
                    textStyle={{ color: colors.primary }}
                  >
                    {tag.label}
                  </Chip>
                ))}
              </View>
            )}
            <SubscriptionButton subscription={subscription} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
              <Button
                compact
                mode="contained-tonal"
                icon="comment-outline"
                onPress={() => setComments(true)}
              >
                评论
              </Button>
              {!!details?.sections.length && (
                <Button
                  compact
                  mode="contained-tonal"
                  icon="download-outline"
                  onPress={() => setPicker(true)}
                >
                  下载{completed.length ? " · " + completed.length : ""}
                </Button>
              )}
              {!!completed.length && !!details?.sections.length && (
                <Button
                  compact
                  icon={offline ? "wifi-off" : "wifi"}
                  onPress={() => setOffline(!offline)}
                >
                  {offline ? "离线" : "在线"}
                </Button>
              )}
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
                {failed} · 点击重试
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
                    const confirmed = details.warning.confirm();
                    setWarning({
                      message: details.warning.message,
                      action: details.warning.action,
                    });
                    setDetails(confirmed);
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
                  downloaded={
                    new Set(completed.map((task) => task.chapter.path))
                  }
                  open={read}
                  active={!chapter}
                />
              </>
            ) : (
              <Button onPress={() => open(comic.path)}>前往网站查看章节</Button>
            )}
            {(comments || preview) && (
              <Comments
                subscription={subscription}
                id={comic.path.split("/")[2]}
                visible={comments}
                expand={() => {
                  setPreview(true);
                  setComments(true);
                }}
                close={() => {
                  setPreview(true);
                  setComments(false);
                }}
              />
            )}
          </View>
        </ScrollView>
      </View>
      {author && (
        <Modal
          visible
          animationType="slide"
          onRequestClose={() => setAuthor(undefined)}
        >
          <SafeAreaView
            style={{
              flex: 1,
              paddingHorizontal: 12,
              backgroundColor: colors.background,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                paddingVertical: 8,
              }}
            >
              <HeaderAction
                icon="arrow-left"
                label="返回"
                onPress={() => setAuthor(undefined)}
              />
              <Text variant="titleMedium" style={{ flex: 1 }}>
                {author.name} · 作品
              </Text>
            </View>
            <CatalogGrid
              site={site}
              path={author.path}
              search
              select={(book) => {
                setAuthor(undefined);
                if (book.path !== comic.path) selectRelated(book);
              }}
            />
          </SafeAreaView>
        </Modal>
      )}
      {picker && details && (
        <DownloadPicker
          warning={warning}
          site={site}
          book={datedBook}
          sections={details.sections}
          close={() => setPicker(false)}
          manage={manage}
        />
      )}
      {chapter && sequence && (
        <Reader
          key={chapter.path}
          chapter={chapter}
          confirmedFor={details?.confirmedFor}
          book={datedBook}
          subscription={subscription}
          origin={origin}
          offline={
            offline
              ? completed.find((task) => task.chapter.path === chapter.path)
              : undefined
          }
          sequence={
            offline
              ? sequence.filter((entry) =>
                  completed.some((task) => task.chapter.path === entry.path),
                )
              : sequence
          }
          close={() => setChapter(undefined)}
          navigate={navigate}
        />
      )}
    </View>
  );
}
