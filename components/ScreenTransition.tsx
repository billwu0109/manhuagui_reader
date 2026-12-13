import { requireNativeView } from "expo";
import type { ViewProps } from "react-native";

const Marker = requireNativeView<ViewProps & { forward: boolean }>(
  "ScreenTransition",
);
export default function ScreenTransition({
  forward = false,
}: {
  forward?: boolean;
}) {
  return (
    <Marker
      forward={forward}
      pointerEvents="none"
      style={{ position: "absolute", width: 1, height: 1 }}
    />
  );
}
