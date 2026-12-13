import { useTheme } from "react-native-paper";
import { Image, Pressable, View } from "react-native";
import { Icon, ProgressBar, Text } from "react-native-paper";
import type { Comic } from "../utils/catalog";
import type { Progress } from "../utils/reading";
import { readerHeaders } from "../utils/network";

export default function ShelfBook({
  book,
  progress,
  subtitle,
  onRemove,
  updateLine,
  highlighted,
  columns,
  select,
  origin,
}: {
  book: Comic;
  progress?: Progress;
  subtitle?: string;
  onRemove?: () => void;
  updateLine?: string;
  highlighted?: boolean;
  columns: number;
  select: (book: Comic) => void;
  origin: string;
}) {
  const { colors } = useTheme();
  const grid = columns > 1;
  const cover = grid
    ? { width: "100%" as const, aspectRatio: 0.71 }
    : { width: 74, height: 104 };
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => select(book)}
      onLongPress={onRemove}
      accessibilityHint={
        onRemove ? "长按删除这部漫画的本机阅读记录" : undefined
      }
      style={{
        width: (100 / columns + "%") as `${number}%`,
        flexDirection: grid ? "column" : "row",
        alignItems: grid ? "stretch" : "center",
        gap: grid ? 7 : 16,
        paddingHorizontal: grid ? 4 : 0,
        marginBottom: 18,
      }}
    >
      <View
        style={[
          cover,
          {
            borderRadius: 12,
            backgroundColor: colors.surfaceVariant,
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
          },
        ]}
      >
        {book.cover ? (
          <Image
            source={{
              uri: book.cover,
              headers: { ...readerHeaders, Referer: origin + "/" },
            }}
            style={{ width: "100%", height: "100%" }}
          />
        ) : (
          <Icon source="book-outline" size={38} />
        )}
      </View>
      <View style={{ flex: grid ? undefined : 1, gap: grid ? 4 : 9 }}>
        <Text
          variant={grid ? "titleSmall" : "titleMedium"}
          numberOfLines={grid ? 1 : 2}
          style={{ fontWeight: "700" }}
        >
          {book.title}
        </Text>
        {!!updateLine && (
          <Text
            numberOfLines={1}
            variant={grid ? "bodySmall" : "bodyMedium"}
            style={{
              color: highlighted ? colors.error : colors.onSurfaceVariant,
              fontWeight: highlighted ? "700" : "400",
            }}
          >
            {updateLine}
          </Text>
        )}
        <Text
          variant={grid ? "bodySmall" : "bodyMedium"}
          numberOfLines={updateLine ? 2 : 1}
          style={{ color: colors.onSurfaceVariant }}
        >
          {subtitle
            ? subtitle
            : progress
              ? (updateLine ? "上次读到 " : "") +
                progress.title +
                " · 第 " +
                (progress.page + 1) +
                " 页"
              : book.chapter
                ? (grid ? "" : "更新至 ") + book.chapter
                : "暂无更新信息"}
        </Text>
        {progress && (
          <ProgressBar
            progress={Math.min(
              1,
              (progress.page + 1) / Math.max(1, progress.total),
            )}
          />
        )}
      </View>
      {!grid && (
        <Icon
          source="chevron-right"
          size={24}
          color={colors.onSurfaceVariant}
        />
      )}
    </Pressable>
  );
}
