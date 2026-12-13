# 漫画柜阅读器 · Manhuagui Reader

## 简介 / Introduction

这是一款非官方 Android 手机和平板阅读器。可以浏览简繁站点、查看作品详情，直接在应用内阅读章节。登录后可以查看、添加和取消漫画柜订阅。也可以查看评论、登录发言和管理本机离线章节。

This unofficial Android reader lets you browse both Chinese editions, view details and read chapters inside the app on phones and tablets. Sign in to view, add or remove subscriptions. You can also browse discussions, post after signing in and manage offline chapters.

## 安装 / Installation

将可信的本地测试包 `manhuagui.apk` 复制到 ARM64 Android 设备，在文件管理器中点开并安装。新版使用独立的应用 ID，与旧预览版可同时安装，旧设置不会迁移。

Transfer the trusted local preview `manhuagui.apk` to an ARM64 Android device and open it in Files to install. The new application ID allows both previews to coexist. Settings from the previous preview do not transfer.

## 使用 / Getting started

首次启动时阅读并确认声明，再选择 https://www.manhuagui.com 或 https://tw.manhuagui.com 。登录和开启通知都可以跳过。以后可在「我的」→「设置」中切换站点。点封面后，选择网站分组及每 30 个章节的区间。点章节进入阅读器，长按章节名查看完整标题。

Review and accept the notice on first launch, then choose a site. You can skip sign-in and notification permission. Change sites later under My → Settings. Tap a cover, choose a group and range of 30, then tap a chapter to read. Hold a chapter title to see it in full.

「首页」浏览漫画，「书架」默认按最近阅读时间显示本机进度。点书架里的漫画，再点「继续阅读」回到上次的页码。只有进入阅读器时底栏才会隐藏。

Use Home (首页) to browse. Library (书架) lists recently read titles on this device, newest first. Tap a title and then Continue reading (继续阅读) to resume. The bottom bar stays visible until you open the reader.

在首页点「继续阅读」回到上次的章节和页码。需要确认内容提示时，请先阅读提示。分类结果页右上角的按钮可以切换单列和网格，筛选条件保持不变。

Tap Continue reading on Home to resume at the last page. Review any content warning first. On category results, use the top-right layout button to switch between a list and a grid without changing filters.

在「我的订阅」和「最近阅读」点文件夹按钮筛选、新建、重命名或删除分组。长按作品可多选、置顶、取消置顶或移动分组。分组和置顶仅保存在本机，订阅按站点和账号区分。删除分组会把漫画移回「未分组」。

批量取消订阅会同步到网站。「最近阅读」中可删除所选记录，或点清扫图标清空全部记录。删除记录会移除页码和已读标记，保留下载、订阅和阅读设置。

In Subscriptions or Recent reading, tap the folder to filter, create, rename or delete groups. Hold a title to select several books, pin, unpin or move them. Groups and pins stay on this device, separated by site and account for subscriptions. Deleting a group returns its books to Ungrouped.

Batch unsubscribing changes your website subscriptions. In Recent reading, delete selected records or tap the sweep icon to clear all history. This removes page positions and read markers while keeping downloads, subscriptions and reader settings.

「我的订阅」在最新章节变化时显示「已更新」，下一行显示上次阅读的章节和页码。首次加载会记录最新章节，若更新日期晚于本机上次阅读日期，也会提示更新。打开最新章节开始阅读后标记消失。单行本与单话不会合并计数。

My subscriptions highlights a change to the latest chapter and shows your last chapter and page below it. On first load, an update dated after your last reading day is also highlighted. Start reading the latest chapter to clear the marker. Volumes and individual chapters are not added together.

左右滑动可切换书架标签。点排序按钮选择最近更新、最近添加、最近阅读或书名。订阅按已加载的作品排序，添加时间从本机成功订阅时开始记录。阅读记录和下载使用本机已知的作品更新日期。下载还可以按占用空间排序。各列表分别记住选择。

