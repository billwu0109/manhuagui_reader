import { useTranslation } from "../utils/language";
import { useTheme } from "react-native-paper";
import React, { useEffect, useState } from "react";
import { Keyboard, ScrollView, View, Alert } from "react-native";
import {
  Searchbar,
  Text,
  Button,
  Chip,
  ActivityIndicator,
} from "react-native-paper";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  normalizeQuery,
  recordQuery,
  searchPath,
  type Order,
} from "../utils/search";
import { SortOrder } from "./SortOrder";
import type { ExploreProps } from "./Explore";
import CatalogGrid from "./CatalogGrid";

const historyKey = "search.history";
export default function Search({ site, select, close }: ExploreProps) {
  const translate = useTranslation();

  const { colors } = useTheme();
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState<Order>("更新");
  const [history, setHistory] = useState<string[]>([]);
  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(historyKey)
      .then((value) => {
        if (!mounted || !value) return;
        const saved = JSON.parse(value);
        if (Array.isArray(saved))
          setHistory(
            saved.filter((item) => typeof item === "string").slice(0, 20),
          );
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);
  useEffect(() => {
    if (!input.trim() || input.trim() === query) return;
    const timer = setTimeout(() => setQuery(input.trim()), 550);
    return () => clearTimeout(timer);
  }, [input, query]);
  function save(values: string[]) {
    setHistory(values);
    AsyncStorage.setItem(historyKey, JSON.stringify(values)).catch(() =>
      Alert.alert(translate("无法保存搜索历史")),
    );
  }
  function submit(value: string) {
    Keyboard.dismiss();
    const text = value.trim();
    setInput(text);
    setQuery(text);
    if (text && searchPath(text, order)) save(recordQuery(history, text));
  }
  const keyword = normalizeQuery(query, site);
  const path = searchPath(keyword, order);
  const suggestions = history.filter((item) =>
    item.toLowerCase().includes(input.trim().toLowerCase()),
  );
  return (
    <>
      <Searchbar
        style={{ marginVertical: 10, backgroundColor: colors.surfaceVariant }}
        icon="arrow-left"
        searchAccessibilityLabel={translate("返回首页")}
        onIconPress={close}
        autoFocus
        placeholder={translate("漫画名或作者")}
        value={input}
        onChangeText={(text) => {
          setInput(text);
          setQuery("");
        }}
        maxLength={72}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        onSubmitEditing={() => submit(input)}
      />
      {!query ? (
        <ScrollView keyboardShouldPersistTaps="handled">
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingLeft: 6,
            }}
          >
            <Text variant="titleMedium">
              {input.trim()
                ? translate("匹配的历史记录")
                : translate("搜索历史")}
            </Text>
            {!!history.length && !input.trim() && (
              <Button
                onPress={() =>
                  Alert.alert(
                    translate("清空搜索历史？"),
                    translate("只会删除本机搜索词。"),
                    [
                      { text: translate("取消") },
                      { text: translate("清空"), onPress: () => save([]) },
                    ],
                  )
                }
              >
                {translate("清空")}
              </Button>
            )}
          </View>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              padding: 6,
              gap: 8,
            }}
          >
            {suggestions.map((value) => (
              <Chip
                key={value}
                style={{
                  maxWidth: "100%",
                  backgroundColor: colors.surfaceVariant,
                }}
                onPress={() => submit(value)}
                onClose={() => save(history.filter((item) => item !== value))}
              >
                {value}
              </Chip>
            ))}
          </View>
          {input.trim() ? (
            <ActivityIndicator style={{ margin: 28 }} />
          ) : !history.length ? (
            <Text style={{ color: colors.onSurfaceVariant, padding: 6 }}>
              {translate(
                "输入漫画名或作者，支持简繁体。搜索历史仅保存在本机。",
              )}
            </Text>
          ) : null}
        </ScrollView>
      ) : !path ? (
        <Text>{translate("请移除斜杠后重试")}</Text>
      ) : (
        <>
          {keyword !== query && (
            <Text
              numberOfLines={1}
              style={{ paddingLeft: 6, color: colors.onSurfaceVariant }}
            >
              {translate("搜索「")}
              {keyword}」
            </Text>
          )}
          <SortOrder order={order} select={setOrder} />
          <CatalogGrid
            key={path}
            path={path}
            site={site}
            search
            select={(book) => {
              Keyboard.dismiss();
              save(recordQuery(history, query));
              select(book);
            }}
          />
        </>
      )}
    </>
  );
}
