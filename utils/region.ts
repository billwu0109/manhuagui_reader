export class Region_Required extends Error {}
export function checkRegion(blocked: unknown, country?: string) {
  if (!blocked) return;
  if (typeof blocked !== "string" || !/^([A-Z]{2}([,;| ]?))*$/.test(blocked))
    throw Error("无法识别站点的地区提示");
  if (!country) throw new Region_Required("该作品需要网站确认当前地区");
  if (!/^[A-Z]{2}$/.test(country) || blocked.includes(country))
    throw Error("网站未在当前地区开放此作品");
}
