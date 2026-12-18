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

在 Hexo 站点仓库中将主题添加为子模块（推荐）：

```bash
git submodule add https://github.com/JianCSS/Hexo-theme-Jian.git themes/Jian
git submodule update --init --recursive
```

在站点 `_config.yml` 中设置：

```yaml
theme: Jian
```

更新主题（包含 JianCSS 子模块）：

```bash
git submodule update --remote --init --recursive themes/Jian
git add themes/Jian
git commit -m "chore: update Jian theme"
```

克隆已有站点时记得初始化子模块：

```bash
git clone --recurse-submodules <your-site-repo>
# 或者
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

### 侧栏卡片（示例）

```yaml
side:
  post: [user, toc, recent, tags]
  page: [user, info, tags]
  cards:
    user:
      layout: user
    toc:
      layout: toc
      title: 目录
    info:
      layout: info
      title: { zh-CN: "站点信息", en: "Site Info" }
```

`title/placeholder/description/content` 支持 i18n 对象：

```yaml
title:
  zh-CN: 分类
  en: Categories
```

## 页面 Front Matter

常用页面可通过 `layout` 指定：

```md
---
title: 友链
layout: links
---
```

内置页面布局包括：`links`、`moments`、`shuoshuo`、`timeline`、`album`、`bangumi`、`search`。  
文章页/普通页使用 `post` / `page`。

常用字段（按页面/文章支持情况）：

- `headimg`：文章头图
- `toc: false`：关闭目录
- `sidebar: false`：关闭侧栏
- `side` / `side_cards`：页面级侧栏覆盖
- `copyright`：文章版权覆盖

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
    api: ""         # Qexo 地址，如 https://admin.example.com
    apply: true     # 友链申请表单
```

说明：
- 内置友链优先级：页面 front matter `links` > `source/_data/links.yml`（或 `friends.data` 指定的数据文件）> 旧版 `friends.items` / `links.items`。
- `friends.enable: false` 可关闭内置/本地友链显示（不影响 Qexo）。
- Qexo 开启后，友链页会加载 Qexo 友链列表；`apply: true` 时显示申请表单（`/pub/ask_friend/`）。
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

## 构建优化

`optimizer`（Hexo 生成阶段脚本）支持：

- HTML/CSS/JS 压缩
- 页面级 CSS 分块与合并优化
- `remove_original_assets: true` 可删除已被优化/合并替换的原始 CSS/JS 资源
- 资源处理清单（`assets/optimizer-manifest.json`）

`plugins.jsd_localize` 支持将 jsDelivr 资源本地化，并递归处理 CSS 中引用的字体/图片等资源（重写为本地绝对路径，避免合并后相对路径失效）。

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
    notify:
      enable: true
      title: "站点更新"
      new_post: "发现新文章"
      updated: "站点内容已更新"
```

说明：
- 构建时生成 `sw.js` 与 `sw-hash.json`（版本 hash + 最新文章列表）。
- `sw-hash.json` 使用 `no-store` 检查，不阻塞页面加载；检测到新版本会清理旧缓存并通知页面。
- 离线时：已缓存页面可访问；未缓存页面显示离线提示页。
- 新文章订阅：前端调用 `Jian.swSubscribe()` 请求浏览器通知权限；后续检测到新文章时弹出通知（需用户授权）。
- 服务器需为 `sw.js` / `sw-hash.json` 设置不缓存（`no-cache, no-store, must-revalidate`）。

## 开发说明

- 修改主题后，在 Hexo 站点执行 `hexo clean && hexo g` 验证。
- 若启用了 `optimizer` / `jsd_localize`，请以生成后的 `public/` 结果为准排查资源路径。
- 本主题用于 Hexo；不要在主题目录直接执行 `hexo` 命令。

## License

MIT
