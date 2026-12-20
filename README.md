<div align="center">
  <h1>Jian</h1>
  <p>一个基于 <strong>JianCSS v2</strong> 的通用 Hexo 主题。</p>
  <p>A general-purpose Hexo theme built with JianCSS v2.</p>
</div>

## 特性

- **JianCSS v2 内置**：`source/css/jian/`（样式基座）+ `source/js/jian.js`（组件库），主题层尽量复用组件库。
- **通用布局**：Header + 侧栏 + 主内容 + Footer，支持移动端侧栏抽屉。
- **侧栏卡片系统**：按页面类型配置 `side.post/page/home/archive/category/tag/...`，复用 `side.cards` 模板；卡片字段支持 i18n 对象。
- **页面类型**：文章/页面/归档/分类/标签/关于/友链/说说/朋友圈/时间线/相册/追番/搜索等。
- **文章体验**：目录（侧栏/移动端）、阅读模式（浅色/深色护眼背景）、代码复制与高亮、图片灯箱/懒加载/说明文字、相关文章、版权声明。
- **交互**：PJAX、顶部加载条、hover 预加载（`Jian.prefetch`）、暗色模式持久化、主题色面板。
- **搜索**：本地搜索（含预构建索引/分词选项）+ 第三方/API/Algolia/Google/Bing/DuckDuckGo/自定义 URL。
- **插件/组件**：Waline/Twikoo/Artalk/Disqus/Giscus、数学公式、Mermaid、代码高亮、Lazyload、站点统计等。
- **构建优化**：独立 Hexo 脚本实现 CSS/JS/HTML 优化、页面级 CSS 分块、jsDelivr 资源本地化（递归处理 CSS 引用资源）。
- **SW 插件（内置）**：离线回退页、版本 hash 表检测更新（非阻塞）、新文章通知订阅（浏览器通知授权）。

## 安装

### npm（推荐）

```bash
npm install hexo-theme-jian --save
```

在站点 `_config.yml` 中设置：

```yaml
theme: jian
```

更新主题：

```bash
npm update hexo-theme-jian
```

### Git 子模块（可选）

```bash
git submodule add https://github.com/JianCSS/Hexo-theme-Jian.git themes/jian
git submodule update --init --recursive
```

## 基本配置

主题配置文件：`_config.yml`（也可在站点配置中用 `theme_config` 覆盖）。

### 常用项

- `menu`：导航菜单（支持对象形式 `{name,url,icon}`，可按语言配置）
- `hero`：首页标题/描述
- `sidebar.user`：侧栏用户信息显示
- `side.*`：各页面类型侧栏卡片
- `side.cards`：卡片模板定义
- `footer` / `icp`
- `post`：文章元信息、目录、版权、相关文章等
- `search`：搜索模式与数据源
- `comments`：评论系统
- `plugins`：高亮/公式/mermaid/音乐/懒加载等
- `optimizer`：构建优化
- `plugins.jsd_localize`：jsDelivr 本地化

### 侧栏卡片（支持的 layout）

内置侧栏卡片 layout：`profile`、`user`、`info`、`toc`、`lastup`（最近文章）、`categories`、`tags`、`archives`、`stats`、`search`、`links`、`qfriends`、`qstatus`、`notify`、`social`、`music`、`copyright`、`text`。

```yaml
side:
  post: [toc, profile, recent, tags]
  page: [profile, recent, search]
  home: [profile, notice, recent, tags, stats]
  archive: [categories, tags, stats]
  category: [categories, recent]
  tag: [tags, recent]
  other: [recent]

  cards:
    profile:
      layout: profile
      title: 关于
      icon: bi bi-person-fill

    toc:
      layout: toc
      title: 目录
      icon: bi bi-list-ul
      max_depth: 3

    recent:
      layout: lastup
      title: 最近文章
      icon: bi bi-clock-fill
      limit: 5

    notice:
      layout: text
      title: 公告
      icon: bi bi-bell-fill
      content:
        - 欢迎来到我的博客

    qstatus:
      layout: qstatus
      title: 站点状态
      icon: bi bi-activity
      api: ""   # 默认使用 friends.qexo.api
```

页面可单独覆盖侧栏：

```md
---
side:
  - toc
  - recent
sidebar: false   # 完全关闭侧栏（主内容区自动占满）
---
```

`title/placeholder/description/content` 支持 i18n 对象：

```yaml
title:
  zh-CN: 分类
  en: Categories
```

## 页面类型 / Front Matter

> 推荐直接使用 `layout: xxx`（Hexo 会命中对应模板）。旧的 `type: xxx` 写法仍兼容（由 `page.ejs` 分发）。

### 文章（`source/_posts/*.md`）

```md
---
title: 文章标题
date: 2026-03-11 12:00:00
tags: [Demo]
categories: [Docs]
description: 摘要
headimg: https://example.com/cover.jpg
toc: true
sidebar: true
comments: true
copyright: true
---
```

### 普通页面

```md
---
title: 页面标题
layout: page
---
```

### 友链（links/friends）

```md
---
title: 友链
layout: links
---
```

