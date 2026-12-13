export type Chapter = { title: string; path: string };
export type Section = { label: string; chapters: Chapter[] };
export type ChapterTab = { label: string; chapters: Chapter[] };
const rangeSize = 30;

// Use numbered transitions only to infer direction. The site determines the
// position of every entry, including unnamed parts and interleaved specials.
function readingOrder(chapters: Chapter[]) {
  let direction = 0;
  let previous: number | undefined;
  for (const chapter of chapters) {
    const match = /^第?\s*(\d+(?:\.\d+)?)\s*[话話回卷集]/u.exec(
      chapter.title.trim(),
    );
    if (!match) continue;
    const current = Number(match[1]);
    if (previous !== undefined) direction += Math.sign(current - previous);
    previous = current;
  }
  return direction < 0 ? [...chapters].reverse() : chapters;
}

export function organizeSections(sections: Section[]) {
  return sections.map(({ label, chapters }) => {
    const ordered = /番外|附[錄录]|特[別别]篇/.test(label)
      ? chapters
      : readingOrder(chapters);
    const tabs: ChapterTab[] = [];
    for (let start = 0; start < ordered.length; start += rangeSize) {
      const page = ordered.slice(start, start + rangeSize);
      const end = start + page.length;
      tabs.push({
        label: end === start + 1 ? String(end) : `${start + 1}～${end}`,
        chapters: page,
      });
    }
    return { label, tabs, count: chapters.length };
  });
}

export function displayedTabs(tabs: ChapterTab[], descending: boolean) {
  if (!descending) return tabs;
  return [...tabs]
    .reverse()
    .map((tab) => ({ ...tab, chapters: [...tab.chapters].reverse() }));
}
