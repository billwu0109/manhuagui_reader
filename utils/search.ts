import type { FilterGroup, Tag } from "./catalog";
import { Converter } from "opencc-js";
import type { Site } from "../components/Settings";

export const orderNames = ["人气", "更新", "评分", "上架"] as const;
export type Order = (typeof orderNames)[number];
const catalogOrder = {
  人气: "view.html",
  更新: "update.html",
  评分: "rate.html",
  上架: "",
};
const searchOrder = { 人气: "_o1", 更新: "", 评分: "_o3", 上架: "_o2" };
const converters: Partial<Record<Site, ReturnType<typeof Converter>>> = {};

export function normalizeQuery(input: string, site: Site) {
  const text = input.trim().replace(/\s+/g, " ");
  if (!/[\u3400-\u9fff]/.test(text)) return text;
  const convert = (converters[site] ??= Converter(
    site === "www" ? { from: "tw", to: "cn" } : { from: "cn", to: "tw" },
  ));
  return convert(text);
}
export function searchPath(query: string, order: Order) {
  if (!query.trim() || /[\/\\\u0000-\u001f]/.test(query)) return "";
  return "/s/" + encodeURIComponent(query) + searchOrder[order] + ".html";
}

export function catalogPath(values: string[], order: Order) {
  const parts = values.filter(Boolean);
  if (parts.some((value) => !/^[a-z0-9-]+$/.test(value)))
    throw Error("无效分类");
  return (
    "/list/" + (parts.length ? parts.join("_") + "/" : "") + catalogOrder[order]
  );
}

export function recordQuery(previous: string[], input: string) {
  const query = input.trim().replace(/\s+/g, " ");
  if (!query) return previous;
  return [
    query,
    ...previous.filter((value) => value.toLowerCase() !== query.toLowerCase()),
  ].slice(0, 20);
}

// A detail page can link to a year or genre omitted from the main directory.
export function includeCategory(groups: FilterGroup[], tag?: Tag) {
  if (
    !tag ||
    groups.some((group) =>
      group.options.some((option) => option.value === tag.value),
    )
  )
    return groups;
  const label = /^\d{3}[\dx]$/.test(tag.value) ? "年份" : "剧情";
  if (!groups.some((group) => group.label === label))
    return [...groups, { label, options: [tag] }];
  return groups.map((group) =>
    group.label === label
      ? { ...group, options: [...group.options, tag] }
      : group,
  );
}
