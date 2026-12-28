# dsh-free-search

为 DeepSeek Harness（DSH）提供免费的网页搜索和网页抓取。没有 API Key，没有付费渠道。

要求：DSH `0.4.x`（`engines.dsh` 为 `^0.4.0-rc.1`，实测 `0.4.0-rc.1`）、Node.js 22 及以上。

## 功能

- **免费搜索**：注册宿主 `web_search` 使用的搜索提供方 `ddg`（显示名 **Free Search**）。
  - 免 Key 引擎：Bing、DuckDuckGo HTML / Lite、百度 HTML、360 搜索、搜狗、今日头条、微信文章等。
  - 默认首选 Bing，再回退到百度、DuckDuckGo；每次搜索最多尝试 3 个免费引擎。
  - 360、搜狗、今日头条和微信不在默认回退链，可在设置中手动选择。
  - 单个引擎只请求一次；失败或空结果后冷却 60 秒。
  - 不需要配置 API Key。
- **网页抓取**：注册宿主 `web_fetch` 使用的抓取提供方 `fs-quality-fetch`（显示名 **Free fetch**）。
  - 先直连 HTTP(S)，失败或正文过短时使用本机 Chrome / Edge 无头浏览器渲染。
  - 保留 SSRF 校验、重定向校验、编码识别、代理支持和正文瘦身。
  - 不调用 Exa、Firecrawl、Parallel、DeepSeek 或其他付费抓取服务。
- **精简配置**：插件页只保留必要设置，默认不需要配置文件覆盖。

## 安装

在 DSH 的 **插件 → 添加插件** 中安装本地目录，或执行：

```sh
dsh plugin --profile web add /path/to/dsh-free-search
```

安装并启用后，打开 **插件 → 网页搜索与抓取**：

1. 将 **Web search provider** 选为 **Free Search**。
2. 将 **Web fetch provider** 选为 **Free fetch**。

插件的独立配置位于 **插件 → 免费搜索 → 配置**。留空即使用默认值。

## 配置

配置文件只需要写改动过的字段。默认值如下：

| 字段 | 默认值 | 说明 |
|---|---|---|
| `provider` | `""` | 首选免费引擎；留空从 Bing 开始，最多回退 3 个引擎 |
| `bingMarket` | `zh-CN` | Bing 市场与语言 |
| `browserFetch` | `true` | 直连失败或正文过短时启用本机浏览器 |
| `browserPath` | `""` | 浏览器路径；留空自动探测 Chrome / Edge |
| `searchProxy` | `""` | 搜索代理；留空跟随环境变量 |
| `fetchProxy` | `""` | 抓取代理；留空跟随环境变量 |
| `allowFakeIpCidrs` | `[]` | 允许的 fake-IP 网段，例如 `198.18.0.0/15` |

最小覆盖示例：

```yaml
- id: web-search-free
  config:
    provider: bing
```

升级后会清理旧配置中的付费渠道字段、API Key 字段和默认值字段。插件只保留当前支持的配置项。

## 已移除

- 所有需要 API Key 或按量付费的搜索、抓取渠道。
- 图片搜索、学术检索、深度研究、研究工具、平台搜索、天气、本地搜索、MCP server 和扩展引擎包。
- 侧栏面板、输入栏切换器、命令、活动记录和旧设置桥接接口。

## 限制

- 免费引擎通过公开网页或匿名接口访问，可能遇到验证码、限流或页面结构变化；可切换首选引擎。
- 不解析 PDF。需要 PDF 正文抓取时，请选择其它抓取提供方。
- 无头浏览器需要本机安装 Chrome、Edge 或 Moli；未安装时只使用直连抓取。

## 开发

```sh
pnpm install
pnpm run build
pnpm test
npm pack --dry-run
```

源码位于 `src/`，共享模块位于 `lib/`；构建产物为 `lib/index.js` 和 `lib/client.js`。
