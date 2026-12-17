# 芽语（WordSprout）

> 听见英语，读出世界 🌱

面向幼儿园大班（5–6 岁，英语零基础）儿童的**英语启蒙与自然拼读学习 PWA**。
平板优先、本地优先：课程、互动、复习与能力成长组成完整学习闭环，不上传任何儿童数据。

- **产品文档**：[docs/WordSprout-PRD-V2.0.md](docs/WordSprout-PRD-V2.0.md)（V2.3 基线）
- **UI 设计稿**：[docs/WordSprout-UI-Kit.html](docs/WordSprout-UI-Kit.html)（V2.2，50 界面 + 设计令牌，浏览器打开可交互浏览）

## 目标设备与运行环境（首发基线）

| 项目 | 规格 |
|---|---|
| 设备 | iPad Pro 10.5 英寸（2017 款），4:3 屏幕，横屏优先、兼容竖屏 |
| 系统 | **iPadOS 17.7（已在目标设备确认）**；Safari 为系统自带版本，随系统更新变化，不锁定具体版本号，按实际行为做特性检测 |
| 运行方式 | ① Safari 网页版；②“添加到主屏幕”后的独立 PWA |
| 访问地址 | GitHub Pages：`https://1024robotsh.github.io/WordSprout/`（push 到 `main` 自动发布） |
| 桌面浏览器 | 仅用于开发调试，**不作为验收环境**（真机验收清单见 PRD 14.1 T01–T11） |

## 技术栈

| 模块 | 选择 |
|---|---|
| 前端 | React 19 + TypeScript（严格模式） |
| 构建 | Vite 6（`base` 适配 `/<仓库名>/` 子路径，可由 `VITE_BASE` 覆盖） |
| 样式 | **UI 稿 CSS 设计系统移植**（设计令牌 + 组件类，见 `src/styles/`）。PRD 10.2 建议 Tailwind 或 CSS Modules 二选一；本项目 UI 稿本身即一套完整 CSS 设计令牌（V2.2 确定值），为最大程度保证视觉还原（“UI 完全参考 UI 稿”），选择直接移植为全局 CSS 并统一沿用，不混用其他方案 |
| 路由 | React Router（HashRouter：GitHub Pages 无服务端重写，深链刷新不 404，PRD 10.12） |
| 本地数据库 | IndexedDB（Dexie，`src/services/storage/db.ts`，`version(n).upgrade()` 管理迁移） |
| 字体 | Nunito + Andika（SIL OFL），woff2 自托管于 `src/assets/fonts/`（由 UI 稿提取：`npm run extract:fonts`），不引用在线字体 |
| 测试 | Vitest（纯函数单测：检查点判定 / 家长算术题 / 内容校验 / 今日计划 / 设置夹紧） |
| 内容校验 | Ajv + JSON Schema + 语义校验脚本（PRD 12.8 门禁） |
| 部署 | GitHub Actions → GitHub Pages（OIDC，无 Secrets，PR 只检查不部署） |

## 开发

```bash
npm install        # 安装依赖（Node 24，见 .nvmrc）
npm run dev        # 本地开发（http://localhost:5173/WordSprout/）
npm run check      # 全量门禁：typecheck + lint + test + validate:content + validate:assets
npm run build      # 生产构建（含 tsc -b；SW 缓存版本 = version+git SHA 自动注入）
npm run preview    # 本地预览构建产物
```

### 内容校验门禁（PRD 12.8，CI 同序执行）

- `npm run validate:content` —— 词库唯一性（word 标准化键 + 复数变体）、总数约束（complete=true 时 =534）、
  知识点先修无环、gCode/type 映射（5.2.1）、引用闭合、文案 reviewed、双口音成对
- `npm run validate:assets` —— approved 资产物理文件存在 + 命名规范（12.5/12.6）+ 图标/字体就位

错误输出格式：`文件 → 路径: 原因`，任一失败即构建失败、不得发布。

### 目录结构（PRD 10.8）