Swipe between library tabs. Use the sort button to order by update, addition, reading time or title. Subscriptions sort across loaded pages and track additions made on this device. History and downloads use the last known update dates. Downloads also support sorting by size. Each list remembers its own order.

「书架」默认显示「最近阅读」。切到「我的订阅」查看当前站点的网站书架，点「刷新」重新获取第一页，向下滚动时自动加载后续内容。点右上角的图标可在网格与列表之间切换，应用会记住选择。需要登录时，点「前往我的」→「漫画柜账号」。应用不会把本机进度上传到书架。

Library opens on Recent reading (最近阅读). Choose My subscriptions (我的订阅) to see the current site’s shelf. Refresh (刷新) reloads the first page. Scroll down to load more. The top-right button switches between grid and list layouts. The app remembers your choice. If prompted, open My (我的) and sign in. Local progress stays on your device.

在详情页点「添加订阅」可将作品加入当前站点的书架。要移除作品，点「取消订阅」并确认。若网络中断，点「重新检查订阅」核对网站状态。取消订阅不影响本机阅读记录。

On a title’s details page, tap Add subscription (添加订阅) to save it to the current website’s shelf. Tap Unsubscribe (取消订阅) and confirm to remove it. After a network interruption, check the subscription again (重新检查订阅). Removing a title keeps local reading progress intact.

## 搜索与分类 / Search and filters

在首页点「搜索」，输入漫画名或作者。应用会按当前站点转换简繁体。按键盘搜索键或打开搜索结果后，最近 20 个搜索词会保存在本机。清空输入框可查看、删除或清空历史。

Tap Search (搜索) on Home and enter a title or author. The app converts Chinese text for the selected site. Submitting a query or opening a result saves the term on this device. Clear the input to review or delete the last 20 terms.

点底栏「分类」可组合地区、剧情、受众、年份和连载状态，再点「查看作品」。搜索和分类结果均可按人气、更新、评分或上架时间排序，向下滚动自动加载更多。

Tap Categories (分类) in the bottom bar to combine region, genre, audience, year and publication status. Tap View titles (查看作品) to apply. Both search and category results support sorting by popularity, update time, rating or date added. Scroll down for more.

在作品详情页点年份、地区或剧情标签，就能看到同类作品。点右上角「筛选」可继续添加条件。

Tap a year, region or genre on a title’s detail page to browse matching titles. Tap Filter (筛选) to narrow the results.

切换底栏时，分类页会保留未提交的选项、已应用的条件、排序和浏览位置。更换站点会重置分类。点详情页标签会打开该标签对应的新筛选。

Switching bottom tabs preserves draft filters, applied choices, sort order and scroll position. Changing sites resets the category page. Tapping a detail tag starts a new filter.

## 章节与分享 / Chapters and sharing

在详情页点「正序」或「倒序」切换章节排列。章节下方显示上次读到的页码，停在末页时标为「已读」。点「分享」可通过系统菜单分享网站链接。

Tap the chapter order button to reverse the list. Each visited chapter shows your last page or a read label when you stopped on the final page. Tap Share (分享) to open the system share sheet with the official link.

## 外观 / Appearance

在「我的」→「设置」→「外观」选择跟随设备、浅色或深色。阅读器背景等设置对所有漫画生效，在线和离线阅读共用。

In My → Settings → Appearance, follow the device or choose light or dark mode. Reader preferences, including the background, apply to all titles online and offline.

## 作者与评分 / Authors and ratings

点作者名查看该作者的作品。点评分选择一至五星，确认后提交到当前站点。作品均分仍按十分制显示。

Tap an author to browse their works. Tap the score to choose one to five stars and confirm submission. The overall score uses a ten-point scale.

## 评论 / Comments

向下滚动到章节下方可预览热门评论，切换到最新或点拇指点赞。点「写评论」或「查看全部评论」进入完整讨论。登录后可发表或回复，确认后内容会公开发布到当前站点。网络中断时，先刷新最新评论核对结果，避免重复发送。

