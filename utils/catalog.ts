import { checkRegion } from "./region.ts";
import compression from "lz-string";
import { parseDocument } from "htmlparser2";
import {
  getElementById,
  getElementsByTagName,
  findAll,
  prevElementSibling,
  textContent,
} from "domutils";

export type Tag = { label: string; value: string };
export type Comic = {
  updated?: string;
  path: string;
  title: string;
  cover: string;
  chapter: string;
  score: string;
  authors?: string;
};
export type FilterGroup = {
  label: string;
  options: Tag[];
};
export type Catalog = {
  books: Comic[];
  next?: string;
  filters?: FilterGroup[];
};
export const categories = {
  热门: "/list/view.html",
  最近更新: "/list/update.html",
  最新上架: "/list/",
  高分榜: "/list/rate.html",
};

function readTags(nodes: Parameters<typeof findAll>[1]) {
  const tags = new Map<string, Tag>();
  for (const link of getElementsByTagName("a", nodes)) {
    const value = /^\/list\/([a-z0-9-]+)\/$/.exec(link.attribs.href)?.[1];
    const label = textContent(link)
      .trim()
      .replace(/漫[画畫]$/, "");
    if (value && label && !/^(?:[a-z]|0-9)$/.test(value))
      tags.set(value, { value, label });
  }
  return [...tags.values()];
}
function detailMetadata(
  document: ReturnType<typeof parseDocument>,
  path: string,
) {
  const list = getElementsByClassName("detail-list", document.children)[0];
  if (!list) return {};
  const links = getElementsByTagName("a", list.children);
  const names = (pattern: (href: string) => boolean) =>
    links
      .filter((link) => pattern(link.attribs.href ?? ""))
      .map((link) => textContent(link).trim())
      .filter(Boolean);
  const authors = [
    ...new Set(names((href) => /^\/author\/\d+\/$/.test(href))),
  ].join("、");
  const authorLinks = links
    .filter((link) => /^\/author\/\d+\/$/.test(link.attribs.href))
    .map((link) => ({
      path: link.attribs.href,
      name: textContent(link).trim(),
    }))
    .filter((item) => item.name);
  const title = getElementsByClassName("book-title", document.children)[0];
  const subtitle = getElementsByTagName("h2", title?.children ?? [])[0];
  const aliases = [
    ...new Set(
      [
        ...names((href) => href === path),
        ...(subtitle ? [textContent(subtitle).trim()] : []),
      ].filter(Boolean),
    ),
  ].join("、");
  const statusNode = getElementsByClassName("status", list.children)[0];
  const description = statusNode ? textContent(statusNode) : "";
  const status = description.match(
    /已完[结結]|[连連][载載]中?|已完[成結]|休刊中?|暂停更新/,
  )?.[0];
  const updated = description.match(/\d{4}-\d{2}-\d{2}/)?.[0];
  const tags = readTags(list.children);
  return {
    ...(tags.length ? { tags } : {}),
    ...(authors ? { authors, authorLinks } : {}),
    ...(aliases ? { aliases } : {}),
    ...(status ? { status } : {}),
    ...(updated ? { updated } : {}),
  };
}

function filtersFrom(document: ReturnType<typeof parseDocument>) {
  const labels = {
    area: "地区",
    genre: "剧情",
    age: "受众",
    year: "年份",
    letter: "首字母",
    status: "状态",
  };
  const blocks = getElementsByClassName("filter", document.children);
  const groups: FilterGroup[] = [];
  for (const [key, label] of Object.entries(labels)) {
    const block = blocks.find((node) =>
      node.attribs.class.split(/\s+/).includes(key),
    );
    if (!block) continue;
    const options = getElementsByTagName("a", block.children).flatMap(
      (link) => {
        const value = /^\/list\/([a-z0-9-]+)\/$/.exec(link.attribs.href)?.[1];
        return value ? [{ value, label: textContent(link).trim() }] : [];
      },
    );
    if (options.length) groups.push({ label, options });
  }
  return groups;
}

