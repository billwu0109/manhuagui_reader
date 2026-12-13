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

输出 / Output — `build/manhuagui_reader-preview-arm64.apk`

用 ARM64 模拟器检查首次声明、再次启动、分页和横竖屏。Verify the notice, relaunch, pagination and rotation on an ARM64 emulator.