Scroll past the chapters to preview popular comments, switch to recent comments or tap the thumbs-up button. Open the full discussion to see more. Sign in to post or reply. Confirming publishes your text publicly on the selected site. If the connection drops, refresh the latest comments before trying again.

## 下载与离线阅读 / Downloads and offline reading

漫画柜声明禁止下载。使用前请遵守站点规则，只保存获授权且允许下载的内容。新版会重新显示使用声明。同意后可以手动选择章节，应用不会自动下载漫画。

Manhuagui states that downloads are prohibited. Follow the site rules and save only material you have permission to download. The updated notice opens once on upgrade. Accepting it enables manual selection without starting any downloads.

在「我的」→「设置」→「下载与缓存」开启「仅 Wi-Fi 下载」后，下载队列会等待可用的 Wi-Fi，并在重新连接后继续。默认关闭，移动网络可能产生流量费用。切换设置前已经发出的请求可能仍会完成。系统停止服务或强制关闭应用后，请重新打开下载管理继续。

Turn on Wi-Fi only in My → Settings → Downloads and cache to wait for Wi-Fi and resume on reconnection. This is off by default, so mobile data charges may apply. Requests already in flight may finish. If Android stops the service or the app is force-closed, resume tasks from Downloads.

这里也能查看离线文件和阅读图片缓存占用，调整图片缓存上限或清理缓存。清理只影响临时阅读图片，不会删除下载、阅读记录或账号信息。

Check offline storage and temporary page cache usage here. Adjust the cache limit or clear cached reading images without removing downloads, reading history or accounts.

在详情页点「下载」，勾选一章或多章后点「下载所选章节」。在「我的」→「下载管理」查看进度、暂停、继续、重试或移除。任务逐页处理，暂停或取消时，当前请求可能仍在进行。切换到其他应用后下载可继续。允许通知后可在系统通知栏看到进度。重启后未完成的任务会暂停，需点「继续」。遇到错误时，队列会暂停，请检查网络和可用空间。

Tap Download (下载) in details, select one or more chapters and confirm. Open My (我的) → Downloads (下载管理) to pause, resume, retry or remove tasks. The current page request may finish after pausing or cancelling. Downloads can continue while using another app. Allow notifications to see progress. Resume unfinished tasks manually after a restart. If a transfer fails, check connectivity and storage before resuming the queue.

选章时可跨分组勾选，右下角图标区分已选、任务中和已下载。进入「下载管理」后点封面查看该书的章节，点「在线详情」进入下载来源站的作品页，断网时点「离线阅读」。已下载的章节在详情页标有 ↓，阅读时优先打开已下载的章节，其余章节在线加载。离线文件保存在应用私有空间，删除文件会保留阅读进度。卸载应用会移除本机数据。

Select across groups and check each tile’s corner for its status. In Downloads, tap a cover for saved chapters. Open the original title with Online details (在线详情) or read a saved chapter offline. A ↓ marks saved chapters in details. The reader prefers completed downloads and loads other chapters online. Removing private offline files preserves progress. Uninstalling removes local app data.

## 返回手势 / Back gestures

在支持预测式返回并启用手势导航的 Android 14 及以上设备上，从屏幕边缘向内滑动可预览上一级页面。滑回边缘可以取消。阅读时先关闭设置面板和工具栏，再返回章节列表。使用返回键也能逐级返回。

On supported Android 14 and newer devices with gesture navigation, swipe inward from either edge to preview the previous screen. Slide back to the edge to cancel. Close the reading settings and controls before returning to the chapters. The Back button follows the same order.

## 登录与退出 / Signing in and out

在「我的」点「漫画柜账号」，核对站点后用漫画柜用户名或邮箱和密码登录。登录成功后窗口自动关闭，短暂显示「登录成功」。在「我的」和账号页面可查看网站头像与用户名。浏览和阅读无需登录。

勾选「记住登录」可在本机加密保存网站允许保留的会话。应用不保存密码。各站点分别登录，切换站点后打开「账号」可检查状态。「退出此站登录」仅清除本应用中当前站点的登录状态。

