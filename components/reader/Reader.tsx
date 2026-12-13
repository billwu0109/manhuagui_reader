import { publicPage } from "../../utils/publicPages";
import { useTranslation } from "../../utils/language";
import { localPages, type DownloadTask } from "../../utils/downloads";
import ScreenTransition from "../ScreenTransition";
import SubscriptionButton, {
  type useSubscription,
} from "../SubscriptionButton";
import BackPreview from "../BackPreview";
import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  View,
  BackHandler,
  Animated,
  Easing,
  useWindowDimensions,
  StatusBar,
  StyleSheet,
  AppState,
  ToastAndroid,
  Pressable,
  type ViewProps,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
import { withSiteRegion, readerHeaders } from "../../utils/network";
import { chapterPages } from "../../utils/manifest";
import {
  keysFor,
  preferenceKey,
  readerPreferences,
  readLocal,
  saveProgress,
  defaults,
  type Progress,
  type Preferences,
} from "../../utils/reading";
import PreferencesPanel from "./PreferencesPanel";

type SurfaceEvent = { nativeEvent: { page: number; action: string } };
const Surface = requireNativeView<
  ViewProps & {
    document: string;
    preferences: string;
    command: string;
    controlsVisible: boolean;
    onReaderEvent: (event: SurfaceEvent) => void;
  }
