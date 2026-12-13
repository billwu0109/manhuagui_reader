import { publicPage } from "./publicPages";
export const readerHeaders = {
  "User-Agent": "ManhuaguiReader/0.2.0 (Unofficial)",
};

import { Region_Required } from "./region.ts";
export async function withSiteRegion<T>(
  origin: string,
  signal: AbortSignal,
  parse: (country?: string) => T,
): Promise<T> {
  try {
    return parse();
  } catch (error) {
    if (!(error instanceof Region_Required)) throw error;
  }
  if (!/^https:\/\/(www|tw)\.manhuagui\.com$/.test(origin))
    throw Error("无效站点");
  const response = await publicPage(
    origin + "/tools/submit_ajax.ashx?action=user_check_login",
    { headers: readerHeaders, signal, credentials: "omit" },
  );
  const country = response.ok ? (await response.json()).country : null;
  if (
    typeof country !== "string" ||
    !/^[A-Z]{2}$/.test(country) ||
    ["XX", "ZZ", "HX"].includes(country)
  )
    throw Error("网站未能确认当前地区，请稍后重试");
  return parse(country);
}
