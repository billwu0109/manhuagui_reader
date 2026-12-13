import { useTranslation } from "../utils/language";
import { useTheme } from "react-native-paper";
import { View, Keyboard } from "react-native";
import { Chip } from "react-native-paper";
import { orderNames, type Order } from "../utils/search";
export function SortOrder({
  order,
  select,
}: {
  order: Order;
  select: (order: Order) => void;
}) {
  const translate = useTranslation();

  const { colors } = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        gap: 6,
        paddingVertical: 12,
        flexWrap: "wrap",
      }}
    >
      {orderNames.map((name) => (
        <Chip
          key={translate(name)}
          compact
          selected={name === order}
          showSelectedCheck={false}
          style={{
            backgroundColor:
              order === name ? colors.primaryContainer : colors.surfaceVariant,
            borderRadius: 18,
          }}
          onPress={() => {
            Keyboard.dismiss();
            select(name);
          }}
        >
          {translate(name)}
        </Chip>
      ))}
    </View>
  );
}
