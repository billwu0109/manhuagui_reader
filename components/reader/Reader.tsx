import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  View,
  BackHandler,
  StatusBar,
  StyleSheet,
  AppState,
  ToastAndroid,
  Pressable,
  type ViewProps,
} from "react-native";
import { requireNativeView } from "expo";
import { useBatteryLevel } from "expo-battery";
import {
  Text,
  Button,
  Portal,
  IconButton,
  ActivityIndicator,
} from "react-native-paper";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Slider from "@react-native-community/slider";
import type { Chapter } from "../../utils/chapters";
import { readerHeaders } from "../../utils/network";
import { chapterPages } from "../../utils/manifest";
import {
  keysFor,
  readLocal,
  saveProgress,
  defaults,
  type Progress,
  type Bookmarks,
  type Preferences,
} from "../../utils/reading";
import PreferencesPanel from "./PreferencesPanel";

type SurfaceEvent = { nativeEvent: { page: number; action: string } };
const Surface = requireNativeView<
  ViewProps & {
    document: string;
    preferences: string;
    command: string;
    onReaderEvent: (event: SurfaceEvent) => void;
  }
>("ChapterSurface");
const toast = (text: string) => ToastAndroid.show(text, ToastAndroid.SHORT);
const localFailure = () => toast("无法保存本地记录");
const bar = {
  backgroundColor: "#10241FF2",
  paddingHorizontal: 10,
  paddingVertical: 10,
};
const row = {
  flexDirection: "row" as const,
  alignItems: "center" as const,
  justifyContent: "space-between" as const,
};
const mint = "#ABF2D9";

function Indicator({ label }: { label: string }) {
  const battery = useBatteryLevel();
  const [time, setTime] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);
  return (
    <Text
      pointerEvents="none"
      style={{
        position: "absolute",
        right: 10,
        bottom: 10,
        paddingHorizontal: 10,
        paddingVertical: 4,
        backgroundColor: "#081512BA",
        borderRadius: 18,
        color: "#F2FAF6",
        fontSize: 12,
      }}
    >
      {label}　{String(time.getHours()).padStart(2, "0")}:
      {String(time.getMinutes()).padStart(2, "0")}
      {battery >= 0 ? "　" + Math.round(battery * 100) + "%" : ""}
    </Text>
  );
}