数据文件 `source/_data/links.yml`：

```yml
- name: Hexo
  url: https://hexo.io/
  avatar: https://hexo.io/logo.svg
  desc: 博客框架
```

### 说说（shuoshuo/says）

```md
---
title: 说说
layout: shuoshuo
items:
  - date: 2026-03-10 20:30
    content: 内容
    tags: [日常]
---
```

### 朋友圈（moments/friends-circle）

```md
---
title: 朋友圈
layout: moments
items:
  - author: 名称
    avatar: https://...
    date: 2026-03-09
    title: 标题
    link: https://...
    desc: 描述
---
```

### 时间线（timeline）

```md
---
title: 时间线
layout: timeline
items:
  - date: 2026-03
    title: 事件
    content: 说明
---
```

### 相册（album/photos）

```md
---
title: 相册
layout: album
photos:
  - title: 图片名
    url: https://...
---
```

### 追番/影视（bangumi/anime/movies）

```md
---
title: 追番
layout: bangumi
# 可选手动数据（优先）；也可不填并启用编译期获取
items:
  - title: 作品名
    type: 番剧
    status: 追更中
    progress: 8/12
    score: 8.5
    cover: https://...
    desc: 简介
---
```

编译期自动获取（Bilibili / 萌娘百科 / yuc.wiki），在**页面 front matter** 里配置（不放主题配置）。结果写入页面 `items`（手动 `items` 优先；网络失败会回退缓存）：

```md
---
title: 追番
layout: bangumi
bangumi:
  source: [bilibili, moegirl, yuc]
  bilibili:
    uid: "123456"
    type: 1   # 1=番剧 2=追剧
  moegirl:
    titles: ["葬送的芙莉莲", "孤独摇滚！"]
  yuc:
    season: current   # 本季度；或 202604 / 2026-04 / 完整URL
    # url: "https://yuc.wiki/202604/"
---
```

`yuc` 会按季度页面抓取本季番剧，并自动标注更新星期/播出时间（按星期分组）。

### 搜索 / 标签 / 分类

```md
---
title: 搜索
layout: search
---
```

```md
---
title: 标签
layout: tags
---
```

```md
---
title: 分类
layout: categories
---
```

### 404 / 离线页

`source/404.md`：

```md
---
title: 404
layout: "404"
permalink: /404.html
---
```

`source/offline/index.md`：

```md
---
title: 离线
layout: offline
---
```

### 文档页（多层级 layout: doc）

```md
---
title: 文档
layout: doc
sidebar: false
---
```

导航数据放在 `source/_data/docs.yml`：

```yml
- title: 开始
  items:
    - title: 概览
      path: /docs/
    - title: 配置
      path: /docs/config/
      items:
        - title: 侧栏
          path: /docs/config/sidebar/
```

`doc` 布局支持分组 + 二级子项，适合文档/教程。

常用字段：`headimg`、`toc`、`sidebar`、`side`/`side_cards`、`comments`、`copyright`。

## 友链

友链页面使用 `layout: links`（或 `friends`）：

```md
---
title: 友链
layout: links
---
```

内置/本地友链建议放在独立数据文件 `source/_data/links.yml`（不写死在主题配置里）：

```yml
- name: 示例站点
  url: https://example.com
  avatar: https://example.com/avatar.png
  desc: 站点描述
```

主题配置（默认兼容旧站点）：

```yml
friends:
  enable: true      # 内置/本地友链显示开关
  data: links       # 读取 source/_data/<name>.yml
  items: []         # 兼容旧配置（不推荐）
  qexo:
    enable: false
    api: ""             # Qexo 地址，如 https://admin.example.com
    apply: true         # 友链申请表单
    recaptcha_key: ""   # 可选：reCAPTCHA v3 site key
```

说明：
- 内置友链优先级：页面 front matter `links` > `source/_data/links.yml`（或 `friends.data` 指定的数据文件）> 旧版 `friends.items` / `links.items`。
- `friends.enable: false` 可关闭内置/本地友链显示（不影响 Qexo）。
- Qexo 开启后，友链页会加载 Qexo 友链列表；`apply: true` 时显示申请表单（`/pub/ask_friend/`）。
- 配置 `friends.qexo.recaptcha_key`（reCAPTCHA v3 site key）后，申请会先执行人机验证并携带 `verify` token（参考 Qexo-Friends）。
- 可选侧栏卡片 `qstatus` 可显示 Qexo `/pub/status/`（文章数/最近更新）。

## 搜索

`search.provider` 支持：

- `local`：本地索引（`/search.json`）
- `algolia`
- `api`：自定义搜索 API（`{query}` / `{q}` 占位）
- `google` / `bing` / `duckduckgo`
- `custom`：自定义搜索 URL 模板（`{query}` / `{site}` 占位）

配置示例：

```yaml
search:
  enable: true
  provider: local   # local | api | algolia | google | bing | duckduckgo | custom
  path: /search/
  field: post       # post | all
  content: true
  presegment: false # true 时启用 BM25 + 滑动窗口评分（建议配合 jieba 等分词库/预分词）
  custom_url: ""    # provider=custom 时可用
  api_url: ""       # provider=api 时可用
  algolia:
    appId: ""
    apiKey: ""      # Search-Only Key
    indexName: ""
```

