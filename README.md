# X Media Harvest Plus

[![CI](https://img.shields.io/github/actions/workflow/status/zsgwsjj/TwitterMediaHarvest/test.yml?branch=main&style=flat-square)](https://github.com/zsgwsjj/TwitterMediaHarvest/actions)
[![License: MPL-2.0](https://img.shields.io/badge/License-MPL_2.0-brightgreen.svg?style=flat-square)](LICENSE)

**一键下载 X (Twitter) 原图、高清视频与真 `.gif` 动图，支持多图/多视频/多 GIF 弹窗自由勾选。**

本项目是基于开源项目 [EltonChou/TwitterMediaHarvest](https://github.com/EltonChou/TwitterMediaHarvest) 打造的增强发行版，纯本地运行、无需登录第三方服务。

[中文说明](#核心增强功能) · [English Overview](#english-overview)

---

## 核心增强功能

相比原版 Media Harvest，**X Media Harvest Plus** 新增并增强了以下功能：

### 1. X 动图本地转真 `.gif` 下载

- X 平台的「GIF」底层实际以无声 MP4 视频分发，原版下载后为 `.mp4` 文件。
- 开启设置中的 **「转换 GIF 为 `.gif` 文件」** 开关后，扩展会在浏览器本地通过纯 JavaScript（`gifenc`）逐帧解码并重新编码为标准 `.gif` 文件（Chromium 使用 MV3 Offscreen Document，Firefox 使用背景页），无需上传到任何外部服务器。
- 关闭开关时保留原有 `.mp4` 直下行为，按需切换。

### 2. 多媒体贴文弹窗勾选下载

- 当推文包含 **2 个及以上** 图片 / 视频 / GIF 时，点击下载按钮会自动弹出媒体选择窗口：
  - 展示每项媒体的缩略图、序号（`#1`..`#N`）以及类型标签（`IMG` / `VIDEO` / `GIF`）。
  - 支持单选、多选、一键全选 / 取消全选，以及键盘 `Esc` 或点击遮罩取消。
  - 自动适配 X 的浅色 / 深色 / 暗夜主题。
- 单媒体推文依旧保持一键直下；如偏好始终全部下载，可在扩展设置中关闭 **「多媒体下载前选择文件」** 开关。

### 3. 继承原版全部核心能力

- 一键下载 X / Twitter 原尺寸图片（`orig`）与最高码率视频。
- 自定义文件名与子目录保存规则（用户名、推文 ID、日期、序号等）。
- 本地下载历史记录与去重管理。
- 可选自动展开敏感内容（NSFW）。
- 支持与 [Aria2 Explorer](https://chrome.google.com/webstore/detail/aria2-for-chrome/mpkodccbngfoacfalldjimigbofkhgjn) 联动。
- 已与上游扩展 ID、公钥及商店配置解耦，可独立安装使用，不与原版冲突。

---

## 本地构建与安装指南

### 环境要求

- Node.js 24+（推荐 Node.js 26）
- Corepack（用于启用 `package.json` 指定的 Yarn 4）

### 1. 克隆并构建

```sh
git clone https://github.com/zsgwsjj/TwitterMediaHarvest.git
cd TwitterMediaHarvest

# 生成环境变量配置（使用默认占位值即可本地运行）
cp sample.env .env

# 安装依赖并构建内部工具包
corepack enable
yarn install --immutable
yarn build:tools
```

按目标浏览器执行对应构建命令：

```sh
# Microsoft Edge（产物位于 build/edge/，打包文件位于 dist/）
yarn build:edge:all

# Google Chrome（产物位于 build/chrome/，打包文件位于 dist/）
yarn build:chrome:all

# Mozilla Firefox（产物位于 build/firefox/，打包文件位于 dist/）
yarn build:firefox:all
```

### 2. 在浏览器中加载安装

#### Microsoft Edge

1. 打开 `edge://extensions/`
2. 开启左侧 **「开发人员模式」**
3. 点击 **「加载解压缩的扩展」**，选择项目中的 `build/edge` 目录

#### Google Chrome

1. 打开 `chrome://extensions/`
2. 开启右上角 **「开发者模式」**
3. 点击 **「加载已解压的扩展程序」**，选择项目中的 `build/chrome` 目录

#### Mozilla Firefox

1. 打开 `about:debugging#/runtime/this-firefox`
2. 点击 **「临时载入附加组件…」**，选择 `build/firefox/manifest.json`

### 3. 推荐配置

安装完成后，打开扩展的 **设置页面 → 功能（Features）**：

- **转换 GIF 为 `.gif` 文件**：按需开启（默认关闭），开启后 X 动图自动转为 `.gif` 下载。
- **多媒体下载前选择文件**：默认开启，多图/多视频/多 GIF 推文点击下载时弹出选择框。

---

## English Overview

**X Media Harvest Plus** is an enhanced fork of [EltonChou/TwitterMediaHarvest](https://github.com/EltonChou/TwitterMediaHarvest) for downloading images, videos, and animated GIFs from X (Twitter) — completely locally with no third-party services.

### Key Additions

- **Client-side X GIF (MP4) → `.gif` conversion**: Optional toggle in Settings that decodes X's MP4-backed animated GIFs and encodes real `.gif` files locally using `gifenc` (via MV3 Offscreen Document on Chromium and background page on Firefox).
- **Multi-media selection picker**: When a post contains 2 or more images/videos/GIFs, clicking the download button opens a theme-aware picker modal with thumbnails, type badges (`IMG` / `VIDEO` / `GIF`), and select/deselect-all controls (enabled by default; configurable in Settings).
- **Clean fork decoupling**: Independent extension IDs and repository links so it can be built and installed alongside or independently of upstream Media Harvest.

### Quick Build

```sh
cp sample.env .env
corepack enable
yarn install --immutable
yarn build:tools
yarn build:edge:all   # or yarn build:chrome:all / yarn build:firefox:all
```

Load the generated directory under `build/<browser>/` as an unpacked extension in your browser.

---

## 致谢与许可 / Credits & License

- 本项目派生自 [EltonChou/TwitterMediaHarvest](https://github.com/EltonChou/TwitterMediaHarvest)，感谢原作者 Elton H.Y. Chou 及所有贡献者的杰出工作。
- 遵循与上游一致的 **Mozilla Public License 2.0 (MPL-2.0)** 开源协议，详见 [LICENSE](LICENSE)。
- 隐私声明请参阅 [PRIVACY_POLICY.md](PRIVACY_POLICY.md)。
