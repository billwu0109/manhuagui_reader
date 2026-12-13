# 漫画柜阅读器 · Manhuagui Reader

## 简介 / Introduction

这是一款非官方 Android 手机和平板阅读器。可以浏览简繁站点、查看作品详情，直接在应用内阅读章节。此版尚未提供登录、订阅、评论或离线下载。

This unofficial Android reader lets you browse both Chinese editions, view details and read chapters inside the app on phones and tablets. Account features, comments and offline downloads are not included.

## 安装 / Installation

将可信的本地测试包 `manhuagui.apk` 复制到 ARM64 Android 设备，在文件管理器中点开并安装。新版使用独立的应用 ID，与旧预览版可同时安装，旧设置不会迁移。

Transfer the trusted local preview `manhuagui.apk` to an ARM64 Android device and open it in Files to install. The new application ID allows both previews to coexist. Settings from the previous preview do not transfer.

## 使用 / Getting started

首次启动时阅读并确认声明。在「发现」右上角打开设置，选择简体站或繁體站。点封面后，选择官网分组及每 30 个章节的区间。点章节进入阅读器，长按章节名查看完整标题。

Review the notice on first launch. Choose a site under Settings (设置) in the top right of Discover. Tap a cover, choose a group and range of 30, then tap a chapter to read. Hold a chapter title to see it in full.

## 内容提醒 / Content warnings

当漫画柜标记作品为限制级时，先阅读站点原文。仅在满足提示的年龄条件并主动确认后，才会显示章节和继续阅读入口。也可直接返回。离开作品详情后，确认不会保留。

When Manhuagui marks a title as restricted, review its notice. Confirm only if you meet the stated age requirement. Until then the chapter list and resume action remain hidden. You can go back instead. Leaving the title clears the confirmation.

## 阅读 / Reading

- 点击左右边缘或滑动翻页。点中央显示菜单，用滑块跳页。再次点中央隐藏菜单。系统返回键先关闭菜单，再返回目录。
- 双击放大或还原，双指缩放，放大时拖动图片。长按打开本书设置，可选择翻页方向、上下滚动、双页、适应方式、裁边、亮度、暖色和自动翻页等。上下滚动时点顶部或底部换页。
- 菜单右上角可添加或取消书签，在阅读设置底部查看。再次打开作品可点「继续阅读」。进度、书签和设置仅保存在本机。
- 到达末页后再向前翻可进入同组下一章。图片加载失败时点击提示重试。临时缓存可能被清理，重新打开章节需要联网。

Tap the edges or swipe to turn pages. Tap the middle for the slider and controls. Back closes controls before returning to the chapter list. Double-tap or pinch to zoom and drag while enlarged. Long-press for direction, continuous scrolling, spreads, fit, trimming, brightness, warmth and timed turns. In scrolling mode tap the top or bottom to change pages.

Toggle a bookmark at the top right and revisit it from reading settings. Resume from the book details. Progress, bookmarks and settings stay on this device. Turn past the last page to continue within the same group. Tap failed pages to retry. Cached content can be evicted and reopening a chapter requires a connection.

[开发与构建 / Developer guide](documentations/build.md) · [设计说明 / Design notes](documentations/native_feasibility.md)
