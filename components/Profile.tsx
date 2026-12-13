import { ScrollView, View } from "react-native";
import { List, Text } from "react-native-paper";
import Account from "./Account";
import type { Site } from "./Settings";
export default function Profile({
  site,
  settings,
}: {
  site: Site;
  settings: () => void;
}) {
  return (
    <ScrollView
      contentContainerStyle={{
        paddingHorizontal: 20,
        paddingVertical: 10,
        gap: 20,
      }}
    >
      <Text variant="headlineMedium" style={{ fontWeight: "700" }}>
        我的
      </Text>
      <View
        style={{
          backgroundColor: "#E0F3EA",
          borderRadius: 24,
          padding: 24,
          gap: 14,
          alignItems: "center",
        }}
      >
        <Account key={site} site={site} />
      </View>
      <List.Item
        title="设置"
        description={"https://" + site + ".manhuagui.com"}
        left={(props) => <List.Icon {...props} icon="cog-outline" />}
        right={(props) => <List.Icon {...props} icon="chevron-right" />}
        onPress={settings}
        style={{ backgroundColor: "white", borderRadius: 18 }}
      />
    </ScrollView>
  );
}
