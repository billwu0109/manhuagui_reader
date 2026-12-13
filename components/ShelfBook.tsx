import { Image, Pressable, View } from "react-native";
import { Icon, ProgressBar, Text } from "react-native-paper";
import type { Comic } from "../utils/catalog";
import type { Progress } from "../utils/reading";
import { readerHeaders } from "../utils/network";

export default function ShelfBook({
  book,
  progress,
  columns,
  select,
  origin,
}: {
  book: Comic;
  progress?: Progress;
  columns: number;
  select: (book: Comic) => void;
  origin: string;
}) {
  const grid = columns > 1;
  const cover = grid
    ? { width: "100%" as const, aspectRatio: 0.71 }
    : { width: 74, height: 104 };
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => select(book)}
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
            backgroundColor: "#E2EDE7",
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
        <Text
          variant={grid ? "bodySmall" : "bodyMedium"}
          numberOfLines={1}
          style={{ color: "#43665C" }}
        >
          {progress
            ? progress.title + " · 第 " + (progress.page + 1) + " 页"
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
      {!grid && <Icon source="chevron-right" size={24} color="#51655F" />}
    </Pressable>
  );
}
