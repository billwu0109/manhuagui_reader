import React, { useState, useEffect } from "react";
import { View, ScrollView, StatusBar } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import {
  MD3LightTheme,
  PaperProvider,
  Text,
  Button,
  Checkbox,
  ActivityIndicator,
} from "react-native-paper";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Navigation from "./components/Navigation";

const theme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: "#006957",
    primaryContainer: "#A3F1D7",
    onPrimaryContainer: "#003B30",
    secondaryContainer: "#C9ECDC",
    onSecondaryContainer: "#003B30",
    background: "#F6FAF7",
    surface: "#F6FAF7",
  },
};
const agreementKey = "notice.version.1";
export default function Application() {
  const [accepted, setAccepted] = useState<boolean>();
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(agreementKey)
      .then((value) => setAccepted(Boolean(value)))
      .catch(() => setAccepted(false));
  }, []);
  async function agree() {
    try {
      await AsyncStorage.setItem(agreementKey, new Date().toISOString());
      setAccepted(true);
    } catch {
      setError(true);
    }
  }
  return (
    <SafeAreaProvider>
      <PaperProvider theme={theme}>
        <SafeAreaView
          style={{ flex: 1, backgroundColor: theme.colors.background }}
        >
          <StatusBar barStyle="dark-content" />
          {accepted === undefined ? (
            <ActivityIndicator />
          ) : accepted ? (
            <View style={{ flex: 1 }}>
              <Navigation />
            </View>
          ) : (
            <ScrollView
              contentContainerStyle={{
                padding: 28,
                flexGrow: 1,
                justifyContent: "center",
                maxWidth: 580,
                width: "100%",
                alignSelf: "center",
                gap: 20,
              }}
            >
              <Text
                variant="labelLarge"
                style={{ color: theme.colors.primary, letterSpacing: 3 }}
              >
                MANHUAGUI / READER
              </Text>
              <Text variant="headlineLarge" style={{ fontWeight: "700" }}>
                欢迎使用漫画柜阅读器
              </Text>
              <Text variant="bodyLarge">
                这是非官方客户端。浏览目录时，设备会直接访问漫画柜和封面图片服务。本机将保存你的确认记录和最近浏览的目录。
              </Text>
              <View
                style={{
                  padding: 20,
                  backgroundColor: "#E4F1EA",
                  borderRadius: 22,
                  gap: 8,
                }}
              >
                <Text variant="titleMedium">内容与下载须知</Text>
                <Text variant="bodyLarge">
                  作品版权归原作者及发行商所有。漫画柜声明禁止下载，频繁访问可能导致访问受限。请遵守来源站点的规定。阅读进度仅保存在本机，订阅与当前站点同步。本版支持应用内阅读，暂不提供离线下载。
                </Text>
              </View>
              <Checkbox.Item
                label="我已阅读并同意以上使用声明"
                position="leading"
                status={checked ? "checked" : "unchecked"}
                onPress={() => setChecked(!checked)}
              />
              {error && <Text>保存失败，请检查设备存储后重试。</Text>}
              <Button
                mode="contained"
                disabled={!checked}
                onPress={agree}
                contentStyle={{ height: 54 }}
              >
                同意并继续
              </Button>
            </ScrollView>
          )}
        </SafeAreaView>
      </PaperProvider>
    </SafeAreaProvider>
  );
}
