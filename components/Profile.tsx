import { useTranslation } from "../utils/language";
import { useTheme } from "react-native-paper";
import { ScrollView, View } from "react-native";
import { List, Text } from "react-native-paper";
import Account from "./Account";
import type { Site } from "./Settings";
export default function Profile({
  site,
  settings,
  downloads,
}: {
  site: Site;
  settings: () => void;
  downloads: () => void;
}) {
  const translate = useTranslation();

  const { colors } = useTheme();
  return (
    <ScrollView
      contentContainerStyle={{
        paddingHorizontal: 20,
        paddingVertical: 10,
        gap: 20,
      }}
    >
      <Text variant="headlineMedium" style={{ fontWeight: "700" }}>
        {translate("我的")}
      </Text>
      <View
        style={{
          backgroundColor: colors.tertiaryContainer,
          borderRadius: 24,
          padding: 24,
          gap: 14,
          alignItems: "center",
        }}
      >
        <Account key={site} site={site} />
      </View>
      <List.Item
        title={translate("下载管理")}
        description={translate("任务队列与离线阅读")}
        left={(props) => <List.Icon {...props} icon="download-outline" />}
        right={(props) => <List.Icon {...props} icon="chevron-right" />}
        onPress={downloads}
        style={{ backgroundColor: colors.surface, borderRadius: 18 }}
      />
      <List.Item
        title={translate("设置")}
        left={(props) => <List.Icon {...props} icon="cog-outline" />}
        right={(props) => <List.Icon {...props} icon="chevron-right" />}
        onPress={settings}
        style={{ backgroundColor: colors.surface, borderRadius: 18 }}
      />
    </ScrollView>
  );
}
