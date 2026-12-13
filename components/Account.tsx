import { useTranslation } from "../utils/language";
import { useTheme } from "react-native-paper";
import React, { useState, useEffect, useRef } from "react";
import { requireNativeModule } from "expo";
import {
  Image,
  Modal,
  ScrollView,
  View,
  Keyboard,
  ToastAndroid,
} from "react-native";
import {
  Button,
  Checkbox,
  Avatar,
  Text,
  TextInput,
  ActivityIndicator,
} from "react-native-paper";
import { readerHeaders } from "../utils/network";
import type { Site } from "./Settings";

type Status =
  | "guest"
  | "active"
  | "expired"
  | "temporary"
  | "unknown"
  | "verification"
  | "rejected";
const account = requireNativeModule<{
  profile(site: Site): Promise<string>;
  login(
    site: Site,
    username: string,
    password: string,
    remember: boolean,
  ): Promise<Status>;
  logout(site: Site): Promise<Status>;
}>("ManhuaguiAccount");

type Member = { username: string; avatar: string };
function Identity({ member }: { member: Member }) {
  const translate = useTranslation();

  const { colors } = useTheme();
  const [broken, setBroken] = useState(false);
  return (
    <View style={{ alignItems: "center", gap: 10 }}>
      {member.avatar && !broken ? (
        <Image
          style={{
            width: 72,
            height: 72,
            borderRadius: 36,
            backgroundColor: colors.secondaryContainer,
          }}
          source={{ uri: member.avatar, headers: readerHeaders }}
          onError={() => setBroken(true)}
        />
      ) : (
        <Avatar.Icon size={72} icon="account" />
      )}
      <Text variant="titleLarge" style={{ fontWeight: "700" }}>
        {member.username || translate("已登录")}
      </Text>
    </View>
  );
}
export default function Account({
  site,
  afterLogin,
  actionLabel,
}: {
  site: Site;
  actionLabel?: string;
  afterLogin?: () => void;
}) {
  const translate = useTranslation();

  const { colors } = useTheme();
  const messages = {
    expired: translate("登录已过期，请重新登录。"),
    rejected: translate("网站未接受登录，请检查账号和密码。请勿频繁尝试。"),
    verification: translate("网站要求额外验证，请先在网站检查账号状态。"),
    unknown: translate("暂时无法确认登录状态。请检查网络，稍后重试。"),
    temporary: translate(
      "已登录，但无法保存登录状态。关闭应用后可能需要重新登录。",
    ),
    active: "",
    guest: "",
  };

  const [member, setMember] = useState<Member>();
  useEffect(() => {
    if (!afterLogin) void run("status");
  }, []);
  const [open, setOpen] = useState(false);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>("guest");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const signedIn = status === "active" || status === "temporary";
  function clearForm() {
    setPassword("");
    setUsername("");
    setRemember(false);
  }
  async function run(action: "status" | "login" | "logout") {
    if (pending.current) return;
    pending.current = true;
    Keyboard.dismiss();
    setBusy(true);
    setPassword("");
    try {
      let result: Status =
        action === "login"
          ? await account.login(site, username.trim(), password, remember)
          : action === "logout"
            ? await account.logout(site)
            : "active";
      if (
        action === "login" &&
        (result === "active" || result === "temporary")
      ) {
        clearForm();
        setOpen(false);
        ToastAndroid.show(translate("登录成功"), ToastAndroid.SHORT);
        if (afterLogin) {
          afterLogin();
          return;
        }
      }
      setMember(undefined);
      if (result === "active" || result === "temporary") {
        const response = await account.profile(site);
        if (response.startsWith("{")) setMember(JSON.parse(response));
        else result = response as Status;
      }
      setStatus(result);
      if (result === "active" || result === "temporary" || result === "guest")
        clearForm();
    } catch {
      setMember(undefined);
      setStatus("unknown");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  function close() {
    if (!busy) {
      clearForm();
      setOpen(false);
      if (signedIn) afterLogin?.();
    }
  }
  return (
    <>
      {!afterLogin && (
        <>
          {member ? (
            <Identity key={member.avatar} member={member} />
          ) : busy ? (
            <ActivityIndicator />
          ) : (
            <>
              <Avatar.Icon size={72} icon="account-outline" />
              <Text variant="titleMedium">
                {status === "unknown"
                  ? translate("账号状态待确认")
                  : translate("未登录")}
              </Text>
            </>
          )}
        </>
      )}
      <Button
        disabled={busy}
        mode="contained"
        icon="account-circle-outline"
        onPress={() => {
          setOpen(true);
          void run("status");
        }}
      >
        {afterLogin
          ? (actionLabel ?? translate("登录后订阅"))
          : translate("漫画柜账号")}
      </Button>
      {open && (
        <Modal transparent animationType="fade" onRequestClose={close}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            style={{ backgroundColor: "#0D211D66" }}
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: "center",
              alignItems: "center",
              padding: 20,
            }}
          >
            <View
              style={{
                width: "100%",
                maxWidth: 420,
                padding: 22,
                gap: 12,
                borderRadius: 28,
                backgroundColor: colors.background,
              }}
            >
              <Text variant="headlineSmall">
                {signedIn ? translate("我的账号") : translate("登录漫画柜")}
              </Text>
              <Text style={{ color: colors.primary }}>
                https://{site}.manhuagui.com
              </Text>
              {busy ? (
                <ActivityIndicator />
              ) : (
                <>
                  {member && <Identity key={member.avatar} member={member} />}
                  {!!messages[status] && (
                    <Text
                      accessibilityLiveRegion="polite"
                      style={{
                        color: signedIn ? colors.primary : colors.error,
                      }}
                    >
                      {messages[status]}
                    </Text>
                  )}
                  {signedIn || status === "unknown" ? (
                    <>
                      {status === "unknown" && (
                        <Button mode="contained" onPress={() => run("status")}>
                          {translate("重新检查")}
                        </Button>
                      )}
                      <Button mode="outlined" onPress={() => run("logout")}>
                        {signedIn
                          ? translate("退出此站登录")
                          : translate("清除此站登录状态")}
                      </Button>
                    </>
                  ) : (
                    <>
                      <TextInput
                        mode="outlined"
                        label={translate("用户名或邮箱")}
                        autoCapitalize="none"
                        autoCorrect={false}
                        autoComplete="username"
                        value={username}
                        onChangeText={setUsername}
                      />
                      <TextInput
                        mode="outlined"
                        label={translate("密码")}
                        secureTextEntry
                        autoCapitalize="none"
                        autoCorrect={false}
                        autoComplete="current-password"
                        value={password}
                        onChangeText={setPassword}
                      />
                      <Checkbox.Item
                        label={translate("记住登录")}
                        position="leading"
                        style={{ paddingHorizontal: 0 }}
                        labelStyle={{ textAlign: "left" }}
                        status={remember ? "checked" : "unchecked"}
                        onPress={() => setRemember(!remember)}
                      />
                      <Text variant="bodySmall">
                        {translate(
                          "设备直接连接当前站点。应用不保存密码。勾选后会在本机加密保存登录会话。",
                        )}
                      </Text>
                      <Button
                        mode="contained"
                        disabled={!username.trim() || !password}
                        onPress={() => run("login")}
                      >
                        {translate("登录")}
                      </Button>
                    </>
                  )}
                  <Button onPress={close}>
                    {signedIn ? translate("完成") : translate("取消")}
                  </Button>
                </>
              )}
            </View>
          </ScrollView>
        </Modal>
      )}
    </>
  );
}
