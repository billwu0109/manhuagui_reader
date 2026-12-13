import { useTheme } from "react-native-paper";
import { includeCategory } from "../utils/search";
import ScreenTransition from "./ScreenTransition";
import React, { useState, useEffect } from "react";
import { BackHandler, View, StyleSheet, Keyboard } from "react-native";

import type { Comic, FilterGroup, Tag } from "../utils/catalog";
import type { Site } from "./Settings";

import BackPreview from "./BackPreview";
import Search from "./Search";
import Categories from "./Categories";

export type ExploreProps = {
  site: Site;
  select: (comic: Comic) => void;
  close: () => void;
};
export default function Explore({
  mode,
  tag,
  active,
  presented = true,
  ...props
}: ExploreProps & {
  mode: "search" | FilterGroup[];
  tag?: Tag;
  active: boolean;
  presented?: boolean;
}) {
  const { colors } = useTheme();
  const [editing, setEditing] = useState(mode !== "search" && !tag);
  const [applied, setApplied] = useState(!!tag);
  function back() {
    Keyboard.dismiss();
    if (editing && applied) setEditing(false);
    else props.close();
  }
  useEffect(() => {
    if (!active) return;
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    return () => listener.remove();
  }, [active, editing, applied, props.close]);
  return (
    <View
      collapsable={false}
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: colors.background, paddingHorizontal: 12 },
      ]}
    >
      {active && (
        <BackPreview close={back} previewEnabled={!editing || !applied} />
      )}
      <View collapsable={false} style={{ flex: 1 }}>
        {presented && (
          <ScreenTransition key={String(editing)} forward={mode === "search"} />
        )}
        {mode === "search" ? (
          <Search {...props} close={back} />
        ) : (
          <Categories
            {...props}
            close={back}
            tag={tag}
            groups={includeCategory(mode, tag)}
            editing={editing}
            applied={applied}
            edit={() => setEditing(true)}
            apply={() => {
              setApplied(true);
              setEditing(false);
            }}
          />
        )}
      </View>
    </View>
  );
}