>("ChapterSurface");
const toast = (text: string) => ToastAndroid.show(text, ToastAndroid.SHORT);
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
  subscription,
  offline,
  confirmedFor,
  origin,
  chapter,
  sequence,
  close,
  navigate,
}: {
  offline?: DownloadTask;
  subscription?: ReturnType<typeof useSubscription>;
  book: import("../../utils/catalog").Comic;
  confirmedFor?: string;
  origin: string;
  chapter: Chapter & { start?: number };
  sequence: Chapter[];
  close: () => void;
  navigate: (chapter: Chapter, page?: number) => void;
}) {
  const translate = useTranslation();

  const localFailure = () => toast(translate("无法保存本地记录"));
  const keys = keysFor(book.path);
  const [preferences, setPreferences] = useState(defaults);
  const [position, setPosition] = useState(0);
  const [menu, setMenu] = useState(false);
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [panel, setPanel] = useState<"hidden" | "open" | "closing">("hidden");
  const options = panel !== "hidden";
  const controlsVisible = menu || options;
  const panelProgress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (panel === "hidden") return;
    const opening = panel === "open";
    const animation = Animated.timing(panelProgress, {
      toValue: opening ? 1 : 0,
      duration: opening ? 265 : 195,
      easing: opening ? Easing.out(Easing.cubic) : Easing.in(Easing.quad),
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished && !opening) setPanel("hidden");
    });
    return () => animation.stop();
  }, [panel, panelProgress]);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [document, setDocument] = useState<{ data: string; total: number }>();
  const [command, setCommand] = useState("");
  const [preview, setPreview] = useState<number>();
  const [active, setActive] = useState(AppState.currentState === "active");
  const addedAt = useRef<number>(Date.now());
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
    addedAt: addedAt.current,
  };
  const update = (changes: Partial<Preferences>) => {
    const next = { ...preferences, ...changes };
    setPreferences(next);
    AsyncStorage.setItem(preferenceKey, JSON.stringify(next)).catch(
      localFailure,
    );
  };
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) =>
      setActive(state === "active"),
    );
    return () => listener.remove();
  }, []);
  const back = useCallback(() => {
    if (options) setPanel("closing");
    else if (menu) setMenu(false);
    else close();
  }, [options, menu, close]);
  useEffect(() => {
    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        back();
        return true;
      },
    );
    return () => backHandler.remove();
  }, [back]);
  useEffect(() => {
    const request = new AbortController();
    let disposed = false;
    const timeout = setTimeout(() => request.abort(), 18000);
    setError("");
    async function load() {
      const [pages, saved, settings, last] = await Promise.all([
        offline
          ? Promise.resolve(localPages(offline))
          : publicPage(origin + chapter.path, {
              signal: request.signal,
              headers: readerHeaders,
              credentials: "omit",
            }).then(async (response) => {
              if (!response.ok)
                throw Error(
                  translate("无法加载章节 · HTTP ") + response.status,
                );
              const html = await response.text();
              return withSiteRegion(origin, request.signal, (country) =>
                chapterPages(html, chapter.path, confirmedFor, country),
              );
            }),
        readLocal<Progress | null>("reader.page" + chapter.path, null),
        readerPreferences(),
        readLocal<Progress | null>(keys.last, null),
      ]);
      if (disposed) return;
      const start = Math.max(
        0,
        Math.min(pages.length - 1, chapter.start ?? saved?.page ?? 0),
      );
      addedAt.current = last?.addedAt ?? last?.time ?? Date.now();
      setPreferences({ ...defaults, ...settings });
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
              ? translate("请求超时")
              : reason instanceof SyntaxError
                ? translate("章节格式无法识别")
                : translate(reason.message ?? "") || translate("网络异常"),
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
      toast(
        direction > 0
          ? translate("已经是本组最后一章")
          : translate("已经是本组第一章"),
      );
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
    if (action === "options") setPanel("open");
    if (action === "next") changeChapter(1, true);
    if (action === "previous") changeChapter(-1);
  }
  const label = position + 1 + " / " + total;
  return (
    <Portal>
      <View
        collapsable={false}
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: "#101311", overflow: "hidden" },
        ]}
      >
        <ScreenTransition forward />
        <BackPreview close={back} previewEnabled={!options && !menu} />
        <StatusBar hidden={!controlsVisible} barStyle="light-content" />
        {document ? (
          <Surface
            style={{ flex: 1 }}
            controlsVisible={controlsVisible}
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
                  {translate("重新加载")}
                </Button>
              </>
            ) : (
              <ActivityIndicator color={mint} />
            )}
            <Button textColor={mint} onPress={close}>
              {translate("返回目录")}
            </Button>
          </View>
        )}
        {preferences.warm && (
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { backgroundColor: "#FFAA3026" }]}
          />
        )}
        {document && preferences.display && !controlsVisible && (
          <Indicator label={label} />
        )}
        {document && menu && !options && (
          <>
            <View
              style={[
                bar,
                row,
                {
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  paddingTop: insets.top + bar.paddingVertical,
                  paddingLeft: insets.left + bar.paddingHorizontal,
                  paddingRight: insets.right + bar.paddingHorizontal,
                },
              ]}
            >
              <IconButton
                icon="arrow-left"
                size={30}
                accessibilityLabel={translate("返回目录")}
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
              {subscription ? (
                <SubscriptionButton subscription={subscription} reader />
              ) : (
                <Text style={{ color: mint }}>{translate("离线")}</Text>
              )}
            </View>
            <View
              style={[
                bar,
                {
                  position: "absolute",
                  bottom: 0,
                  left: 0,
                  right: 0,
                  paddingBottom: Math.max(20, insets.bottom + 8),
                  paddingLeft: insets.left + bar.paddingHorizontal,
                  paddingRight: insets.right + bar.paddingHorizontal,
                },
              ]}
            >
              <View style={row}>
                <Button textColor={mint} onPress={() => changeChapter(-1)}>
                  {translate("上一章")}
                </Button>
                <Text style={{ color: "white" }} onPress={() => setMenu(false)}>
                  {preview === undefined ? label : preview + 1 + " / " + total}
                </Text>
                <Button textColor={mint} onPress={() => changeChapter(1)}>
                  {translate("下一章")}
                </Button>
              </View>
              <Slider
                style={{ height: 40 }}
                accessibilityLabel={translate("跳转页码")}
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
                  {translate("上一页")}
                </Button>
                <Button textColor={mint} onPress={() => setPanel("open")}>
                  {translate("阅读设置")}
                </Button>
                <Button textColor="white" onPress={() => send("forward")}>
                  {translate("下一页")}
                </Button>
              </View>
            </View>
          </>
        )}
        {options && (
          <>
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                { opacity: panelProgress, backgroundColor: "#0006" },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={translate("关闭阅读设置")}
                style={StyleSheet.absoluteFill}
                onPress={() => setPanel("closing")}
              />
            </Animated.View>
            <Animated.View
              pointerEvents="box-none"
              style={[
                StyleSheet.absoluteFill,
                {
                  left: insets.left,
                  right: insets.right,
                  top: insets.top,
                  transform: [
                    {
                      translateY: panelProgress.interpolate({
                        inputRange: [0, 1],
                        outputRange: [height, 0],
                      }),
                    },
                  ],
                },
              ]}
            >
              <PreferencesPanel
                preferences={preferences}
                update={update}
                close={() => setPanel("closing")}
              />
            </Animated.View>
          </>
        )}
      </View>
    </Portal>
  );
}
