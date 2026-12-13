# 原生优先 Android 客户端可行性 / Native Android feasibility

## 简介 / Introduction

2026-12-12，第一阶段只接入漫画柜，面向 Android 手机和平板。目标是用 React Native 和 TypeScript 构建 Material 3 界面，优先使用原生登录和注册。若原生认证不可行，在应用内打开官网认证页面，只复用本次设备会话，不读取网页密码。游客可以浏览和阅读，订阅和发言时再登录。网站表单不是稳定的公开 API 合约。

The first release targets Android phones and tablets with a native React Native and TypeScript interface following Material 3. Manhuagui is the only source. Guests may browse and read. Require sign-in for subscriptions and posting. Prefer native authentication. If necessary, use the site's own sign-in or registration page and reuse only the resulting on-device session without inspecting password fields. Website forms are subject to change.

## 现场核对与验收 / Observations and acceptance checks

| 功能 / Feature | 已观察 / Observed | 实现后验证 / Test before release |
| --- | --- | --- |
| 登录 / Sign-in | www 和 tw 未登录访问会员中心时转到登录页。用户名或邮箱、密码、记住登录。Both hosts redirect guests to sign-in with username or email, password and remember-me. | 用户在设备自行登录。通过读取书架确认成功，测试过期、退出、重启和切站。Verify shelf access, expiry, logout, restart and host changes on device. |
| 注册 / Registration | 两站都有用户名、密码及确认、邮箱、图片验证码和注册许可协议。Both forms have username, password confirmation, email, image challenge and terms. | 用户在同一会话手动填写验证码并独立同意站点协议。验证错误和刷新后保留非敏感输入。Keep the challenge in-session, require separate consent and preserve non-sensitive input on validation errors. |
| 订阅 / Subscriptions | 官网“加入收藏”→“加入书柜”，书柜“取消订阅”→“确定”。已验证一次往返，原有 34 项及顺序完全恢复。One website round trip restored all 34 entries in order. | App 按作品编号核对所有分页，未加载完成时不判定为未订阅。写入超时先核对状态，禁止重复提交。Reconcile IDs across pages. Treat partial results as unknown. Recheck uncertain writes before retrying. |
| 评论 / Comments | 进入评论区后由 0 变为 8,969 条，支持最新、热门、回复和发表，输入提示 1000 字。After entering the section, the count changed from zero to 8,969. Latest, popular, reply and submit controls were present with a 1,000-character counter. | 分开加载、失败、空列表。超时先刷新，不自动重发。用模拟响应测试提交，公开发言需用户另行确认。Distinguish loading, failure and empty states. Refresh after uncertain writes, never auto-repost. Mock submissions unless separately authorized. |
| 阅读 / Reading | 已在 Android 模拟器验证应用内逐页加载。Native page loading was verified on the Android emulator. | 首先验证章节、页码、连续翻页与恢复位置。若需要网页运行环境，先报告。Verify chapter pages, navigation and position recovery before building gestures. Report any browser dependency. |

## 数据边界 / Data boundaries

仅让设备直连选定的漫画柜站点。应用不复制桌面浏览器会话，不向第三方中转密码，不记录密码、验证码或会话凭证。站点和账号分区保存书架缓存，退出时清理。切换站点时重新验证登录。仅订阅与网站同步。阅读历史、页码和时间留在本机，排除系统云备份。网站本身可能独立记录访问。

Connect directly to the selected site. Never import desktop sessions, proxy credentials or log authentication data. Isolate shelf caches by host and account, purge on logout and revalidate on host changes. Only subscriptions sync. Keep history, page positions and timestamps on device and exclude them from cloud backup. The site may independently record visits.

## 离线设计 / Offline design

首次确认后自动开启下载管理，不自动创建任务。临时缓存可以淘汰，用户保存的章节应独立存放并在清除缓存时保留。若来源允许离线保存，按作品、章节和页码建立任务清单，校验完整后才标记可离线阅读。失败仅重试缺页，进程重启后恢复队列。飞行模式验收包括重启、缺页提示和删除后释放空间。漫画柜页脚明确禁止下载，未确认有授权的离线渠道。本轮未实现下载。

First-run consent enables the manager without starting transfers. Keep evictable cache separate from saved chapters. For permitted offline material, persist a per-page manifest, verify completeness, retry missing pages and recover the queue after restart. Test restart, missing pages and deletion in airplane mode. Manhuagui explicitly prohibits downloads in its footer. No permitted offline channel was verified and no downloader was implemented.

## 参考 / References

- [登录 / Sign-in](https://www.manhuagui.com/user/login) · [注册 / Registration](https://www.manhuagui.com/user/register)
- [繁体登录 / Traditional Chinese sign-in](https://tw.manhuagui.com/user/login) · [繁体注册 / Registration](https://tw.manhuagui.com/user/register)
- [会员书架 / Shelf](https://www.manhuagui.com/user/book/shelf) · [评论样本 / Comment sample](https://www.manhuagui.com/comic/39903/) · [站点声明 / Site notice](https://tw.manhuagui.com/list/view.html)
- [Flutter 参考项目配置 / Reference client configuration](https://github.com/Aoi-hosizora/manhuagui_flutter/blob/39701b77cb0bed789e07c8ce2332905ad2a1948b/lib/config.dart#L47)
