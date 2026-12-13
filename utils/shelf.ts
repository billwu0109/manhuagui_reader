export type Organization = {
  groups: string[];
  membership: Record<string, string>;
  pinned: string[];
};
export const emptyOrganization: Organization = {
  groups: [],
  membership: {},
  pinned: [],
};
export function readOrganization(raw: string | null): Organization {
  if (!raw) return emptyOrganization;
  const { groups, membership, pinned } = JSON.parse(raw);
  if (
    !Array.isArray(groups) ||
    !groups.every((name) => typeof name === "string") ||
    !Array.isArray(pinned) ||
    !pinned.every((path) => typeof path === "string") ||
    typeof membership !== "object" ||
    !membership
  )
    throw Error("Invalid shelf");
  return { groups, membership, pinned };
}
export function renameGroup(
  data: Organization,
  from: string,
  to: string,
): Organization {
  const groups = from
    ? data.groups.map((name) => (name === from ? to : name)).filter(Boolean)
    : [...data.groups, to];
  const membership = { ...data.membership };
  if (from)
    for (const [path, name] of Object.entries(membership))
      if (name === from) {
        if (to) membership[path] = to;
        else delete membership[path];
      }
  return { ...data, groups, membership };
}
export function organizeBooks(
  data: Organization,
  paths: string[],
  action: "pin" | "unpin" | "move" | "remove",
  group = "",
): Organization {
  const selected = new Set(paths);
  const membership = { ...data.membership };
  if (action === "move" || action === "remove")
    for (const path of selected) {
      if (action === "move" && group && data.groups.includes(group))
        membership[path] = group;
      else delete membership[path];
    }
  const remaining = data.pinned.filter((path) => !selected.has(path));
  return {
    ...data,
    membership,
    pinned:
      action === "pin"
        ? [...selected, ...remaining]
        : action === "move"
          ? data.pinned
          : remaining,
  };
}
export function shelfItems<T>(
  items: T[],
  path: (item: T) => string,
  data: Organization,
  filter: string | null,
) {
  const priority = new Map(data.pinned.map((id, index) => [id, index]));
  return items
    .filter(
      (item) =>
        filter === null || (data.membership[path(item)] ?? "") === filter,
    )
    .sort(
      (a, b) =>
        (priority.get(path(a)) ?? Infinity) -
        (priority.get(path(b)) ?? Infinity),
    );
}
