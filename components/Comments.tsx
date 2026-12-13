import { publicPage } from "../utils/publicPages";
import { useTranslation } from "../utils/language";
import { reactToBook } from "../utils/reactions";
import { useTheme } from "react-native-paper";
import React, { useState, useRef, useEffect } from "react";
import {
  Modal,
  View,
  FlatList,
  Alert,
  ToastAndroid,
  Keyboard,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Text,
  IconButton,
  Button,
  ActivityIndicator,
  TextInput,
  SegmentedButtons,
} from "react-native-paper";
import { requireNativeModule } from "expo";
import {
  parseComments,
  type CommentEntry,
  type Discussion,
} from "../utils/comments";
import { readerHeaders } from "../utils/network";
import type { useSubscription } from "./SubscriptionButton";
import Account from "./Account";

const account = requireNativeModule<{
  postComment(
    site: string,
    id: string,
    content: string,
    parent: string,
  ): Promise<string>;
}>("ManhuaguiAccount");
export default function Comments({
  id,
  subscription,
  close,
  visible,
  expand,
}: {
  id: string;
  subscription: ReturnType<typeof useSubscription>;
  close: () => void;
  visible: boolean;
  expand: () => void;
}) {
  const translate = useTranslation();

  const { colors } = useTheme();
  const { site, status, afterLogin } = subscription;
  const [sort, setSort] = useState("hot");
  const [page, setPage] = useState(1);
  const [revision, refresh] = useState(0);
  const [total, setTotal] = useState<number>();
  const [threads, setThreads] = useState<Discussion[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState("");
  const [reply, setReply] = useState<CommentEntry>();
  const [posting, setPosting] = useState(false);
  const pending = useRef(false);

  const [liked, setLiked] = useState(new Map<string, number>());
  const [liking, setLiking] = useState("");
  const likePending = useRef(false);
  async function like(entry: CommentEntry) {
    if (likePending.current || liked.has(entry.id)) return;
    likePending.current = true;
    setLiking(entry.id);
    try {
      await reactToBook(site, id, entry.id, 0);
      setLiked((previous) => new Map(previous).set(entry.id, entry.likes + 1));
    } catch (error) {
      Alert.alert(
        translate("点赞未确认"),
        error instanceof Error
          ? translate(error.message)
          : translate("请稍后查看"),
      );
    } finally {
      likePending.current = false;
      setLiking("");
    }
  }
  const signedIn = status === "available" || status === "subscribed";
  function reset(value: string) {
    setSort(value);
    setPage(1);
    setThreads([]);
    setTotal(undefined);
    setLoading(true);
    refresh((n) => n + 1);
  }
  useEffect(() => {
    const request = new AbortController();
    let disposed = false;
    const timer = setTimeout(() => request.abort(), 16000);
    setFailed(false);
    setLoading(true);
    publicPage(
      "https://" +
        site +
        ".manhuagui.com/tools/submit_ajax.ashx?action=comment_list&book_id=" +
        id +
        "&page_index=" +
        page +
        (sort === "hot" ? "&hot=1" : ""),
      { headers: readerHeaders, credentials: "omit", signal: request.signal },
    )
      .then(async (response) => {
        if (!response.ok) throw Error();
        return parseComments(await response.json());
      })
      .then((result) => {
        if (disposed) return;
        setTotal(
          result.threads.length
            ? result.total
            : page === 1
              ? 0
              : threads.length,
        );
        setThreads((previous) => [
          ...new Map(
            [...previous, ...result.threads].map((thread) => [
              thread.entry.id,
              thread,
            ]),
          ).values(),
        ]);
      })
      .catch(() => {
        if (!disposed) setFailed(true);
      })
      .finally(() => {
        clearTimeout(timer);
        if (!disposed) setLoading(false);
      });
    return () => {
      disposed = true;
      request.abort();
      clearTimeout(timer);
    };
  }, [site, id, page, sort, revision]);
  async function publish() {
    if (pending.current || !draft.trim() || !signedIn) return;
    pending.current = true;
    setPosting(true);
    Keyboard.dismiss();
    try {
      const response = await account.postComment(
        site,
        id,
        encodeURIComponent(draft.trim()),
        reply?.id ?? "0",
      );
      if (response === "guest" || response === "expired") {
        afterLogin();
        Alert.alert(translate("请重新登录"), translate("评论草稿已保留。"));
        return;
      }
      const result = JSON.parse(response);
      if (Number(result.status) !== 1) {
        Alert.alert(
          translate("未能发表"),
          result.msg || translate("请检查网站提示"),
        );
        return;
      }
      setDraft("");
      setReply(undefined);
      ToastAndroid.show(result.msg || translate("已发表"), ToastAndroid.LONG);
      reset("latest");
    } catch {
      Alert.alert(
        translate("无法确认发表结果"),
        translate("请先刷新最新评论，避免重复发表。"),
      );
    } finally {
      pending.current = false;
      setPosting(false);
    }
  }
  function leave() {
    if (posting) return;
    if (!draft.trim()) {
      setReply(undefined);
      setDraft("");
      return close();
    }
    Alert.alert(translate("丢弃评论草稿？"), undefined, [
      { text: translate("继续编辑") },
      {
        text: translate("丢弃"),
        onPress: () => {
          setDraft("");
          setReply(undefined);
          close();
        },
      },
    ]);
  }
  const tabs = (
    <SegmentedButtons
      value={sort}
      onValueChange={reset}
      buttons={[
        { value: "latest", label: translate("最新") },
        { value: "hot", label: translate("热门") },
      ]}
    />
  );
  const card = ({ entry, quotes }: Discussion, full: boolean) => (
    <View
      key={entry.id}
      style={{
        padding: 12,
        backgroundColor: colors.surface,
        borderRadius: 16,
        marginTop: 10,
        gap: 6,
      }}
    >
      <Text style={{ color: colors.primary, fontWeight: "700" }}>
        {entry.author}
      </Text>
      {(full ? quotes : quotes.slice(-1)).map((quote, index) => (
        <Text
          key={index}
          numberOfLines={full ? undefined : 3}
          style={{
            backgroundColor: colors.tertiaryContainer,
            padding: 8,
            borderRadius: 8,
          }}
        >
          {quote.author} · {quote.message}
        </Text>
      ))}
      <Text selectable numberOfLines={full ? undefined : 5} variant="bodyLarge">
        {entry.message}
      </Text>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Text
          style={{ flex: 1, color: colors.onSurfaceVariant }}
          variant="bodySmall"
        >
          {entry.time}
        </Text>
        <Button
          compact
          icon={liked.has(entry.id) ? "thumb-up" : "thumb-up-outline"}
          accessibilityLabel={translate("点赞 ") + entry.author}
          loading={liking === entry.id}
          onPress={() => like(entry)}
        >
          {Math.max(entry.likes, liked.get(entry.id) ?? 0)}
        </Button>
        {signedIn && (
          <Button
            disabled={posting}
            compact
            onPress={() => {
              setReply(entry);
              expand();
            }}
          >
            {translate("回复")}
          </Button>
        )}
      </View>
    </View>
  );
  return (
    <>
      <View style={{ gap: 8, paddingBottom: 16 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Text variant="titleMedium">
            {translate("评论")} {total ?? ""}
          </Text>
          <Button icon="pencil-outline" onPress={expand}>
            {translate("写评论")}
          </Button>
        </View>
        {tabs}
        {threads.slice(0, 3).map((item) => card(item, false))}
        {loading ? (
          <ActivityIndicator />
        ) : failed ? (
          <Button onPress={() => reset(sort)}>
            {translate("评论加载失败，重试")}
          </Button>
        ) : !threads.length ? (
          <Text>{translate("暂无评论")}</Text>
        ) : null}
        <Button mode="outlined" onPress={expand}>
          {translate("查看全部评论")}
        </Button>
      </View>
      {visible && (
        <Modal visible animationType="slide" onRequestClose={leave}>
          <SafeAreaView
            style={{
              flex: 1,
              backgroundColor: colors.background,
              paddingHorizontal: 14,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <IconButton
                icon="arrow-left"
                size={30}
                onPress={leave}
                accessibilityLabel={translate("关闭评论")}
              />
              <Text variant="titleLarge" style={{ flex: 1 }}>
                {translate("评论")} {total ?? ""}
              </Text>
              <IconButton
                icon="refresh"
                onPress={() => reset(sort)}
                disabled={loading}
                accessibilityLabel={translate("刷新评论")}
              />
            </View>
            {tabs}
            <FlatList
              style={{ flex: 1 }}
              data={threads}
              keyExtractor={(item) => item.entry.id}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => card(item, true)}
              ListFooterComponent={
                loading ? (
                  <ActivityIndicator style={{ margin: 20 }} />
                ) : failed ? (
                  <Button onPress={() => refresh((n) => n + 1)}>
                    {translate("加载失败，点击重试")}
                  </Button>
                ) : !threads.length ? (
                  <Text style={{ textAlign: "center", padding: 25 }}>
                    {translate("暂无评论")}
                  </Text>
                ) : undefined
              }
              onEndReachedThreshold={0.4}
              onEndReached={() => {
                if (!loading && !failed && page * 30 < (total ?? 0)) {
                  setLoading(true);
                  setPage(page + 1);
                }
              }}
            />
            <View style={{ paddingVertical: 8 }}>
              {signedIn ? (
                <>
                  {reply && (
                    <Button
                      disabled={posting}
                      icon="close"
                      onPress={() => setReply(undefined)}
                    >
                      {translate("回复")} {reply.author}{" "}
                      {translate("· 取消回复")}
                    </Button>
                  )}
                  <TextInput
                    key={reply?.id ?? "main"}
                    autoFocus={!!reply}
                    mode="outlined"
                    placeholder={translate("写下公开评论")}
                    multiline
                    maxLength={1000}
                    value={draft}
                    disabled={posting}
                    onChangeText={setDraft}
                    style={{ maxHeight: 125 }}
                  />
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      marginTop: 6,
                    }}
                  >
                    <Text>{draft.length} / 1000</Text>
                    <Button
                      mode="contained"
                      loading={posting}
                      disabled={!draft.trim() || posting}
                      onPress={() =>
                        Alert.alert(
                          translate("公开发表到漫画柜？"),
                          draft.trim(),
                          [
                            { text: translate("取消") },
                            { text: translate("发表"), onPress: publish },
                          ],
                        )
                      }
                    >
                      {translate("发表")}
                    </Button>
                  </View>
                </>
              ) : status === "unknown" ? (
                <Button
                  loading={subscription.busy}
                  onPress={subscription.press}
                >
                  {translate("检查登录状态")}
                </Button>
              ) : (
                <Account
                  site={site}
                  afterLogin={afterLogin}
                  actionLabel={translate("登录后发表评论")}
                />
              )}
            </View>
          </SafeAreaView>
        </Modal>
      )}
    </>
  );
}
