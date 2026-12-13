import { parseDocument } from "htmlparser2";
import {
  getElementById,
  getElementsByTagName,
  findAll,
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

export function parseDetails(html: string, path: string) {
  const document = parseDocument(html);
  const introduction =
    getElementById("intro-all", document.children) ??
    getElementById("intro-cut", document.children);
  const groups = getElementsByClassName("chapter-list", document.children);
  const chapters = groups.flatMap((group) =>
    getElementsByTagName("a", group.children)
      .filter(
        (link) =>
          link.attribs.href?.startsWith(path) &&
          /^\d+\.html$/.test(link.attribs.href.slice(path.length)),
      )
      .map((link) => ({
        path: link.attribs.href,
        title: link.attribs.title || textContent(link),
      })),
  );
  return {
    introduction: introduction ? textContent(introduction).trim() : "",
    chapters,
  };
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