Open Account (漫画柜账号) under My (我的), check the site and enter your Manhuagui username or email and password. The sign-in window closes automatically and briefly shows 登录成功 (Signed in). Your profile and account screen show your website avatar and username. Browsing and reading are available to guests.

Remember me (记住登录) encrypts persistent session cookies on this device. The app does not store passwords. Each site has a separate session. Open Account after switching sites to check its status. Signing out clears only the current site’s session in this app.

## 内容提醒 / Content warnings

当漫画柜标记作品为限制级时，先阅读站点原文。仅在满足提示的年龄条件并主动确认后，才会显示章节和继续阅读入口。也可直接返回。离开作品详情后，确认不会保留。

When Manhuagui marks a title as restricted, review its notice. Confirm only if you meet the stated age requirement. Until then the chapter list and resume action remain hidden. You can go back instead. Leaving the title clears the confirmation.

## 阅读 / Reading

- 点击左右边缘或滑动翻页。点中央显示菜单和系统状态栏，用滑块跳页。再次点中央隐藏菜单和状态栏。系统返回键先关闭菜单，再返回目录。
- 双击放大或还原，双指缩放，放大时拖动图片。长按打开全局阅读设置，可选择翻页方向、上下滚动、双页、适应方式、裁边、亮度、暖色和自动翻页等。上下滚动时点顶部或底部换页。
- 阅读菜单右上角点「订阅」可订阅整部作品，点「已订阅」并确认可取消。这里与详情页共用网站订阅状态。再次打开作品可点「继续阅读」。进度和阅读设置仅保存在本机。
- 到达末页后再向前翻可进入同组下一章。图片加载失败时点击提示重试。临时缓存可能被清理，重新打开章节需要联网。

Tap the edges or swipe to turn pages. Tap the middle to show or hide the controls and system status bar. Back closes controls before returning to the chapter list. Double-tap or pinch to zoom and drag while enlarged. Long-press for direction, continuous scrolling, spreads, fit, trimming, brightness, warmth and timed turns. In scrolling mode tap the top or bottom to change pages.

Use Subscribe (订阅) in the top-right reader menu to follow the title. Tap Subscribed (已订阅) and confirm to unsubscribe. This shares the subscription state with the details page. Resume from the book details. Progress and reading settings stay on this device. Turn past the last page to continue within the same group. Tap failed pages to retry. Cached content can be evicted and reopening a chapter requires a connection.

[开发与构建 / Developer guide](documentations/build.md) · [设计说明 / Design notes](documentations/native_feasibility.md)

## 语言与通知 / Language and notifications

首次使用默认简体中文，系统使用台湾、香港或澳门繁体中文时自动切换为繁体。在「我的」→「设置」选择简体中文或繁體中文。界面语言不会切换网站，也不会改写漫画、书名或评论。

The initial language is Simplified Chinese unless your system uses Traditional Chinese, including Taiwan, Hong Kong and Macao. In My → Settings, choose Simplified or Traditional Chinese. This changes the interface independently of the site and leaves comics, titles and comments unchanged.

在「设置」→「实验室」开关新章节通知、选择订阅检查间隔，或点「立即检查」。自动检查默认关闭，需要登录当前站点并勾选「记住登录」。首次成功检查只记录已有章节，以后发现最新章节变化时才提醒。Android 可能因网络或省电策略推迟检查。

In Settings → Labs, toggle new chapter alerts, choose a subscription check interval or check now. Automatic checks are off by default. Sign in to the current site with Remember me enabled. The first successful check records existing chapters silently. Later checks notify you when the latest chapter changes. Android may defer checks to save power or wait for connectivity.

在「设置」→「通知」分别控制下载完成和下载失败提醒。请允许 Android 系统通知。下载提醒按章节显示，关闭它们不影响下载。

Settings → Notifications provides separate switches for completed downloads and failed downloads. Allow Android notifications to receive them. Download alerts are per chapter and can be disabled without interrupting transfers.
