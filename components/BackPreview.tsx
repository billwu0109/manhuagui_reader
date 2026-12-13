import { requireNativeView } from "expo";
import { Platform, type ViewProps } from "react-native";

const Marker = requireNativeView<
  ViewProps & { onCommitBack: () => void; previewEnabled: boolean }
>("BackPreview");

export default function BackPreview({
  close,
  previewEnabled = true,
}: {
  close: () => void;
  previewEnabled?: boolean;
}) {
  return Platform.OS === "android" && Platform.Version >= 33 ? (
    <Marker
      pointerEvents="none"
      style={{ position: "absolute", width: 1, height: 1 }}
      previewEnabled={previewEnabled && Platform.Version >= 34}
      onCommitBack={close}
    />
  ) : null;
}
