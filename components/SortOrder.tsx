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
          key={name}
          compact
          selected={name === order}
          showSelectedCheck={false}
          style={{
            backgroundColor: order === name ? "#A3EAD4" : "#E6EFEB",
            borderRadius: 18,
          }}
          onPress={() => {
            Keyboard.dismiss();
            select(name);
          }}
        >
          {name}
        </Chip>
      ))}
    </View>
  );
}
