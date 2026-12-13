import { useTranslation } from "../utils/language";
import React, { useEffect, useState, useRef } from "react";
import { View, Alert, ToastAndroid, Modal, Pressable } from "react-native";
import { Text, IconButton, Button, useTheme, Icon } from "react-native-paper";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Site } from "./Settings";
import { reactToBook } from "../utils/reactions";
export default function Rating({
  site,
  id,
  score,
}: {
  site: Site;
  id: string;
  score: string;
}) {
  const translate = useTranslation();

  const { colors } = useTheme();
  const key = "rating." + site + "." + id;
  const [rated, setRated] = useState<number>();
  const [visible, setVisible] = useState(false);
  const [stars, setStars] = useState(0);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  useEffect(() => {
    AsyncStorage.getItem(key)
      .then((value) => setRated(Number(value) || 0))
      .catch(() => setRated(0));
  }, [key]);
  async function submit() {
    if (!stars || rated || pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await reactToBook(site, id, null, stars);
      setRated(stars);
      setVisible(false);
      await AsyncStorage.setItem(key, String(stars)).catch(() =>
        Alert.alert(translate("评分已提交，但本机未能保存记录")),
      );
      ToastAndroid.show(translate("评分已提交"), ToastAndroid.SHORT);
    } catch (error) {
      Alert.alert(
        translate("评分未确认"),
        error instanceof Error
          ? translate(error.message)
          : translate("请稍后查看"),
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={translate("为漫画评分")}
        disabled={rated === undefined}
        onPress={() => {
          setStars(rated || 0);
          setVisible(true);
        }}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 5,
          minHeight: 32,
        }}
      >
        <Icon source="star" color={colors.primary} size={18} />
        <Text style={{ color: colors.primary }}>
          {translate("评分")} {score || translate("暂无")} ·{" "}
          {rated
            ? translate("已评 ") + rated + translate(" 星")
            : translate("打分")}
        </Text>
      </Pressable>
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!busy) setVisible(false);
        }}
      >
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: "#00000080",
            padding: 18,
          }}
        >
          <View
            style={{
              backgroundColor: colors.surface,
              padding: 16,
              borderRadius: 24,
              width: "100%",
              maxWidth: 380,
              alignItems: "center",
              gap: 12,
            }}
          >
            <Text variant="titleLarge">
              {rated ? translate("我的评分") : translate("为这部漫画打分")}
            </Text>
            <View style={{ flexDirection: "row" }}>
              {[1, 2, 3, 4, 5].map((value) => (
                <IconButton
                  key={value}
                  icon={value <= stars ? "star" : "star-outline"}
                  iconColor={colors.primary}
                  size={28}
                  style={{ margin: 1 }}
                  accessibilityLabel={value + translate(" 星")}
                  onPress={() => {
                    if (!rated && !busy) setStars(value);
                  }}
                />
              ))}
            </View>
            <Text>
              {
                [
                  translate("请选择星级"),
                  translate("差劲"),
                  translate("无聊"),
                  translate("一般"),
                  translate("好看"),
                  translate("力荐"),
                ][stars]
              }
            </Text>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <Button disabled={busy} onPress={() => setVisible(false)}>
                {rated ? translate("关闭") : translate("取消")}
              </Button>
              {!rated && (
                <Button
                  mode="contained"
                  loading={busy}
                  disabled={busy || !stars}
                  onPress={submit}
                >
                  {translate("提交")}
                </Button>
              )}
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
