# 构建 Android 预览版 / Build the Android preview

## 简介 / Introduction

此流程在 macOS 本地生成内含 JavaScript 的 ARM64 APK。使用 Expo 生成的调试密钥签名，仅供测试。不要用此签名发布。原生目录由配置生成，避免直接修改。

This macOS workflow bundles JavaScript into an ARM64 preview APK with Expo's generated debug signing configuration. Do not distribute it as a production release. Change the Expo configuration instead of editing generated native folders.

## 环境 / Environment

安装 Node.js 24 和 npm 11、Android Studio（本次使用内置 JBR 25）、Android SDK Platform 37、Build Tools 37.0.0、platform-tools 和 NDK 27.1.12297006、CMake 3.22.1。使用 SDK Manager 完成许可和组件安装。若安装位置不同，设置 JAVA_HOME 与 ANDROID_HOME。构建脚本优先使用本机项目工具目录 ~/.local/share/manhuagui-tools/node/bin，其他机器可使用 PATH 中的 Node。

Install Node.js 24, npm 11, Android Studio with its bundled JBR (25 here), SDK Platform 37, Build Tools 37.0.0, platform-tools and NDK 27.1.12297006 and CMake 3.22.1 via SDK Manager. Set JAVA_HOME and ANDROID_HOME for custom locations. The script prefers the project tool directory above and otherwise uses Node on PATH.

## 验证 / Verification

在仓库根目录执行以下命令。测试使用合成页面，不写入真实账号。首次构建需要联网。Run from the repository root. Parser tests use synthetic pages without account writes. The first build requires network access.

```bash
export PATH="$HOME/.local/share/manhuagui-tools/node/bin:$PATH"
npm ci
npm test
./scripts/build-preview.sh
```

输出 / Output — `build/manhuagui.apk`

用 ARM64 模拟器检查首次声明、再次启动、分页和横竖屏。Verify the notice, relaunch, pagination and rotation on an ARM64 emulator.

## 原生阅读器 / Native reader

应用 ID 为 `com.manhuagui.reader`。阅读器由本地 Expo 模块 `modules/reader` 提供，因此需要重新构建原生 APK，不能用 Expo Go 测试。若已有旧版生成目录，请先备份原生改动，再重新生成 Android 工程并检查 applicationId。

The application ID is `com.manhuagui.reader`. The local Expo module in `modules/reader` requires a native build. Expo Go lacks this view. Back up native edits before regenerating a previous Android project and check the resulting application ID.

目录使用官网分组。TypeScript 只解析章节数据，不执行网站代码。Kotlin 按视口绘制图片，两个工作线程负责图片请求和解码。内存按位图大小淘汰，磁盘缓存由 HTTP 响应策略决定，上限 128 MiB。按流量计费时仅向前预取。长图按区域解码，不自动裁白边。本机阅读进度按作品和章节记录到页。详情页与阅读器共用作品的官网订阅状态。

TypeScript preserves the site's chapter groups and reads data without executing site scripts. Kotlin draws visible pages with two workers for loading and decoding. The memory cache accounts for bitmap size. HTTP cache directives govern the 128 MiB disk cache. Metered connections prefetch forward only. Tall images are decoded in strips without margin trimming. Reading position is stored locally per title, chapter and page. The reader and details page share a single website subscription state per title.

## 搜索与分类 / Search and filters

搜索词在本机通过 [opencc-js](licenses/opencc-js/LICENSE) 转换，词典许可见[第三方声明](licenses/opencc-js/THIRD_PARTY_LICENSES.md)。输入停顿 550 毫秒或提交后，应用才会直接查询所选站点。分类条件来自站点目录，按原顺序拼接。运行 `npm test` 可离线检查搜索结果解析、历史、简繁转换及分页。

The app converts queries locally with opencc-js. See the license and dictionary notices linked above. Requests go directly to the selected site after a 550 ms pause or explicit submission. Filter values follow the order in the site directory. Run `npm test` offline to check result parsing, history, conversion and pagination.

## 评论与离线任务 / Discussions and offline tasks

评论列表按需从当前站点读取。发言复用原生会话，先检查登录，再按官网表单提交一次。测试只核对请求格式，不发送公开评论。队列元数据保存在 AsyncStorage，图片按站点、漫画和章节写入 noBackupFilesDir。每次恢复重新加载章节清单，不持久化带签名的图片网址。离线阅读直接使用本机文件，独立于 HTTP 缓存。

Comments load on demand from the selected site. Posting verifies the native session and submits the website form once. Tests inspect the request without publishing. AsyncStorage stores queue metadata. Images live in noBackupFilesDir by site, book and chapter. Resume refreshes the manifest without persisting signed URLs. Offline reading uses private files independently of the HTTP cache.

## 界面翻译 / Interface translations

界面使用简体原文作为 JSON 键。新增语言时，复制 `locales/zh-CN.json`，以语言代码命名文件，只翻译值。在 `utils/language.ts` 的 `languages` 中注册文件与语言自称，设置页会自动列出。保留键值两端的空格。新增文案调用 `useTranslation()` 返回的函数。原生后台任务使用 `utils/alerts.ts` 中列出的文案，在启动和切换语言时同步。执行 `npm test` 核对键集合。

Copy `locales/zh-CN.json` to a new locale file and translate the values, preserving spaces. Register its import and native name in `languages` in `utils/language.ts`. Settings lists registered languages automatically. Use the function returned by `useTranslation()` for new UI strings. Native background messages listed in `utils/alerts.ts` are synchronized on startup and language changes. Run `npm test` to verify resource coverage.
