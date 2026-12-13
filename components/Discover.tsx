import React, { useState } from "react";
import { View, ScrollView } from "react-native";
import { Text, Chip, Button } from "react-native-paper";
import { categories, type Comic, type FilterGroup } from "../utils/catalog";
import type { Site } from "./Settings";
import CatalogGrid from "./CatalogGrid";

export default function Discover({
  site,
  select,
  search,
  filters,
}: {
  site: Site;
  select: (comic: Comic) => void;
  search: () => void;
  filters: (groups: FilterGroup[]) => void;
}) {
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
          首页
        </Text>
        <Button icon="magnify" onPress={search}>
          搜索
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
                backgroundColor: category === path ? "#A3EAD4" : "#E6EFEB",
              }}
              onPress={() => setCategory(path)}
            >
              {label}
            </Chip>
          ))}
        </ScrollView>
      </View>
      <CatalogGrid
        site={site}
        select={select}
        path={category}
        filters={filters}
        cache
      />
    </View>
  );
}
