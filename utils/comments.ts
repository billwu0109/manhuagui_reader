import { parseDocument } from "htmlparser2";
import { textContent } from "domutils";

export type CommentEntry = {
  id: string;
  author: string;
  message: string;
  time: string;
  likes: number;
};
export type Discussion = { entry: CommentEntry; quotes: CommentEntry[] };
export function parseComments(value: unknown) {
  const data = value as {
    total: number;
    commentIds: string[];
    comments: Record<string, Record<string, unknown>>;
  };
  if (
    !Array.isArray(data?.commentIds) ||
    !Number.isSafeInteger(data.total) ||
    data.total < 0
  )
    throw Error("无法读取评论");
  function entry(id: string): CommentEntry {
    const row = data.comments?.[id];
    if (!/^\d+$/.test(id) || !row || typeof row.content !== "string")
      throw Error("评论数据不完整");
    return {
      id,
      author: String(row.user_name || "匿名"),
      time: String(row.add_time ?? ""),
      likes: Number(row.support_count) || 0,
      message: textContent(
        parseDocument(row.content.replace(/<br\s*\/?>/gi, "\n")),
      ).trim(),
    };
  }
  const threads = data.commentIds.map((value) => {
    const [id, ...quotes] = value.split(",");
    return {
      entry: entry(id),
      quotes: quotes
        .reverse()
        .filter((key) => data.comments?.[key])
        .map(entry),
    };
  });
  return { total: data.total, threads };
}
