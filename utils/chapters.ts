export type Chapter = { title: string; path: string };
export type Section = { label: string; chapters: Chapter[] };
export type ChapterTab = { label: string; chapters: Chapter[] };
const rangeSize = 30;

function chapterNumber(chapter: Chapter) {
  const match = /^第?\s*(\d+(?:\.\d+)?)\s*[话話回卷集]/u.exec(
    chapter.title.trim(),
  );
  return match ? Number(match[1]) : Infinity;
}

export function organizeSections(sections: Section[]) {
  return sections.map(({ label, chapters }) => {
    // Only the site's headings define groups. Keep non-numeric extras in source order.
    const ordered = /番外|附[錄录]|特[別别]篇/.test(label)
      ? chapters
      : [...chapters].sort(
          (left, right) => chapterNumber(left) - chapterNumber(right),
        );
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

export function searchChapters(sections: Section[], input: string) {
  const normalize = (value: string) =>
    value.toLowerCase().replace(/話/g, "话").replace(/\s/g, "");
  const query = normalize(input);
  if (!query) return [];
  const numeric = /^\d+(?:\.\d+)?$/.test(query);
  return sections.flatMap(({ label, chapters }) =>
    chapters
      .filter((chapter) =>
        numeric
          ? (chapter.title.match(/\d+(?:\.\d+)?/g) ?? []).some(
              (value) => Number(value) === Number(query),
            )
          : normalize(chapter.title).includes(query),
      )
      .map((chapter) => ({ ...chapter, label })),
  );
}
