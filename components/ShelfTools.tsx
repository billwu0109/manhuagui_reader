import React, { useEffect, useState } from "react";
import { Alert, FlatList, Modal, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Button,
  Checkbox,
  IconButton,
  List,
  Text,
  TextInput,
  useTheme,
} from "react-native-paper";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTranslation } from "../utils/language";
import {
  emptyOrganization,
  organizeBooks,
  readOrganization,
  renameGroup,
  shelfItems,
  type Organization,
} from "../utils/shelf";
import type { Comic } from "../utils/catalog";

export function useShelfTools<T>(
  scope: string,
  items: T[],
  book: (item: T) => Comic,
  remove: (
    paths: string[],
    shouldStop: (completed: number) => boolean,
  ) => Promise<string[]>,
  loadMore?: () => void,
) {
  const translate = useTranslation();
  const { colors } = useTheme();
  const key = "preferences.organization." + scope;
  const [loaded, setLoaded] = useState("");
  const [data, setData] = useState(emptyOrganization);
  const [filter, setFilter] = useState<string | null>(null);
  const [page, setPage] = useState<"groups" | "batch" | "move" | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [editing, setEditing] = useState("");
  const [name, setName] = useState("");
  const stopRequested = React.useRef(false);
  const [completed, setCompleted] = useState<number>();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let current = true;
    setPage(null);
    setFilter(null);
    setData(emptyOrganization);
    setLoaded("");
    if (scope)
      AsyncStorage.getItem(key)
        .then(readOrganization)
        .then((value) => {
          if (current) {
            setData(value);
            setLoaded(key);
          }
        })
        .catch(() => {
          if (current) Alert.alert(translate("无法读取书架分组"));
        });
    return () => {
      current = false;
    };
  }, [key]);
  const ready = loaded === key;
  const path = (item: T) => book(item).path;
  const visible = shelfItems(items, path, data, filter);
  const pins = new Set(data.pinned);
  const chosen = new Set(selected);
  const allPinned = selected.every((id) => pins.has(id));
  const row = {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
  } as const;
  function edit(value = "") {
    setName(value);
    setEditing(value);
  }
  function close() {
    if (!busy) {
      setPage(page === "move" ? "batch" : null);
      edit();
    }
  }
  async function persist(value: Organization, done: () => void) {
    setBusy(true);
    try {
      await AsyncStorage.setItem(key, JSON.stringify(value));
      setData(value);
      done();
    } catch {
      Alert.alert(translate("分组或置顶保存失败"));
    } finally {
      setBusy(false);
    }
  }
  function changeGroup(from: string, to: string) {
    void persist(renameGroup(data, from, to), () => {
      if (from && from === filter) setFilter(to || null);
      edit();
    });
  }
  function organize(action: "pin" | "unpin" | "move", group = "") {
    void persist(organizeBooks(data, selected, action, group), () =>
      setPage(null),
    );
  }
  async function removeSelected() {
    setBusy(true);
    try {
      stopRequested.current = false;
      if (!history) setCompleted(0);
      const removed = await remove(selected, (count) => {
        setCompleted(count);
        return stopRequested.current;
      });
      if (!stopRequested.current && removed.length !== selected.length)
        Alert.alert(translate("操作未全部完成，请刷新后重试"));
      await persist(organizeBooks(data, removed, "remove"), () =>
        setPage(null),
      );
    } catch {
      Alert.alert(translate("删除失败"), translate("请稍后重试"));
    } finally {
      setBusy(false);
      setCompleted(undefined);
      setPage(null);
    }
  }
  const history = scope === "history";
  const destructive = history ? translate("删除记录") : translate("取消订阅");
  function confirm() {
    Alert.alert(
      destructive + " · " + selected.length,
      history
        ? translate("删除所选漫画的本机页码和已读标记，保留下载和订阅。")
        : translate("将逐部取消网站订阅，保留下载和本机阅读记录。"),
      [
        { text: translate("取消"), style: "cancel" },
        { text: destructive, style: "destructive", onPress: removeSelected },
      ],
    );
  }
  function open(id?: string) {
    edit();
    setSelected(id ? [id] : []);
    setPage("batch");
  }
  const groupName = (group: string | null) =>
    group === null ? translate("全部") : group || translate("未分组");
  const value = name.trim();
  const unavailable =
    busy ||
    !value ||
    data.groups.includes(value) ||
    ["全部", "未分组", "未分組"].includes(value);
  const paths = new Set(items.map(path));
  const missing =
    filter === null
      ? data.pinned.some((id) => !paths.has(id))
      : !!filter &&
        Object.entries(data.membership).some(
          ([id, group]) => filter === group && !paths.has(id),
        );
  const controls = ready ? (
    <View style={row}>
      <Button
        compact
        icon="folder-outline"
        style={{ maxWidth: 145 }}
        onPress={() => setPage("groups")}
      >
        {groupName(filter)}
      </Button>
      <IconButton
        style={{ margin: 0 }}
        icon="playlist-edit"
        accessibilityLabel={translate("批量管理")}
        disabled={!visible.length}
        onPress={() => open()}
      />
      {page && (
        <Modal visible animationType="slide" onRequestClose={close}>
          <SafeAreaView
            style={{
              flex: 1,
              paddingHorizontal: 16,
              backgroundColor: colors.background,
            }}
          >
            <View style={row}>
              <IconButton
                icon={page === "move" ? "arrow-left" : "close"}
                size={28}
                disabled={busy}
                accessibilityLabel={translate("返回")}
                onPress={close}
              />
              <Text variant="titleLarge">
                {page === "batch"
                  ? translate("批量管理")
                  : page === "groups"
                    ? translate("管理分组")
                    : translate("移动到分组")}
              </Text>
            </View>
            {page === "batch" ? (
              <>
                <View style={{ ...row, justifyContent: "space-between" }}>
                  <Text>
                    {translate("已选 ")}
                    {selected.length} / {visible.length}
                  </Text>
                  <Button
                    disabled={busy}
                    onPress={() =>
                      setSelected(
                        selected.length === visible.length
                          ? []
                          : visible.map(path),
                      )
                    }
                  >
                    {selected.length === visible.length
                      ? translate("取消全选")
                      : translate("全选已加载")}
                  </Button>
                </View>
                <FlatList
                  style={{ flex: 1 }}
                  data={visible}
                  keyExtractor={path}
                  onEndReached={busy ? undefined : loadMore}
                  renderItem={({ item }) => {
                    const id = path(item);
                    return (
                      <Checkbox.Item
                        disabled={busy}
                        position="leading"
                        label={[
                          pins.has(id) ? translate("置顶") : "",
                          book(item).title,
                          data.membership[id],
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                        labelStyle={{ textAlign: "left" }}
                        status={chosen.has(id) ? "checked" : "unchecked"}
                        onPress={() =>
                          setSelected(
                            chosen.has(id)
                              ? selected.filter((x) => x !== id)
                              : [...selected, id],
                          )
                        }
                      />
                    );
                  }}
                />
                {completed !== undefined ? (
                  <View
                    style={{
                      ...row,
                      justifyContent: "space-around",
                      paddingVertical: 10,
                    }}
                  >
                    <Text>
                      {translate("已取消订阅 ")}
                      {completed} / {selected.length}
                    </Text>
                    <Button
                      onPress={() => {
                        stopRequested.current = true;
                      }}
                    >
                      {translate("停止后续操作")}
                    </Button>
                  </View>
                ) : (
                  <View
                    style={{
                      ...row,
                      justifyContent: "space-around",
                      paddingVertical: 10,
                    }}
                  >
                    <Button
                      compact
                      disabled={busy || !selected.length}
                      onPress={() => organize(allPinned ? "unpin" : "pin")}
                    >
                      {selected.length && allPinned
                        ? translate("取消置顶")
                        : translate("置顶")}
                    </Button>
                    <Button
                      compact
                      mode="contained-tonal"
                      disabled={busy || !selected.length}
                      onPress={() => setPage("move")}
                    >
                      {translate("移动到分组")}
                    </Button>
                    <Button
                      compact
                      loading={busy}
                      textColor={colors.error}
                      disabled={busy || !selected.length}
                      onPress={confirm}
                    >
                      {destructive}
                    </Button>
                  </View>
                )}{" "}
              </>
            ) : (
              <ScrollView keyboardShouldPersistTaps="handled">
                <Text style={{ marginVertical: 12 }}>
                  {translate(
                    "分组和置顶仅保存在本机，每部漫画可加入一个分组。",
                  )}
                </Text>
                <View style={row}>
                  <TextInput
                    mode="outlined"
                    style={{ flex: 1 }}
                    maxLength={24}
                    label={
                      editing ? translate("修改分组名") : translate("新建分组")
                    }
                    value={name}
                    onChangeText={setName}
                    disabled={busy}
                  />
                  <Button
                    disabled={unavailable}
                    onPress={() => changeGroup(editing, value)}
                  >
                    {editing ? translate("重命名") : translate("创建")}
                  </Button>
                  {!!editing && (
                    <IconButton
                      icon="close"
                      accessibilityLabel={translate("取消")}
                      onPress={() => edit()}
                    />
                  )}
                </View>
                {(page === "move"
                  ? ["", ...data.groups]
                  : [null, "", ...data.groups]
                ).map((group) => (
                  <List.Item
                    key={JSON.stringify(group)}
                    title={groupName(group)}
                    disabled={busy}
                    onPress={() => {
                      if (page === "move") organize("move", group ?? "");
                      else {
                        setFilter(group);
                        close();
                      }
                    }}
                    left={(props) => (
                      <List.Icon
                        {...props}
                        icon={
                          page === "groups" && group === filter
                            ? "check"
                            : "folder-outline"
                        }
                      />
                    )}
                    right={() =>
                      group && page === "groups" ? (
                        <View style={row}>
                          <IconButton
                            disabled={busy}
                            icon="pencil-outline"
                            accessibilityLabel={translate("重命名")}
                            onPress={() => edit(group)}
                          />
                          <IconButton
                            disabled={busy}
                            icon="delete-outline"
                            accessibilityLabel={translate("删除分组")}
                            onPress={() =>
                              Alert.alert(
                                translate("删除分组") + " · " + group,
                                translate("组内漫画将移至未分组，保留置顶。"),
                                [
                                  { text: translate("取消"), style: "cancel" },
                                  {
                                    text: translate("删除"),
                                    style: "destructive",
                                    onPress: () => changeGroup(group, ""),
                                  },
                                ],
                              )
                            }
                          />
                        </View>
                      ) : null
                    }
                  />
                ))}
              </ScrollView>
            )}
          </SafeAreaView>
        </Modal>
      )}
    </View>
  ) : null;
  return {
    controls,
    filter,
    items: visible,
    pins,
    open: ready ? open : undefined,
    missing,
    busy,
    forget: (ids: string[]) =>
      ready && persist(organizeBooks(data, ids, "remove"), () => {}),
  };
}
