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
  ...props
}: ExploreProps & {
  mode: "search" | FilterGroup[];
  tag?: Tag;
  active: boolean;
}) {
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
        { backgroundColor: "#F6FAF7", paddingHorizontal: 12 },
      ]}
    >
      {active && (
        <ScreenTransition key={String(editing)} forward={mode === "search"} />
      )}
      {active && (
        <BackPreview close={back} previewEnabled={!editing || !applied} />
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
  );
}