## 自定义标签（部分）

主题内置常用 Hexo 标签/组件（按实现支持）：

- `note` / `fold`
- `linkcard` / `link` / `btns` / `btn`
- `chat` / `files` / `filetree` / `terminal`
- `video` / `player`
- `gallery` / `friend` / `friends`
- `pandown`（兼容 Volantis 写法）

## 构建优化（hexo-optimizer-resource）

主题通过 `hexo-optimizer-resource` 提供构建加速与资源优化（`scripts/accelerator.js` / `scripts/optimizer.js` 为包装入口；包本身也可被 Hexo 自动加载）。

### Accelerator（EJS 预合并/编译缓存）

```yml
accelerator:
  enable: true
  precompile: true
  engines: [ejs]
  concurrency: 8
  log_stats: true
```

### Optimizer（HTML/CSS/JS 资源优化）

```yml
optimizer:
  enable: true
  concurrency: 16
  minify_html: true
  minify_js: true
  minify_css: true
  minify_inline_js: true
  minify_inline_css: true
  merge_css_props: false
  prune_css: false        # 激进选项，可能误删动态 class
  bundle_css: true
  css_chunk_kb: 20
  remove_original_assets: false
  emit_manifest: true
  max_external_js: 20
  log_stats: true
```

说明：
- `prune_css` / `remove_original_assets` 为激进选项，启用前建议先本地构建验证。
- 若已使用 `hexo-minify` 等插件，不要重复压缩同类资源。
- `plugins.jsd_localize` 支持将 jsDelivr 资源本地化，并递归处理 CSS 中引用的字体/图片等资源（重写为本地绝对路径）。

## 目录结构

```text
.
├─ _config.yml              # 主题配置
├─ layout/                  # EJS 模板
│  ├─ _partial/             # 公共片段（side/meta/share/footer）
│  ├─ _side/                # 侧栏卡片模板
│  └─ _plugins/             # 评论/插件片段
├─ scripts/                 # Hexo 脚本（搜索索引/优化/jsd 本地化/标签等）
├─ source/
│  ├─ css/jian/             # 内置 JianCSS v2
│  ├─ css/style.css         # 主题入口样式（仅导入 jian.css）
│  └─ js/                   # jian.js / app.js
└─ languages/               # 语言文件
```

## Service Worker（内置插件）

```yaml
plugins:
  sw:
    enable: true
    offline_url: /offline/   # 离线回退页面地址
    offline_page: true       # 生成默认离线页面
    notify:
      enable: true
      title: "站点更新"
      new_post: "发现新文章"
      updated: "站点内容已更新"
```

说明：
- 构建时生成 `sw.js` 与 `sw-hash.json`（版本 hash + 最新文章列表）。
- `sw-hash.json` 使用 `no-store` 检查，不阻塞页面加载；检测到新版本会清理旧缓存并通知页面。
- 离线时：已缓存页面可访问；未缓存页面优先使用 `offline_url` 对应页面，若无缓存则显示内置离线回退页。
- 可自定义离线页面（类似 404）：创建 `source/offline/index.md`，设置 `layout: offline`（或使用主题默认生成的离线页）。
- 新文章订阅：前端调用 `Jian.swSubscribe()` 请求浏览器通知权限；后续检测到新文章时弹出通知（需用户授权）。
- 服务器需为 `sw.js` / `sw-hash.json` 设置不缓存（`no-cache, no-store, must-revalidate`）。

## 评论

```yml
comments:
  enable: true
  provider: waline   # waline | twikoo | giscus | artalk | disqus
  waline:
    serverURL: ""
    lang: zh-CN
  twikoo:
    envId: ""
  giscus:
    repo: ""
    repoId: ""
    category: ""
    categoryId: ""
```

页面可用 `comments: false` 关闭。

## 版权 / 许可

```yml
copyright:
  enable: true
  license: CC BY-NC-SA 4.0
  license_url: https://creativecommons.org/licenses/by-nc-sa/4.0/
  text: ""      # 自定义文案（可选）
  copy:
    enable: false
    mode: append   # append | notice
    text: "转载请注明出处：{title} - {url}"
    toast: "已复制，已附带出处信息"
```

## 文章 Front Matter

```md
---
title: 标题
date: 2026-03-11 12:00:00
tags: [Demo]
categories: [Docs]
description: 摘要
headimg: https://example.com/cover.jpg
toc: true
sidebar: true
comments: true
copyright: true
---
```

## 友链

见上方“友链”章节；本地友链推荐使用 `source/_data/links.yml`，Qexo 使用 `friends.qexo` 配置。

## 开发说明

- 修改主题后，在 Hexo 站点执行 `hexo clean && hexo g` 验证。
- 若启用了 `optimizer` / `jsd_localize`，请以生成后的 `public/` 结果为准排查资源路径。
- 本主题用于 Hexo；不要在主题目录直接执行 `hexo` 命令。

## License

MIT
