import compression from "lz-string";
import { parseDocument } from "htmlparser2";
import {
  getElementById,
  getElementsByTagName,
  findAll,
  prevElementSibling,
  textContent,
} from "domutils";

export type Comic = {
  path: string;
  title: string;
  cover: string;
  chapter: string;
  score: string;
};
export type Catalog = { books: Comic[]; next?: string };
export const categories = {
  热门: "/list/view.html",
  最近更新: "/list/update.html",
  最新上架: "/list/",
  高分榜: "/list/rate.html",
};

export function parseCatalog(html: string): Catalog {
  const document = parseDocument(html);
  const list = getElementById("contList", document.children);
  if (!list) throw new Error("未找到作品列表，请稍后再试");
  const books: Comic[] = [];
  for (const link of getElementsByClassName("bcover", list.children)) {
    const { href: path, title } = link.attribs;
    if (!title || !/^\/comic\/\d+\/$/.test(path)) continue;
    const image = getElementsByTagName("img", link.children)[0]?.attribs;
    const source = image?.["data-src"] || image?.src || "";
    const cover = /^(https:)?\/\/[a-z0-9.-]+\.mhgui\.com\//i.test(source)
      ? source.replace(/^\/\//, "https://")
      : "";
    const latest = getElementsByClassName("tt", link.children)[0];
    const score = getElementsByTagName("em", link.parent?.children ?? [])[0];
    books.push({
      path,
      title,
      cover,
      chapter: latest ? textContent(latest) : "",
      score: score ? textContent(score) : "",
    });
  }
  if (!books.length) throw new Error("暂时无法读取目录");
  const next = getElementsByTagName("a", document.children).find((link) =>
    /^下一[頁页]/.test(textContent(link).trim()),
  )?.attribs.href;
  return {
    books,
    next: next && /^\/list\/[a-z0-9_]+\.html$/.test(next) ? next : undefined,
  };
}

type DetailsData = {
  introduction: string;
  sections: { label: string; chapters: { path: string; title: string }[] }[];
  warning?: { message: string; action: string; confirm: () => DetailsData };
  confirmedFor?: string;
};
export function parseDetails(html: string, path: string): DetailsData {
  const document = parseDocument(html);
  const introduction =
    getElementById("intro-all", document.children) ??
    getElementById("intro-cut", document.children);
  const notice = getElementById("erroraudit_show", document.children);
  const confirmation = getElementById("checkAdult", document.children);
  const description = introduction ? textContent(introduction).trim() : "";
  if (confirmation) {
    const paragraph = notice && getElementsByTagName("p", notice.children)[0];
    const message = paragraph ? textContent(paragraph).trim() : "";
    const action = textContent(confirmation).trim();
    const packed = getElementById("__VIEWSTATE", document.children)?.attribs
      .value;
    const region = /\bblock_cc["']?\s*:\s*["']([^"']*)["']/.exec(html);
    return {
      introduction: description,
      sections: [],
      warning: {
        message:
          message ||
          "本作品含有不适合未成年人阅读的内容。仅限法定年龄超过 18 岁的读者继续。",
        action: action || "确认并继续阅读",
        confirm() {
          if (region?.[1]) throw Error("该作品有地区限制，暂无法确认可用性");
          if (packed && packed.length > 500000) throw Error("章节列表数据过大");
          const content = packed
            ? compression.decompressFromBase64(packed)
            : html;
          if (!content || content.length > 4000000)
            throw Error("无法读取章节列表");
          const sections = parseSections(parseDocument(content), path);
          if (!sections.length) throw Error("未能加载章节，请稍后再试");
          return { introduction: description, sections, confirmedFor: path };
        },
      },
    };
  }
  return { introduction: description, sections: parseSections(document, path) };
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
