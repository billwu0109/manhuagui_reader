import { useTranslation } from "../utils/language";
import React, { useEffect, useRef, useState } from "react";
import { Alert, AppState, ToastAndroid } from "react-native";
import { ActivityIndicator, Button } from "react-native-paper";
import { requireNativeModule } from "expo";
import type { Comic } from "../utils/catalog";
import type { Site } from "./Settings";
import Account from "./Account";

type State = "guest" | "expired" | "available" | "subscribed" | "unknown";
const account = requireNativeModule<{
  subscription(site: Site, id: string, desired: boolean | null): Promise<State>;
}>("ManhuaguiAccount");

export function useSubscription({
  site,
  comic,
  changed,
}: {
  site: Site;
  comic: Comic;
  changed: () => void;
}) {
  const translate = useTranslation();

  const [status, setStatus] = useState<State>("unknown");
  const [busy, setBusy] = useState(true);
  const pending = useRef(false);
  async function sync(desired: boolean | null) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    const result = await account
      .subscription(site, comic.path.split("/")[2], desired)
      .catch(() => "unknown" as const);
    setStatus(result);
    if (desired !== null) {
      changed();
      if (result === "unknown")
        Alert.alert(
          translate("网站状态暂未确认"),
          translate("请重新检查订阅状态，避免重复提交。"),
        );
      else if (result === "available" || result === "subscribed") {
        if ((result === "subscribed") === desired)
          ToastAndroid.show(
            desired ? translate("已添加订阅") : translate("已取消订阅"),
            ToastAndroid.SHORT,
          );
        else
          Alert.alert(
            translate("订阅未变更"),
            translate("网站尚未更新，请稍后再试。"),
          );
      }
    }
    setBusy(false);
    pending.current = false;
  }
  useEffect(() => {
    void sync(null);
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") void sync(null);
    });
    return () => listener.remove();
  }, [site, comic.path]);
  function afterLogin() {
    changed();
    void sync(null);
  }
  const subscribed = status === "subscribed";
  function press() {
    if (status === "unknown") void sync(null);
    else if (!subscribed) void sync(true);
    else
      Alert.alert(
        translate("取消订阅？"),
        translate("将从 ") +
          site +
          translate(".manhuagui.com 的书架移除《") +
          comic.title +
          translate("》。本机阅读记录会保留。"),
        [
          { text: translate("保留"), style: "cancel" },
          {
            text: translate("取消订阅"),
            style: "destructive",
            onPress: () => void sync(false),
          },
        ],
      );
  }
  return { site, status, subscribed, busy, press, afterLogin };
}

export default function SubscriptionButton({
  subscription,
  reader = false,
}: {
  subscription: ReturnType<typeof useSubscription>;
  reader?: boolean;
}) {
  const translate = useTranslation();

  const { site, status, subscribed, busy, press, afterLogin } = subscription;
  if (status === "guest" || status === "expired")
    return <Account site={site} afterLogin={afterLogin} />;
  if (reader && busy)
    return (
      <Button
        compact
        textColor="#ABF2D9"
        style={{ minWidth: 92 }}
        accessibilityState={{ busy: true, disabled: true }}
        accessibilityLabel={translate("正在同步订阅")}
        icon={() => <ActivityIndicator size={18} color="#ABF2D9" />}
      >
        {translate("同步中")}
      </Button>
    );
  if (reader)
    return (
      <Button
        mode="text"
        style={{ minWidth: 92 }}
        textColor="#ABF2D9"
        compact
        accessibilityLabel={
          status === "unknown"
            ? translate("重新检查订阅")
            : subscribed
              ? translate("取消订阅")
              : translate("添加订阅")
        }
        icon={
          status === "unknown"
            ? "refresh"
            : subscribed
              ? "bookmark-check"
              : "bookmark-plus-outline"
        }
        onPress={press}
      >
        {status === "unknown"
          ? translate("重试")
          : subscribed
            ? translate("已订阅")
            : translate("订阅")}
      </Button>
    );
  return (
    <Button
      mode={subscribed ? "outlined" : "contained-tonal"}
      icon={
        subscribed
          ? "bookmark-check"
          : status === "unknown"
            ? "refresh"
            : "bookmark-plus-outline"
      }
      disabled={busy}
      loading={busy}
      onPress={press}
    >
      {busy
        ? translate("正在核对订阅")
        : subscribed
          ? translate("取消订阅")
          : status === "unknown"
            ? translate("重新检查订阅")
            : translate("添加订阅")}
    </Button>
  );
}