function nextPath(href: string | undefined, search: boolean) {
  if (!href) return;
  if (!search)
    return /^\/list\/(?:[a-z0-9_-]+\/)?[a-z0-9_]+\.html$/.test(href)
      ? href
      : undefined;
  if (/^\/author\/\d+\/index_p\d+\.html$/.test(href)) return href;
  const segment = /^\/s\/([^/?#\\]+_p\d+)\.html$/.exec(href)?.[1];
  if (!segment) return;
  try {
    const decoded = decodeURIComponent(segment);
    if (!/[\/\\\u0000-\u001f]/.test(decoded))
      return "/s/" + encodeURIComponent(decoded) + ".html";
  } catch {
    return;
  }
}

export function parseCatalog(html: string, search = false): Catalog {
  const document = parseDocument(html);
  const list = search
    ? getElementsByClassName("book-result", document.children)[0]
    : getElementById("contList", document.children);
  const empty =
    !!getElementById("PanelNoResult", document.children) ||
    getElementsByClassName("result-count", document.children).some((node) =>
      /(?:共查找到|共有)\s*0\s*部/.test(textContent(node)),
    );
  if (!list && !empty) throw new Error("未找到作品列表，请稍后再试");
  const books: Comic[] = [];
  const seen = new Set<string>();
  for (const row of getElementsByTagName("li", list?.children ?? [])) {
    const link = getElementsByClassName("bcover", row.children)[0];
    if (!link) continue;
    const { href: path, title } = link.attribs;
    if (!title || !/^\/comic\/\d+\/$/.test(path) || seen.has(path)) continue;
    seen.add(path);
    const image = getElementsByTagName("img", link.children)[0]?.attribs;
    const source = image?.["data-src"] || image?.src || "";
    const cover = /^(https:)?\/\/[a-z0-9.-]+\.mhgui\.com\//i.test(source)
      ? source.replace(/^\/\//, "https://")
      : "";
    const latest = getElementsByClassName("tt", link.children)[0];
    const score = search
      ? getElementsByTagName(
          "strong",
          getElementsByClassName("score-avg", row.children)[0]?.children ?? [],
        )[0]
      : getElementsByTagName("em", row.children)[0];
    const authors = search
      ? getElementsByTagName("a", row.children)
          .filter((node) => /^\/author\/\d+\/$/.test(node.attribs.href))
          .map((node) => textContent(node).trim())
          .join("、")
      : "";
    books.push({
      path,
      title,
      cover,
      chapter: latest ? textContent(latest) : "",
      score: score ? textContent(score) : "",
      ...(authors ? { authors } : {}),
    });
  }
  if (!books.length && !empty) throw new Error("暂时无法读取目录");
  const next = getElementsByTagName("a", document.children).find((link) =>
    /^下一[頁页]/.test(textContent(link).trim()),
  )?.attribs.href;
  const filters = search ? [] : filtersFrom(document);
  return {
    books,
    next: nextPath(next, search),
    ...(filters.length ? { filters } : {}),
  };
}

type DetailsData = {
  authorLinks?: { path: string; name: string }[];
  tags?: Tag[];
  authors?: string;
  aliases?: string;
  status?: string;
  updated?: string;
  introduction: string;
  sections: { label: string; chapters: { path: string; title: string }[] }[];
  warning?: { message: string; action: string; confirm: () => DetailsData };
  confirmedFor?: string;
};
export function parseDetails(
  html: string,
  path: string,
  country?: string,
): DetailsData {
  const document = parseDocument(html);
  const metadata = detailMetadata(document, path);
  const introduction =
    getElementById("intro-all", document.children) ??
    getElementById("intro-cut", document.children);
  const notice = getElementById("erroraudit_show", document.children);
  const confirmation = getElementById("checkAdult", document.children);
  const description = introduction ? textContent(introduction).trim() : "";
  const packed = getElementById("__VIEWSTATE", document.children)?.attribs
    .value;
  const region = /\bblock_cc["']?\s*:\s*["']([^"']*)["']/.exec(html);
  function reveal() {
    checkRegion(region?.[1], country);
    if (packed && packed.length > 500000) throw Error("章节列表数据过大");
    const content = packed ? compression.decompressFromBase64(packed) : html;
    if (!content || content.length > 4000000) throw Error("无法读取章节列表");
    const sections = parseSections(parseDocument(content), path);
    if (!sections.length) throw Error("未能加载章节，请稍后再试");
    return { ...metadata, introduction: description, sections };
  }
  if (confirmation) {
    if (region?.[1] && /^[A-Z]{2}([,;| ]?[A-Z]{2})*$/.test(region[1]))
      checkRegion(region[1], country);
    const paragraph = notice && getElementsByTagName("p", notice.children)[0];
    const message = paragraph ? textContent(paragraph).trim() : "";
    const action = textContent(confirmation).trim();
    return {
      ...metadata,
      introduction: description,
      sections: [],
      warning: {
        message:
          message ||
          "本作品含有不适合未成年人阅读的内容。仅限法定年龄超过 18 岁的读者继续。",
        action: action || "确认并继续阅读",
        confirm() {
          return { ...reveal(), confirmedFor: path };
        },
      },
    };
  }
  if (packed && notice && region) return reveal();
  return {
    ...metadata,
    introduction: description,
    sections: parseSections(document, path),
  };
}

function parseSections(
  document: ReturnType<typeof parseDocument>,
  path: string,
) {
  const groups = getElementsByClassName("chapter-list", document.children);
  const sections = groups
    .map((group) => {
      let heading = prevElementSibling(group);
      while (
        heading &&
        heading.name !== "h4" &&
        !heading.attribs.class?.split(/\s+/).includes("chapter-list")
      )
        heading = prevElementSibling(heading);
      const label =
        heading?.name === "h4" ? textContent(heading).trim() : "章节";
      const chapters = getElementsByTagName("a", group.children)
        .filter(
          (link) =>
            link.attribs.href?.startsWith(path) &&
            /^\d+\.html$/.test(link.attribs.href.slice(path.length)),
        )
        .map((link) => ({
          path: link.attribs.href,
          title: link.attribs.title || textContent(link),
        }));
      return { label, chapters };
    })
    .filter((section) => section.chapters.length);
  return sections;
}

function getElementsByClassName(
  name: string,
  nodes: Parameters<typeof findAll>[1],
) {
  return findAll(
    (element) => element.attribs.class?.split(/\s+/).includes(name) ?? false,
    nodes,
  );
}
