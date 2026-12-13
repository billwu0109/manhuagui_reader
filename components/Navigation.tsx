import { useTranslation } from "../utils/language";
import { configureAlerts } from "../utils/alerts";
import { useTheme } from "react-native-paper";
import Downloads from "./Downloads";
import { restoreDownloads } from "../utils/downloadQueue";
import ScreenTransition from "./ScreenTransition";
import Explore from "./Explore";
import BackPreview from "./BackPreview";
import React, { useEffect, useState } from "react";
import { AppState, BackHandler, View, StyleSheet } from "react-native";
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

export default function Navigation() {
  const translate = useTranslation();

  const routes = [
    { key: "home", title: translate("首页"), icon: "home" },
    { key: "categories", title: translate("分类"), icon: "view-grid-outline" },
    { key: "library", title: translate("书架"), icon: "book-open-variant" },
    { key: "profile", title: translate("我的"), icon: "account" },
  ];

  const { colors } = useTheme();
  const layer = [
    StyleSheet.absoluteFill,
    { backgroundColor: colors.background },
  ];
  const [site, setSite] = useState<Site>();
  const [search, setSearch] = useState(false);
  const [groups, setGroups] = useState<FilterGroup[]>([]);
  const [category, setCategory] = useState<{ tag?: Tag; revision: number }>();
  const [retry, setRetry] = useState(0);
  const [downloads, setDownloads] = useState(false);
  const [settings, setSettings] = useState(false);
  const [revision, updateShelf] = useState(0);
  const [index, setIndex] = useState(0);
  const [onlineSite, setOnlineSite] = useState<Site>();
  const [resumePath, setResumePath] = useState<string>();
  const [selected, select] = useState<Comic>();
  useEffect(() => {
    void restoreDownloads();
    AsyncStorage.getItem(siteKey)
      .then((saved) => setSite(saved === "tw" ? "tw" : "www"))
      .catch(() => setSite("www"));
  }, []);
  useEffect(() => {
    if (
      downloads ||
      settings ||
      selected ||
      index === 0 ||
      (index === 1 && groups.length)
    )
      return;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        setIndex(0);
        return true;
      },
    );
    return () => subscription.remove();
  }, [index, selected, settings, groups.length, downloads]);
  const seenRevision = React.useRef(0);
  useEffect(() => {
    if (!site) return;
    let disposed = false;
    const check = () =>
      configureAlerts(site)
        .then(({ revision }) => {
          if (disposed || revision === seenRevision.current) return;
          seenRevision.current = revision;
          updateShelf((value) => value + 1);
        })
        .catch(() => {});
    void check();
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") void check();
    });
    return () => {
      disposed = true;
      listener.remove();
    };
  }, [site, index, settings]);
  if (!site) return <ActivityIndicator />;
  const origin = "https://" + site + ".manhuagui.com";
  const home = () => {
    setSearch(false);
    setIndex(0);
  };
  const close = () => {
    setResumePath(undefined);
    select(undefined);
    setOnlineSite(undefined);
  };
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        {/* Keep the tab hierarchy attached when the overlay changes hit testing.
            Reparenting the tab would restart its native entrance animation. */}
        <View
          collapsable={false}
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
            {index === 0 && !search && <ScreenTransition />}
            <Discover
              visible={index === 0 && !selected && !search}
              resume={(record) => {
                setResumePath(record.path);
                select(record.book);
              }}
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
                presented={index === 1}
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
                {translate("等待首页分类数据，点击重试")}
              </Button>
              <Button onPress={home}>{translate("返回首页")}</Button>
            </View>
          )}
          {index > 1 && (
            <View key={index} collapsable={false} style={layer}>
              <View collapsable={false} style={{ flex: 1 }}>
                <ScreenTransition />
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
                ) : downloads ? (
                  <Downloads
                    active={!selected}
                    online={(task) => {
                      setOnlineSite(task.site);
                      select(task.book);
                    }}
                    close={() => setDownloads(false)}
                  />
                ) : (
                  <Profile
                    downloads={() => setDownloads(true)}
                    site={site}
                    settings={() => setSettings(true)}
                  />
                )}
              </View>
              {!downloads && !selected && !settings && (
                <BackPreview close={home} />
              )}
            </View>
          )}
        </View>
        {selected && (
          <View style={StyleSheet.absoluteFill}>
            <Details
              resumePath={resumePath}
              key={site + selected.path}
              manage={() => {
                close();
                setSearch(false);
                setIndex(3);
                setDownloads(true);
              }}
              selectRelated={(comic) => {
                setResumePath(undefined);
                select(comic);
              }}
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
              origin={"https://" + (onlineSite ?? site) + ".manhuagui.com"}
              site={onlineSite ?? site}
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
          setDownloads(false);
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
        activeColor={colors.primary}
        inactiveColor={colors.onSurfaceVariant}
        style={{
          backgroundColor: colors.tertiaryContainer,
          borderTopWidth: 1,
          borderTopColor: colors.outlineVariant,
        }}
      />
    </View>
  );
}
