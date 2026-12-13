import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { Text, useTheme } from "react-native-paper";
import { requireNativeModule } from "expo";
import { useTranslation } from "../utils/language";

type Traffic = {
  host: string;
  minute: number;
  hour: number;
  hits: number;
  errors: number;
  cooldown: number;
};
const network = requireNativeModule<{ networkStats(): Promise<Traffic[]> }>(
  "ManhuaguiAccount",
);
export default function NetworkStats() {
  const translate = useTranslation();
  const { colors } = useTheme();
  const [rows, setRows] = useState<Traffic[]>();
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const data = await network.networkStats();
        if (active) setRows(data);
      } catch {
        if (active) setRows([]);
      }
    }
    void refresh();
    const timer = setInterval(refresh, 3000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);
  return (
    <View style={{ gap: 10 }}>
      <Text variant="titleMedium">{translate("网络统计")}</Text>
      <Text variant="bodySmall" style={{ color: colors.onSurfaceVariant }}>
        {translate(
          "仅统计本次运行中的主站与正文图片请求，不含封面、头像和已下载文件。缓存命中率按近一小时的请求和缓存命中计算，不含内存中的图片重绘。",
        )}
      </Text>
      {rows?.length === 0 && <Text>{translate("无法读取网络统计")}</Text>}
      {rows?.map((row) => {
        const total = row.hour + row.hits;
        return (
          <View
            key={row.host}
            style={{
              padding: 12,
              borderRadius: 12,
              gap: 5,
              backgroundColor: colors.surfaceVariant,
            }}
          >
            <Text variant="titleSmall">{row.host}</Text>
            <Text>
              {translate("近 1 分钟")} {row.minute} · {translate("近 1 小时")}{" "}
              {row.hour}
            </Text>
            <Text>
              {translate("失败")} {row.errors} · {translate("缓存命中率")}{" "}
              {total ? Math.round((100 * row.hits) / total) + "%" : "—"}
            </Text>
            {row.cooldown > 0 && (
              <Text style={{ color: colors.error }}>
                {translate("暂停请求，剩余秒数")} {row.cooldown}
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}
