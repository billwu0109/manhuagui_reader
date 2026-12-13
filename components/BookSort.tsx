import { useTranslation } from "../utils/language";
import React, { useEffect, useState } from "react";
import { Button, Menu } from "react-native-paper";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { labels, options, type Order } from "../utils/bookSort";

export function useBookSort(scope: string) {
  const translate = useTranslation();

  const key = "preferences.sort." + scope;
  const choices = options[scope];
  const [value, setValue] = useState<Order>();
  const [visible, show] = useState(false);
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(key)
      .then((saved) => {
        const match = choices.find((choice) => choice === saved);
        if (active && match) setValue((previous) => previous ?? match);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [key, choices]);
  const order = value ?? choices[0];
  const menu = (
    <Menu
      visible={visible}
      onDismiss={() => show(false)}
      anchor={
        <Button
          compact
          icon="sort"
          accessibilityLabel={translate("排序，") + translate(labels[order])}
          onPress={() => show(true)}
        >
          {translate(labels[order])}
        </Button>
      }
    >
      {choices.map((choice) => (
        <Menu.Item
          key={choice}
          title={translate(labels[choice])}
          trailingIcon={choice === order ? "check" : undefined}
          onPress={() => {
            show(false);
            setValue(choice);
            AsyncStorage.setItem(key, choice).catch(() => {});
          }}
        />
      ))}
    </Menu>
  );
  return { order, menu };
}
