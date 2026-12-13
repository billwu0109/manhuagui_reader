import { useTranslation } from "../utils/language";
import { useTheme } from "react-native-paper";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useEffect, useState } from "react";
import { View, ScrollView } from "react-native";
import { Text, Button, Chip, IconButton } from "react-native-paper";
import { SortOrder } from "./SortOrder";
import type { ExploreProps } from "./Explore";
import { catalogPath, type Order } from "../utils/search";
import type { FilterGroup, Tag } from "../utils/catalog";
import CatalogGrid from "./CatalogGrid";

export default function Categories({
  groups,
  tag,
  editing,
  applied,
  apply,
  edit,
  site,
  select,
  close,
}: ExploreProps & {
  groups: FilterGroup[];
  tag?: Tag;
  editing: boolean;
  applied: boolean;
  apply: () => void;
  edit: () => void;
}) {
  const translate = useTranslation();

  const { colors } = useTheme();
  const [list, setList] = useState<boolean>();
  const layoutKey = "preferences.categoryLayout";
  useEffect(() => {
    AsyncStorage.getItem(layoutKey)
      .then((saved) => setList(saved === "list"))
      .catch(() => setList(false));
  }, []);
  const [order, setOrder] = useState<Order>("人气");
  const [draft, setDraft] = useState<string[]>([]);
  const [values, setValues] = useState<string[]>(() =>
    groups.map(
      (group) =>
        group.options.find((option) => option.value === tag?.value)?.value ??
        "",
    ),
  );
  const path = catalogPath(values, order);
  const summary = groups
    .map(
      (group, index) =>
        group.options.find((item) => item.value === values[index])?.label,
    )
    .filter(Boolean)
    .join(" · ");
  return (
    <>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingVertical: 4,
        }}
      >
        <IconButton
          icon="arrow-left"
          size={30}
          accessibilityLabel={translate("返回")}
          onPress={close}
        />
        <Text variant="titleLarge" style={{ flex: 1, fontWeight: "700" }}>
          {translate("分类")}
        </Text>
        {!editing && (
          <IconButton
            icon={list ? "view-grid-outline" : "format-list-bulleted"}
            accessibilityLabel={
              list ? translate("切换为网格") : translate("切换为列表")
            }
            disabled={list === undefined}
            onPress={() => {
              setList(!list);
              AsyncStorage.setItem(layoutKey, list ? "grid" : "list").catch(
                () => {},
              );
            }}
          />
        )}
        {editing ? (
          <Button onPress={() => setDraft([])}>{translate("重置")}</Button>
        ) : (
          <Button
            icon="tune"
            onPress={() => {
              setDraft(values);
              edit();
            }}
          >
            {translate("筛选")}
          </Button>
        )}
      </View>
      {editing && (
        <>
          <ScrollView
            contentContainerStyle={{ paddingHorizontal: 5, paddingBottom: 16 }}
          >
            {groups.map((group, index) => (
              <View key={group.label} style={{ marginBottom: 16 }}>
                <Text
                  variant="titleMedium"
                  style={{ fontWeight: "700", marginBottom: 8 }}
                >
                  {group.label}
                </Text>
                <View
                  style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}
                >
                  {[
                    { label: translate("全部"), value: "" },
                    ...group.options,
                  ].map((item) => {
                    const selected = (draft[index] ?? "") === item.value;
                    return (
                      <Chip
                        key={item.value}
                        compact
                        selected={selected}
                        showSelectedCheck={false}
                        style={{
                          backgroundColor: selected
                            ? colors.primaryContainer
                            : colors.surfaceVariant,
                          borderRadius: 18,
                        }}
                        onPress={() =>
                          setDraft((previous) =>
                            groups.map((_, position) =>
                              index === position
                                ? item.value
                                : (previous[position] ?? ""),
                            ),
                          )
                        }
                      >
                        {item.label}
                      </Chip>
                    );
                  })}
                </View>
              </View>
            ))}
          </ScrollView>
          <Button
            mode="contained"
            style={{ marginVertical: 12 }}
            onPress={() => {
              setValues(draft);
              apply();
            }}
          >
            {translate("查看作品")}
          </Button>
        </>
      )}
      {applied && (
        <View style={{ flex: 1, display: editing ? "none" : "flex" }}>
          <Text style={{ color: colors.primary, marginHorizontal: 4 }}>
            {summary || translate("全部漫画")}
          </Text>
          <SortOrder order={order} select={setOrder} />
          <CatalogGrid
            list={list}
            key={path}
            path={path}
            site={site}
            select={select}
          />
        </View>
      )}
    </>
  );
}
