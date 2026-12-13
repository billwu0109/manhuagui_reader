import { checkRegion } from "./region.ts";
import compression from "lz-string";

const alphabet =
  "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

// Read the site's dictionary as data. Never evaluate remote JavaScript.
function unpack(html: string) {
  const packed =
    /return p;\}\('((?:[^'\\]|\\.)*)',(\d+),(\d+),'([A-Za-z0-9+/=]+)'/.exec(
      html,
    );
  if (
    !packed ||
    packed[1].length > 500000 ||
    packed[4].length > 64000 ||
    Number(packed[3]) > 15000 ||
    Number(packed[2]) < 2 ||
    Number(packed[2]) > 62
  )
    throw Error("无法识别章节数据");
  const radix = Number(packed[2]);
  const dictionary = compression.decompressFromBase64(packed[4])?.split("|");
  if (!dictionary?.length) throw Error("章节数据不完整");
  const body = packed[1]
    .replace(/\\(['\\])/g, "$1")
    .replace(/\b[a-zA-Z0-9]+\b/g, (word) => {
      if (word.length > 4) return word;
      let index = 0;
      for (const character of word) {
        const digit = alphabet.indexOf(character);
        if (digit >= radix) return word;
        index = index * radix + digit;
      }
      return dictionary[index] || word;
    });
  const json = /SMH\.imgData\((\{.*\})\)\.preInit\(/s.exec(body)?.[1];
  if (!json) throw Error("章节格式发生变化");
  return JSON.parse(json);
}

// Some chapters mix plain Unicode directories with already escaped filenames.
function imageSegment(segment: string) {
  const encoded = encodeURIComponent(segment).replace(
    /%25([0-9a-f]{2})/gi,
    "%$1",
  );
  const decoded = decodeURIComponent(encoded);
  if (decoded === "." || decoded === ".." || /[\\/\u0000-\u001f]/.test(decoded))
    throw Error("无效的图片路径");
  return encoded;
}

export function chapterPages(
  html: string,
  chapter: string,
  confirmedFor?: string,
  country?: string,
) {
  const confirmed =
    !!confirmedFor &&
    chapter.slice(0, chapter.lastIndexOf("/") + 1) === confirmedFor;
  if (html.length > 2000000) throw Error("章节数据过大");
  if (!confirmed && /id\s*=\s*["']checkAdult["']/i.test(html))
    throw Error("本章节需要站点确认，暂无法阅读");
  const data = unpack(html);
  checkRegion(data.block_cc, country);
  // Both 0 and 1 occur on readable chapters. A zero alone does not signal denial.
  if (
    data.status !== 0 &&
    data.status !== 1 &&
    !(data.status === 2 && confirmed)
  )
    throw Error("无法识别章节状态");
  if (
    chapter !== "/comic/" + data.bid + "/" + data.cid + ".html" ||
    !Array.isArray(data.files) ||
    data.files.length !== data.len ||
    !data.len ||
    data.len > 3000
  )
    throw Error("章节信息不匹配");
  if (
    typeof data.path !== "string" ||
    !data.path.startsWith("/") ||
    data.path.includes("..") ||
    !data.sl?.m ||
    !Number.isFinite(data.sl.e)
  )
    throw Error("无效的图片信息");
  const query = "?e=" + data.sl.e + "&m=" + encodeURIComponent(data.sl.m);
  const directory = data.path.split("/").map(imageSegment).join("/");
  return data.files.map((name: unknown) => {
    if (
      typeof name !== "string" ||
      /[\\/]/.test(name) ||
      !name.match(/\.(webp|png|jpeg|jpg|gif|avif)$/i)
    )
      throw Error("无效的图片名称");
    return "https://us.hamreus.com" + directory + imageSegment(name) + query;
  }) as string[];
}