export default function Reader({
  book,
  confirmedFor,
  origin,
  chapter,
  sequence,
  close,
  navigate,
}: {
  book: string;
  confirmedFor?: string;
  origin: string;
  chapter: Chapter & { start?: number };
  sequence: Chapter[];
  close: () => void;
  navigate: (chapter: Chapter, page?: number) => void;
}) {
  const keys = keysFor(book);
  const [preferences, setPreferences] = useState(defaults);
  const [bookmarks, setBookmarks] = useState<Bookmarks>({});
  const [position, setPosition] = useState(0);
  const [menu, setMenu] = useState(false);
  const [options, setOptions] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [document, setDocument] = useState<{ data: string; total: number }>();
  const [command, setCommand] = useState("");
  const [preview, setPreview] = useState<number>();
  const [active, setActive] = useState(AppState.currentState === "active");
  const serial = useRef(0);
  const send = useCallback(
    (action: string, page?: number) =>
      setCommand(JSON.stringify({ action, page, serial: ++serial.current })),
    [],
  );
  const index = sequence.findIndex((item) => item.path === chapter.path);
  const total = document?.total ?? 0;
  const progress = {
    path: chapter.path,
    title: chapter.title,
    page: position,
    total,
    time: Date.now(),
  };
  const bookmarkKey = chapter.path + "#" + position;
  const update = (changes: Partial<Preferences>) => {
    const next = { ...preferences, ...changes };
    setPreferences(next);
    AsyncStorage.setItem(keys.preferences, JSON.stringify(next)).catch(
      localFailure,
    );
  };
  function toggleBookmark(entry: Progress) {
    const key = entry.path + "#" + entry.page;
    const next = { ...bookmarks };
    if (next[key]) delete next[key];
    else next[key] = entry;
    setBookmarks(next);
    AsyncStorage.setItem(keys.bookmarks, JSON.stringify(next)).catch(
      localFailure,
    );
  }
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) =>
      setActive(state === "active"),
    );
    return () => listener.remove();
  }, []);
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (options) setOptions(false);
        else if (menu) setMenu(false);
        else close();
        return true;
      },
    );
    return () => subscription.remove();
  }, [options, menu, close]);
  useEffect(() => {
    const request = new AbortController();
    let disposed = false;
    const timeout = setTimeout(() => request.abort(), 18000);
    setError("");
    async function load() {
      const [response, saved, settings, marks] = await Promise.all([
        fetch(origin + chapter.path, {
          signal: request.signal,
          headers: readerHeaders,
          credentials: "omit",
        }),
        readLocal<Progress | null>("reader.page" + chapter.path, null),
        readLocal(keys.preferences, defaults),
        readLocal<Bookmarks>(keys.bookmarks, {}),
      ]);
      if (!response.ok) throw Error("无法加载章节 · HTTP " + response.status);
      const pages = chapterPages(
        await response.text(),
        chapter.path,
        confirmedFor,
      );
      if (disposed) return;
      const start = Math.max(
        0,
        Math.min(pages.length - 1, chapter.start ?? saved?.page ?? 0),
      );
      setPreferences({ ...defaults, ...settings });
      setBookmarks(marks);
      setPosition(start);
      setDocument({
        total: pages.length,
        data: JSON.stringify({
          pages,
          start,
          origin,
          agent: readerHeaders["User-Agent"],
        }),
      });
    }
    load()
      .catch((reason) => {
        if (!disposed)
          setError(
            request.signal.aborted
              ? "请求超时"
              : reason instanceof SyntaxError
                ? "章节格式无法识别"
                : reason.message || "网络异常",
          );
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      disposed = true;
      request.abort();
      clearTimeout(timeout);
    };
  }, [origin, chapter.path, attempt, confirmedFor]);
  useEffect(() => {
    if (total) saveProgress(book, progress).catch(localFailure);
  }, [position, total]);
  useEffect(() => {
    if (!active || !total || !preferences.automatic || menu || options) return;
    const timer = setTimeout(
      () => send("forward"),
      preferences.automatic * 1000,
    );
    return () => clearTimeout(timer);
  }, [active, total, preferences.automatic, menu, options, position, send]);
  function changeChapter(direction: number, automatic = false) {
    const target = sequence[index + direction];
    if (!target) {
      toast(direction > 0 ? "已经是本组最后一章" : "已经是本组第一章");
      setMenu(true);
      return;
    }
    if (automatic && !preferences.next) {
      setMenu(true);
      return;
    }
    navigate(target, direction > 0 ? 0 : undefined);
  }
  function receive({ nativeEvent: { action, page } }: SurfaceEvent) {
    if (action === "position") setPosition(page);
    if (action === "menu") setMenu((current) => !current);
    if (action === "options") setOptions(true);
    if (action === "next") changeChapter(1, true);
    if (action === "previous") changeChapter(-1);
  }
  const label = position + 1 + " / " + total;
  return (
    <Portal>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: "#101311" }]}>
        <StatusBar hidden />
        {document ? (
          <Surface
            style={{ flex: 1 }}
            document={document.data}
            preferences={JSON.stringify(preferences)}
            command={command}
            onReaderEvent={receive}
          />
        ) : (
          <View
            style={{
              flex: 1,
              alignItems: "center",
              justifyContent: "center",
              gap: 20,
              paddingHorizontal: 20,
            }}
          >
            <Text variant="titleMedium" style={{ color: "white" }}>
              {chapter.title}
            </Text>
            {error ? (
              <>
                <Text style={{ color: "white" }}>{error}</Text>
                <Button
                  mode="contained"
                  onPress={() => setAttempt(attempt + 1)}
                >
                  重新加载
                </Button>
              </>
            ) : (
              <ActivityIndicator color={mint} />
            )}
            <Button textColor={mint} onPress={close}>
              返回目录
            </Button>
          </View>
        )}
        {preferences.warm && (
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { backgroundColor: "#FFAA3026" }]}
          />
        )}
        {document && preferences.display && !menu && (
          <Indicator label={label} />
        )}
        {document && menu && (
          <>
            <View
              style={[
                bar,
                row,
                { position: "absolute", top: 0, left: 0, right: 0 },
              ]}
            >
              <IconButton
                icon="arrow-left"
                accessibilityLabel="返回目录"
                iconColor="white"
                onPress={close}
              />
              <Text
                numberOfLines={1}
                variant="titleMedium"
                style={{ color: "white", flex: 1 }}
              >
                {chapter.title}
              </Text>
              <IconButton
                icon={bookmarks[bookmarkKey] ? "bookmark" : "bookmark-outline"}
                accessibilityLabel="切换书签"
                iconColor={mint}
                onPress={() => toggleBookmark(progress)}
              />
              <IconButton
                icon="tune"
                accessibilityLabel="阅读设置"
                iconColor={mint}
                onPress={() => setOptions(true)}
              />
            </View>
            <View
              style={[
                bar,
                {
                  position: "absolute",
                  bottom: 0,
                  left: 0,
                  right: 0,
                  paddingBottom: 20,
                },
              ]}
            >
              <View style={row}>
                <Button textColor={mint} onPress={() => changeChapter(-1)}>
                  上一章
                </Button>
                <Text style={{ color: "white" }} onPress={() => setMenu(false)}>
                  {preview === undefined ? label : preview + 1 + " / " + total}
                </Text>
                <Button textColor={mint} onPress={() => changeChapter(1)}>
                  下一章
                </Button>
              </View>
              <Slider
                style={{ height: 40 }}
                accessibilityLabel="跳转页码"
                minimumValue={0}
                maximumValue={Math.max(0, total - 1)}
                disabled={total === 1}
                step={1}
                value={position}
                inverted={preferences.mode === "rtl"}
                onValueChange={setPreview}
                onSlidingComplete={(value) => {
                  send("go", value);
                  setPreview(undefined);
                }}
                minimumTrackTintColor={mint}
                maximumTrackTintColor="#75918A"
                thumbTintColor={mint}
              />
              <View style={row}>
                <Button textColor="white" onPress={() => send("back")}>
                  上一页
                </Button>
                <Button textColor={mint} onPress={() => setOptions(true)}>
                  阅读设置
                </Button>
                <Button textColor="white" onPress={() => send("forward")}>
                  下一页
                </Button>
              </View>
            </View>
          </>
        )}
        {options && (
          <>
            <Pressable
              style={[StyleSheet.absoluteFill, { backgroundColor: "#0006" }]}
              onPress={() => setOptions(false)}
            />
            <PreferencesPanel
              preferences={preferences}
              update={update}
              close={() => setOptions(false)}
              bookmarks={bookmarks}
              remove={toggleBookmark}
              visit={(entry) => {
                const target = sequence.find(
                  (value) => value.path === entry.path,
                );
                if (entry.path === chapter.path) send("go", entry.page);
                else navigate(target ?? entry, entry.page);
                setOptions(false);
                setMenu(false);
              }}
            />
          </>
        )}
      </View>
    </Portal>
  );
}
