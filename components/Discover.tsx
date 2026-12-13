import { useTranslation } from "../utils/language";
import { useTheme } from "react-native-paper";
import { recentBooks, type RecentBook } from "../utils/reading";
import React, { useEffect, useState } from "react";
import { View, ScrollView } from "react-native";
import { Text, Chip, Button, List } from "react-native-paper";
import { categories, type Comic, type FilterGroup } from "../utils/catalog";
import type { Site } from "./Settings";
import CatalogGrid from "./CatalogGrid";

export default function Discover({
  site,
  select,
  search,
  filters,
  visible,
  resume,
}: {
  visible: boolean;
  resume: (record: RecentBook) => void;
  site: Site;
  select: (comic: Comic) => void;
  search: () => void;
  filters: (groups: FilterGroup[]) => void;
}) {
  const translate = useTranslation();

  const { colors } = useTheme();
  const [recent, setRecent] = useState<RecentBook>();
  useEffect(() => {
    if (!visible) return;
    let active = true;
    recentBooks()
      .then((records) => {
        if (active) setRecent(records[0]);
      })
      .catch(() => setRecent(undefined));
    return () => {
      active = false;
    };
  }, [visible]);
  const [category, setCategory] = useState<string>(categories.热门);

  return (
    <View style={{ flex: 1, paddingHorizontal: 12 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingVertical: 6,
        }}
      >
        <Text
          variant="headlineMedium"
          style={{ fontWeight: "700", padding: 6, flex: 1 }}
        >
          {translate("首页")}
        </Text>
        <Button icon="magnify" onPress={search}>
          {translate("搜索")}
        </Button>
      </View>
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, padding: 5, paddingBottom: 14 }}
        >
          {Object.entries(categories).map(([label, path]) => (
            <Chip
              key={path}
              selected={category === path}
              showSelectedCheck={false}
              style={{
                borderRadius: 18,
                backgroundColor:
                  category === path
                    ? colors.primaryContainer
                    : colors.surfaceVariant,
              }}
              onPress={() => setCategory(path)}
            >
              {translate(label)}
            </Chip>
          ))}
        </ScrollView>
      </View>
      <CatalogGrid
        site={site}
        select={select}
        path={category}
        filters={filters}
        header={
          recent ? (
            <List.Item
              style={{
                backgroundColor: colors.secondaryContainer,
                borderRadius: 16,
                marginHorizontal: 5,
                marginBottom: 14,
              }}
              title={translate("继续阅读 · ") + recent.book.title}
              description={
                recent.title +
                translate(" · 第 ") +
                (recent.page + 1) +
                translate(" 页")
              }
              left={(props) => (
                <List.Icon {...props} icon="book-open-page-variant-outline" />
              )}
              right={(props) => <List.Icon {...props} icon="chevron-right" />}
              onPress={() => resume(recent)}
            />
          ) : null
        }
        cache
      />
    </View>
  );
}
