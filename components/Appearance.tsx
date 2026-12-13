import { useTranslation } from "../utils/language";
import React, { createContext, useContext, useEffect, useState } from "react";
import { Alert, useColorScheme } from "react-native";
import { MD3DarkTheme, MD3LightTheme } from "react-native-paper";
import AsyncStorage from "@react-native-async-storage/async-storage";

const key = "preferences.appearance";
type Mode = "system" | "light" | "dark";
export const AppearanceContext = createContext<{
  mode: Mode;
  change: (mode: Mode) => void;
}>({ mode: "system", change: () => {} });
export const useAppearance = () => useContext(AppearanceContext);
const light = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: "#006957",
    primaryContainer: "#A3F1D7",
    onPrimaryContainer: "#003B30",
    secondaryContainer: "#C9ECDC",
    onSecondaryContainer: "#003B30",
    background: "#F6FAF7",
    surface: "#FFFFFF",
    surfaceVariant: "#E6EFEB",
    onSurface: "#103D32",
    onSurfaceVariant: "#51655F",
    outlineVariant: "#DDE9E2",
    tertiaryContainer: "#DFEFE8",
  },
};
const dark = {
  ...MD3DarkTheme,
  colors: {
    ...MD3DarkTheme.colors,
    primary: "#79DDC2",
    onPrimary: "#00382D",
    primaryContainer: "#005443",
    onPrimaryContainer: "#ACF5DD",
    secondaryContainer: "#225247",
    onSecondaryContainer: "#C0F4E2",
    background: "#101A17",
    surface: "#192823",
    surfaceVariant: "#273933",
    onSurface: "#E3F1EB",
    onSurfaceVariant: "#B7CBC3",
    outlineVariant: "#354C43",
    tertiaryContainer: "#20372F",
  },
};
export function useApplicationTheme() {
  const translate = useTranslation();

  const system = useColorScheme();
  const [mode, setMode] = useState<Mode>("system");
  useEffect(() => {
    AsyncStorage.getItem(key)
      .then((value) => {
        if (value === "dark" || value === "light") setMode(value);
      })
      .catch(() => {});
  }, []);
  function change(value: Mode) {
    setMode(value);
    AsyncStorage.setItem(key, value).catch(() =>
      Alert.alert(translate("无法保存外观设置")),
    );
  }
  return {
    mode,
    change,
    theme: (mode === "system" ? system : mode) === "dark" ? dark : light,
  };
}
