import { Alert } from "react-native";

export function confirmDownload(
  translate: (key: string) => string,
  count: number,
  start: () => void,
) {
  if (count < 1) return;
  Alert.alert(
    translate("下载风险提示"),
    translate(
      "本次下载 {count} 章。频繁请求可能导致网站封禁当前公网 IP，影响同一网络下的其他用户。是否继续？",
    ).replace("{count}", String(count)),
    [
      { text: translate("取消"), style: "cancel" },
      { text: translate("确认下载"), onPress: start },
    ],
    { cancelable: true },
  );
}
