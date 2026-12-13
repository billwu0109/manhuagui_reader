import ScreenTransition from "./ScreenTransition";
import Explore from "./Explore";
import BackPreview from "./BackPreview";
import React, { useEffect, useState } from "react";
import { BackHandler, View, StyleSheet } from "react-native";
import {
  ActivityIndicator,
  BottomNavigation,
  Icon,
  Button,
} from "react-native-paper";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Settings, { type Site, siteKey } from "./Settings";
import type { Comic, FilterGroup, Tag } from "../utils/catalog";
import Discover from "./Discover";
import Details from "./Details";
import Library from "./Library";
import Profile from "./Profile";

const routes = [
  { key: "home", title: "首页", icon: "home" },
  { key: "categories", title: "分类", icon: "view-grid-outline" },
  { key: "library", title: "书架", icon: "book-open-variant" },
  { key: "profile", title: "我的", icon: "account" },
];

export default function Navigation() {
  const [site, setSite] = useState<Site>();
  const [search, setSearch] = useState(false);
  const [groups, setGroups] = useState<FilterGroup[]>([]);
  const [category, setCategory] = useState<{ tag?: Tag; revision: number }>();
  const [retry, setRetry] = useState(0);
  const [settings, setSettings] = useState(false);
  const [revision, updateShelf] = useState(0);
  const [index, setIndex] = useState(0);
  const [selected, select] = useState<Comic>();
  useEffect(() => {
    AsyncStorage.getItem(siteKey)
      .then((saved) => setSite(saved === "tw" ? "tw" : "www"))
      .catch(() => setSite("www"));
  }, []);
  useEffect(() => {
    if (settings || selected || index === 0 || (index === 1 && groups.length))
      return;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        setIndex(0);
        return true;
      },
    );
    return () => subscription.remove();
  }, [index, selected, settings, groups.length]);
  if (!site) return <ActivityIndicator />;
  const origin = "https://" + site + ".manhuagui.com";
  const home = () => {
    setSearch(false);
    setIndex(0);
  };
  const close = () => select(undefined);
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        <View
          style={{ flex: 1 }}
          pointerEvents={selected || settings ? "none" : "auto"}
          importantForAccessibility={
            selected || settings ? "no-hide-descendants" : "auto"
          }
        >
          <View
            collapsable={false}
            style={{ flex: 1 }}
            pointerEvents={index === 0 && !search ? "auto" : "none"}
            importantForAccessibility={
              index === 0 && !search ? "auto" : "no-hide-descendants"
            }
          >
            {index === 0 && !search && !selected && <ScreenTransition />}
            <Discover
              key={site + retry}
              site={site}
              select={select}
              search={() => setSearch(true)}
              filters={setGroups}
            />
          </View>
          {category && groups.length > 0 && (
            <View
              style={[
                StyleSheet.absoluteFill,
                { display: index === 1 ? "flex" : "none" },
              ]}
              importantForAccessibility={
                index === 1 ? "auto" : "no-hide-descendants"
              }
            >
              <Explore
                key={category.revision}
                tag={category.tag}
                mode={groups}
                site={site}
                select={select}
                active={index === 1 && !selected}
                close={home}
              />
            </View>
          )}
          {search && (
            <Explore
              mode="search"
              site={site}
              select={select}
              active={!selected}
              close={home}
            />
          )}
          {index === 1 && !groups.length && (
            <View style={[...layer, { justifyContent: "center" }]}>
              <ActivityIndicator />
              <Button onPress={() => setRetry((value) => value + 1)}>
                等待首页分类数据，点击重试
              </Button>
              <Button onPress={home}>返回首页</Button>
            </View>
          )}
          {index > 1 && (
            <View key={index} collapsable={false} style={layer}>
              {!selected && !settings && <ScreenTransition />}
              {index === 2 ? (
                <Library
                  revision={revision}
                  site={site}
                  origin={origin}
                  select={select}
                  home={home}
                  visible={!selected}
                  profile={() => setIndex(3)}
                />
              ) : (
                <Profile site={site} settings={() => setSettings(true)} />
              )}
              {!selected && !settings && <BackPreview close={home} />}
            </View>
          )}
        </View>
        {selected && (
          <View style={StyleSheet.absoluteFill}>
            <Details
              key={site + selected.path}
              comic={selected}
              showTag={(value) => {
                close();
                setSearch(false);
                setCategory((previous) => ({
                  tag: value,
                  revision: (previous?.revision ?? 0) + 1,
                }));
                setIndex(1);
              }}
              origin={origin}
              site={site}
              changed={() => updateShelf((value) => value + 1)}
              close={close}
            />
          </View>
        )}
        {settings && (
          <View collapsable={false} style={StyleSheet.absoluteFill}>
            <ScreenTransition forward />
            <Settings
              site={site}
              select={(value) => {
                if (value !== site) {
                  setGroups([]);
                  setCategory(undefined);
                }
                setSite(value);
              }}
              close={() => setSettings(false)}
            />
          </View>
        )}
      </View>
      <BottomNavigation.Bar
        navigationState={{ index, routes }}
        onTabPress={({ route }) => {
          close();
          setSettings(false);
          setSearch(false);

          if (route.key === "categories")
            setCategory((previous) => previous ?? { revision: 0 });
          setIndex(routes.indexOf(route));
        }}
        renderIcon={({ route, color }) => (
          <Icon source={route.icon} size={24} color={color} />
        )}
        safeAreaInsets={{ bottom: 0, left: 0, right: 0 }}
        activeColor="#006957"
        inactiveColor="#51655F"
        style={{
          backgroundColor: "#EDF5F0",
          borderTopWidth: 1,
          borderTopColor: "#DDE9E2",
        }}
      />
    </View>
  );
}
const layer = [StyleSheet.absoluteFill, { backgroundColor: "#F6FAF7" }];
