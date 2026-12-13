import { requireNativeModule } from "expo";
import type { Site } from "../components/Settings";
const account = requireNativeModule<{
  reactToBook(
    site: Site,
    id: string,
    comment: string | null,
    stars: number,
  ): Promise<string>;
}>("ManhuaguiAccount");
export async function reactToBook(
  site: Site,
  id: string,
  comment: string | null,
  stars: number,
) {
  const response = await account.reactToBook(site, id, comment, stars);
  if (response === "unknown") throw Error("网站暂未确认结果，请稍后查看。");
  const result = JSON.parse(response);
  if (comment !== null ? Number(result.status) !== 1 : result.success !== true)
    throw Error(result.msg || "网站未接受此次操作");
}