```
├── .github/workflows/deploy.yml   # 发布流水线
├── public/                        # manifest / sw.js / icons / images / audio
├── scripts/                       # validate:content / validate:assets / extract:fonts
├── src/
│   ├── data/                      # 实体类型、活动类型映射、课程 JSON、Schema、文案清单
│   ├── services/                  # storage(Dexie) / copy / progress / plan / gate / settings
│   ├── components/                # AppBar / TabBar / 小芽精灵 / 基础 UI / Toast
│   ├── features/                  # home / curriculum / parent（页面）
│   ├── hooks/                     # useLongPress 等
│   └── styles/                    # 设计令牌 tokens.css + 组件样式 app.css（UI 稿移植）
├── tests/                         # Vitest 单元测试
└── docs/                          # PRD / UI 稿 / 图标源文件 / content-review/
```

## 开发阶段（PRD 13）

| Phase | 范围 | 状态 |
|---|---|---|
| **Phase 1** 骨架与 iPad 体验 | 首页 / 课程地图 / 课程详情 / 家长验证门 / 家长中心壳 / 学习设置 / 本地存储骨架 / 内容校验门禁 / GitHub Pages 流水线 | **进行中** |
| Phase 2 | 课程播放器与音频（音频管理器状态机、Safari 自动播放限制、离线缓存） | 未开始 |
| Phase 3 | 互动引擎 MVP（先 4–5 种活动，JSON 配置驱动） | 未开始 |
| Phase 4 | 首批高质量课程（L0 四单元 + L1 第一组 + CVC 体验；须过可用性测试） | 未开始 |
| Phase 5 | 学习证据、能力报告、规则型复习 | 未开始 |
| Phase 6 | 扩充互动库（G16–G23 等）与 L1–5 课程 | 未开始 |

## Phase 1 交付说明

- **页面**（对应 UI 稿界面）：S01 引导启动页、S02 儿童首页、S03 课程地图（Level→Unit→Lesson 三级浏览）、
  S04 课程详情、S17 家长验证门（两位数进位加法/退位减法，随机换题）、S18 家长中心（壳）、S22 学习设置（13 项真实持久化）
- **数据**：课程/词库/知识点/文案/音频脚本/图片清单均以 JSON 管理（`src/data/`），运行前经 Schema 校验；
  示例课 `l0-1-1 Hello!`（draft 状态，未审核内容不进入发布构建的资产闭合校验范围）
- **本地存储**：Dexie 10 张表（档案/设置/会话/作答/证据/掌握/复习/奖励/备份记录/KV），
  首次启动自动建默认档案，启动时申请 `storage.persist()`
- **已知限制（本阶段真实行为，非假按钮）**：
  - 「开始学习」提示播放器 Phase 2 上线；复习/宝箱/奖励入口提示后续阶段上线
  - 词图为 Emoji 占位（UI 稿同款 pic-frame），512×512 PNG 随内容生产替换
  - PWA 更新提示（S24）随离线资源管理一并交付；Service Worker 已具备非打断式更新基础（消息触发 skipWaiting）

## 真机验收提醒（PRD 14.1）

以下必须在目标 iPad Pro 10.5"（iPadOS 17.7）真机验证，桌面浏览器结果不作为通过依据：
T01 横竖屏适配 · T02 触控与防误触 · T03 地址栏伸缩 · T04 无横向滚动 · T08 PWA 安装 ·
T09 离线启动 · T10 数据保存 · T11 系统版本确认（音频相关 T05–T07 在 Phase 2 验证）

## 隐私与安全

- 纯静态 PWA，运行时零第三方请求；CSP 以 `<meta http-equiv="Content-Security-Policy">` 注入（PRD 10.11）
- 全部学习数据仅存设备本地 IndexedDB；不录音、不采集身份信息、无账号、无埋点
- 导入导出为本地 JSON 文件，恢复只读取用户选择的文件，全程不发起网络请求

## 已知问题

- 无（Phase 1 开发记录起点；真机验收结果待目标设备实测后回填）
