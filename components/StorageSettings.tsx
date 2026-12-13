import { useTranslation } from "../utils/language";
import React, { useEffect, useState } from "react";
import { Alert, View } from "react-native";
import { Button, Chip, List, Switch, Text, useTheme } from "react-native-paper";
import { requireNativeModule } from "expo";
import { useDownloads } from "../utils/downloadQueue";

type StorageInfo = { wifi: boolean; limit: number; bytes: number };
const reader = requireNativeModule<{
  readerStorage(
    wifi: boolean | null,
    limit: number | null,
    clear: boolean,
  ): Promise<StorageInfo>;
}>("ChapterSurface");
const megabytes = (bytes: number) => (bytes / 1048576).toFixed(1) + " MB";
export default function StorageSettings() {
  const translate = useTranslation();

  const { colors } = useTheme();
  const tasks = useDownloads();
  const [info, setInfo] = useState<StorageInfo>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function change(
    wifi: boolean | null = null,
    limit: number | null = null,
    clear = false,
  ) {
    setBusy(true);
    try {
      setInfo(await reader.readerStorage(wifi, limit, clear));
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void change();
  }, []);
  const toggle = () => {
    if (info && !busy) void change(!info.wifi);
  };
  return (
    <>
      <Text variant="titleMedium" style={{ color: colors.primary }}>
        {translate("下载与缓存")}
      </Text>
      <View
        style={{
          backgroundColor: colors.surface,
          borderRadius: 18,
          padding: 16,
          gap: 12,
        }}
      >
        <List.Item
          style={{ paddingRight: 0, paddingVertical: 0 }}
          title={translate("仅 Wi-Fi 下载")}
          description={translate("断开时等待，重新连接后继续")}
          descriptionNumberOfLines={3}
          onPress={toggle}
          right={() => (
            <Switch
              disabled={!info || busy}
              value={info?.wifi ?? false}
              onValueChange={toggle}
            />
          )}
        />
        <Text>
          {translate("离线文件 ·")}{" "}
          {megabytes(tasks.reduce((sum, task) => sum + task.bytes, 0))}
        </Text>
        {info && (
          <>
            <Text variant="titleMedium">
              {translate("阅读图片缓存 ·")} {megabytes(info.bytes)}
            </Text>
            <Text style={{ color: colors.onSurfaceVariant }}>
              {translate("缓存上限")}
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {[64, 128, 256, 512].map((value) => (
                <Chip
                  key={value}
                  selected={value === info.limit}
                  disabled={busy}
                  onPress={() => change(null, value)}
                >
                  {value} MB
                </Chip>
              ))}
            </View>
            <Button
              mode="outlined"
              disabled={busy || !info.bytes}
              onPress={() =>
                Alert.alert(
                  translate("清理阅读图片缓存？"),
                  translate(
                    "在线阅读时需要重新加载图片。离线下载和阅读记录会保留。",
                  ),
                  [
                    { text: translate("取消"), style: "cancel" },
                    {
                      text: translate("清理"),
                      onPress: () => change(null, null, true),
                    },
                  ],
                )
              }
            >
              {translate("清理阅读缓存")}
            </Button>
          </>
        )}
        {failed && (
          <Button onPress={() => change()}>
            {translate("存储设置读取或保存失败，点此重试")}
          </Button>
        )}
      </View>
    </>
  );
}
