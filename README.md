# 芽语（WordSprout）

> 听见英语，读出世界 🌱

面向幼儿园大班（5–6 岁，英语零基础）儿童的**英语启蒙与自然拼读学习 PWA**。
平板优先、本地优先：课程、互动、复习与能力成长组成完整学习闭环，不上传任何儿童数据。

- **产品文档**：[docs/WordSprout-PRD-V2.0.md](docs/WordSprout-PRD-V2.0.md)（V2.3.4 基线）
- **UI 设计稿**：[docs/WordSprout-UI-Kit.html](docs/WordSprout-UI-Kit.html)（V2.2，50 界面 + 设计令牌，浏览器打开可交互浏览）

### 最新更新（2026-12-21 · 词汇全覆盖与交互修复）

- **545 词全覆盖**：新增 12 个词汇拓展单元、53 节拓展课、411 个活动，将此前未进入活动的 411 个词全部纳入课程；当前规模 **47 单元 / 141 课**（88 节主线课 + 53 节词汇拓展课），545 个词均可在课程中学习并收集
- **进度与收集口径**：拓展单元不参与 Level 完成判定，已有进度与解锁不回退；完成课程即收集该课全部词汇，单词宝箱与首页收集数同步；所有课程完成门槛为完成本课全部活动
- **地图与锁定标识**：主线完成但拓展未完成时 Level 显示“继续”；未解锁 / 未开始单元与课时统一显示 🔒，点击锁定课时提示先完成上一课；单词宝箱未收集词显示 🔒 待探索
- **故事与音频**：G14 故事排序补充故事上下文、随机洗牌与双口音故事音频（7 个故事）；G15 全部 9 个故事 35 个页面补齐逐页双口音音频（共新增 84 条音频，已审核资产 1792 条 = 图片 564 + 音频 1228），支持“听这一页”和翻页自动播放
- **活动与交互**：G18 明确展示目标词卡；G08 声音拆分改为动态计数并延迟音素提示；大小写配对右侧随机打乱；选项卡片半透明去粗边框、已填字母高对比；完成页“返回课程列表”；地图标题按语言设置单组显示
- **稳定性**：修复课程会话并发初始化冲突（同档案同课程合并初始化、ID 随机后缀、主键冲突回退），解决“课程会话初始化失败，请重试”
- **测试**：`npm run check` 全部通过（19 个测试文件、205 个测试）

### 近期更新（2026-12-21 · 体验优化与稳定性修复）

- **界面文案清理**：移除课程地图 Level 描述、离线资源页及通用提示中的 Phase / 批次 / 占位 / draft 等开发术语；离线资源统计改为按已审核资产动态计算（音频 1144 条、词图与场景图 564 张）
- **单词宝箱优化**：28 个主题分类补齐中文标签（不再显示 C01–C28）；卡片紧凑化（高度约减半、响应式每行 5–8 个）；每批加载 60 词并支持“加载更多”；分类标题显示词数；筛选区随页面滚动，不再吸顶遮挡单词
- **档案自定义**：首次引导页可填写小朋友昵称并选择头像；家长中心 → 儿童档案支持编辑已有档案昵称/头像（最多 3 个档案，数据隔离）
- **首页与导航**：删除无功能的“当前档案”标签；右上角家长入口改为可点击的“家长”按钮（仍经家长验证门）；达到每日时长软上限时计划条标签切换为“休息提醒”
- **学习时长统计修复**：新增 `src/services/plan/studyTime.ts`，播放器按本地自然日累计前台有效学习时长（`studyByDay`，切后台/离开/完成时结算），修复未完成会话无限累计导致的“今日 920 / 15 分钟”异常；旧数据仅统计已完成会话并合并重叠区间；同步修正家长中心与奖励页的本地日期统计
- **完成课程修复**：会话未初始化时兜底创建会话，失败给出可见提示，完成按钮防重复点击
- **P0 工具**：`npm run audit:content` 生成 `docs/pending-review.csv`（支持 `--vocab`/`--lessons` 标记已审）；`npm run measure:assets` 生成 `docs/asset-metrics.json`（public 体积约 29.48 MB，满足 ≤50 MB 预算）
- **测试**：新增 `tests/studyTime.test.ts`，测试总数 196 例

### Phase 8 更新摘要（2026-12-21 · 全量内容达成）

- **PRD 全量规模达成**：35 单元 / 88 课 / **545 词** / 659 知识点；L3 12 单元、L4 12 课、L5 8 篇原创故事（后续已扩充为 47 单元 / 141 课，见上方“词汇全覆盖与交互修复”）
- **批次内容流水线**：`scripts/build-content-batches.mjs`（候选 CSV → 批次 JSON，自动补全释义/分类/Emoji）+ `scripts/apply-content-batch.mjs`（幂等导入、`--review` 审核标记）+ 5 个批次文件（`content-batches/`）
- **资产全量生产**：已审核资产 **1708 条**（图片 564 张 = 545 词图 + 19 场景图；音频 1144 条 = 572 条内容 × en-US/en-GB），全部 Piper m4a / Twemoji PNG；`generate-audio.mjs` 支持异步并发（`AUDIO_CONCURRENCY`）
- **L3–L5 补齐**：L3 新增 5 个二合字母拓展单元（15 个新词 + 5 个 checkpoint）；L4 每个 Magic E 单元补至 3 课并融入长元音组合词；L5 新增 4 篇原创故事（S06–S09 共 8 张场景图，G15 绘本 + G14/G22）
- **说明**：新增 436 词均已审核；旧 65 词与旧 55 课仍待人工审核；`vocabulary.complete` 保持 `false`（545 ≥ 534）
- **Phase 8 后优化**：图片清单预建 Map、首页地图卡按当前 Level 统计、复习兜底与完成页空状态文案/返回按钮修正、词图容器去双层背景、新增 `content:batch` 命令；新增 `tests/setup.ts` 消除 canvas 警告与 `contentIntegrity.test.ts` 内容一致性测试（共 189 例）
- 详见下方 Phase 7/8 记录与 `docs/dev-log.md`

### Phase 7 更新摘要（2026-12-21）

- **补齐 6 个缺失题型**：G13 找不同、G14 故事排序、G15 绘本互动阅读、G18 单词寻宝进阶、G21 单词接龙、G22 情景角色扮演；**已接入现有课程**（L0-1-2 / L1-3-7 / L2-1-3 / L2-3-2 / L3-1-1）
- **首批正式素材**：65 张词卡 PNG（Twemoji CC-BY 4.0，已审核上线，界面优先显示词图）；132 条单词/句子正式音频（Piper 本地合成 m4a，en-US + en-GB 双口音，已审核）；52 条字母音待真人录制
- **双口音开放**：en-GB 设置不再禁用，`LAUNCH_ACCENTS` 同步为 `['en-US', 'en-GB']`（设置 / 内容校验 / 资产校验三处一致）
- **素材生成管线**：`npm run images:generate` / `npm run audio:generate`，清单记录来源、许可与音色，`validate:assets` 校验合规字段
- **规则与体验修复**：完成课程即解锁下一单元/Level、未上线 Level 显示「敬请期待」、活动切换状态重置、矮视口内容裁切与滚动兜底、家长中心与复习中心返回按钮
- **P0 补齐**：52 条字母音由 Piper 音素输入（`[[IPA]]`）生成并审核为 m4a；新增 `scripts/generate-scenes.mjs`（Twemoji + SVG 拼装），已生成 3 张 sh 故事页场景图并接入 G15
- **P1 功能上线**：单词宝箱/检索（`/box`，含未解锁态与我的词）、星星与徽章奖励页（`/rewards`，6 枚徽章持久化）、家长手动开放单元/Level（`/parent/unlock`）、家长自定义词（`/parent/custom-words`）；设置项：字幕/减少动画/奖励动画已生效，每日提醒/更长回应时间/重试文字标签已隐藏
- 详见下方 Phase 7 章节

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
| 测试 | Vitest（纯函数单测 + 组件测试：掌握判定 / 复习调度 / 解锁 / 家长算术题 / 内容校验 / 今日计划 / 学习时长 / 设置 / 音频状态机 / 活动宿主 / 会话并发 / 大小写洗牌，共 205 例） |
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

### 素材生成（词卡图片 / 正式音频）

```bash
# 词卡图片：Twemoji（CC-BY 4.0）→ 512×512 PNG（写入 public/images，清单记录来源与许可）
npm run images:generate                  # 生成并置为 pending（待审核，不进入界面）
npm run images:generate -- --approve --force   # 审核发布（approved，界面优先显示词图）

# 正式音频：本地 Piper TTS 批量生成（需先安装 piper-tts 1.9+ 与双口音模型）
uv tool install piper-tts --python 3.12
# 环境变量（PowerShell 示例）：
#   $env:PIPER_MODEL_US="C:\voices\en_US-amy-medium.onnx"
#   $env:PIPER_MODEL_GB="C:\voices\en_GB-alan-medium.onnx"
#   $env:FFMPEG_BIN="C:\ffmpeg\bin\ffmpeg.exe"（--approve 转 m4a 时需要）
npm run audio:generate -- --provider=piper            # 生成草稿 wav 预览
npm run audio:generate -- --provider=piper --approve  # 转 m4a 并置为 approved
```

> 说明：`phoneme`（26 个字母音 × 双口音 = 52 行）默认跳过，需真人录制后手动置为 `approved`；
> 模型可从 HuggingFace `rhasspy/piper-voices` 下载（国内可换 `hf-mirror.com` 镜像）。
> 旧的 `npm run audio:placeholder`（Windows SAPI 占位 wav）仅作开发兜底保留。

### 内容校验门禁（PRD 12.8，CI 同序执行）

- `npm run validate:content` —— 词库唯一性（word 标准化键 + 复数变体）、总数约束（complete=true 时 =534）、
  知识点先修无环、gCode/type 映射（5.2.1）、引用闭合、文案 reviewed、双口音成对
- `npm run validate:assets` —— approved 资产物理文件存在 + 命名规范（12.5/12.6）+ 图标/字体就位
- `npm run audit:content` —— 生成 `docs/pending-review.csv` 待审清单；支持 `-- --vocab id1,id2 --lessons l1,l2` 标记已审
- `npm run measure:assets` —— 统计 public / dist 体积与 gzip，写入 `docs/asset-metrics.json`

错误输出格式：`文件 → 路径: 原因`，任一失败即构建失败、不得发布。

### 目录结构（PRD 10.8）

```
├── .github/workflows/deploy.yml   # 发布流水线
├── public/                        # manifest / sw.js / icons / images（词卡 PNG）/ audio（m4a 正式 + wav 占位）
├── scripts/                       # validate:content / validate:assets / lint:decodable / extract:fonts /
│                                  # generate-images / generate-audio / generate-placeholder-audio / audio-inventory /
│                                  # build-content-batches / apply-content-batch / audit-content / measure-assets
├── src/
│   ├── data/                      # 实体类型、活动类型映射、课程 JSON、Schema、文案清单、credits 素材许可
│   ├── services/                  # storage(Dexie) / copy / imageAssets / progress / plan / gate / settings
│   ├── components/                # AppBar / TabBar / 小芽精灵 / 基础 UI / Toast
│   ├── features/                  # home / curriculum / parent（页面）
│   ├── hooks/                     # useLongPress 等
│   └── styles/                    # 设计令牌 tokens.css + 组件样式 app.css（UI 稿移植）
├── tests/                         # Vitest 单元测试
└── docs/                          # PRD / UI 稿 / 图标源文件 / content-review/
```

## 开发阶段（PRD 13 · 2026-12-18 对照 PRD 审计后补充）

> 「审计补充项」= PRD 有明确要求（验收项/规则章节）但原 Phase 划分未明确归属的功能，已补入对应阶段。
> 每个 Phase 结束时：完成目标 iPad 真机验收、门禁全绿、更新 [docs/dev-log.md](docs/dev-log.md)（PRD 16.12）。

### Phase 1 品牌、工程骨架与 iPad 体验 —— ✅ 已完成（真机验收 2026-12-18 通过）

**已交付**：
- 工程骨架（Vite 6 + React 19 + TS 严格模式 + HashRouter + Dexie）、UI 稿 V2.2 设计系统完整移植（设计令牌/组件样式/自托管 Nunito+Andika 字体/高对比度/减少动效/竖屏适配）
- 页面：S01 引导页 / S02 儿童首页 / S03 课程地图（Level→Unit→Lesson 三级浏览 + S25 锁定弹窗）/ S04 课程详情 / S17 家长验证门（随机进退位算术）/ S18 家长中心（壳，含重置进度二次确认）/ S22 学习设置（13 项真实持久化）
- 数据层：10.4.1 全部实体类型、5.2.1 G01–G23 映射表、课程/词库/知识点/文案/音频脚本/图片清单 JSON + JSON Schema、示例课 `l0-1-1 Hello!`（draft）
- 校验门禁：`validate:content` / `validate:assets`（PRD 12.8）；单元测试 44 例（检查点/解锁/今日计划/家长算术/内容校验/设置）
- PWA：manifest / Service Worker（`CACHE_VERSION` 构建注入、非打断式更新基础）/ CSP / 全套图标
- 部署：GitHub Actions → GitHub Pages 已上线 `https://1024robotsh.github.io/WordSprout/`

**验收**：PRD 13 Phase 1 验收 5 条 + 真机 T01–T04、T08、T09、T10、T11 —— 真机部分待执行
**已知限制**：「开始学习」与复习/宝箱/奖励入口为阶段性真实提示；词图暂以 Emoji 占位（随内容生产替换）

### Phase 2 课程播放器与音频 —— ✅ 已完成（2026-12-18，真机 T05–T07 待测）

**原 PRD 范围**：
- 字母/图片/单词/句子卡片；播放/暂停/重播/慢速（0.75×）
- 音频管理器状态机 `idle→loading→playing⇄paused` + `blocked`/`error`（10.5：单例、切换停止归零、状态迁移单测）
- Safari 自动播放限制（首次播放须用户手势）与后台恢复不续播（10.6）
- 已缓存课程可离线学习

**审计补充项**：
- 占位音频方案：TTS 仅作 dev 占位、门禁拦截不进发布版（12.5）；口音解析 `{accent}` → `_en-US_`/`_en-GB_`（10.5/8.6：切换口音立即停止且不续播）
- 学习会话闭环：`LearningSession` 创建 + 断点写入（进课/完成活动/切页/visibilitychange，8.1.1）+ 课程步骤进度
- 完成页 S12 骨架 + 奖励发放（8.5.1：课 +2⭐，`reason+objectId+dateKey` 去重纯函数 + 单测，A31）
- 学习计时与休息提醒（7.6 规则 4：studyReminderMinutes 8/10/12，温和不锁定）
- **PWA 更新提示 + 离线资源管理 S24（原划分遗漏）**：10.9 非打断更新流程 + 下载状态/占用/清理（A43；SW 的 skipWaiting 基础已就绪）
- 音效接入（与单词音频互斥，9.5.3）；音量设置生效

**已交付**：音频管理器状态机（单实例/blocked/error/后台不续播，12 例单测）· 占位音频管线
（`npm run audio:placeholder`，24 条双口音 wav，draft 不进发布版）· 课程播放器（词卡步骤+复习步+
慢速 0.75×+S48 异常内联+S26 恢复卡）· 会话断点闭环（courseVersion 校验）· 完成页 S12+奖励
（8.5.1 去重纯函数，9 例单测）· 学习计时休息提醒 · 离线资源管理 S24+PWA 更新提示 · 音效（互斥）

**验收**：Phase 2 验收 4 条 + 真机 T05、T06、T07

### Phase 3 通用互动引擎 MVP —— ✅ 已完成（2026-12-18 推送部署，真机验收待执行）

**原 PRD 范围**：
- ActivityRenderer / ActivitySchema / ActivitySession / ActivityResult（10.3）
- 首批 5 种活动：G01 听音寻图 / G02 看图选词 / G03 听音找字母 / G04 字母配对 / G07 Word Builder（点击为主路径、拖动为增强）+ 简单 blending
- 反馈层 S11/S13/S47、hintStage 0/1/2 提示分级、拖动点击替代（5.5）

**审计补充项**：
- **`evaluateAttempt` 纯函数 + 单测（原未实现）**：5.4.1 独立作答判定（usedHint/answerReplays/首次即对），A39；先测试后 UI（16.24）
- SkillEvidence 证据写入：每题一条、三时刻落盘（首次即对 / 提示后答对 / 跳过退出）
- `lint:decodable` 最小版（12.8；Phase 4 完整化）

**已交付**：evaluateAttempt（8 例单测）+ ActivityHost 会话状态机（hintStage 0/1/2、
S11/S13/S47 反馈层、缩小选项）+ ActivityRenderer + 5 种活动组件（G01/G02/G03/G04/G07，
点击为主路径）+ 证据事务写入 + 播放器接入（词卡→活动→复习，completionCriteria 生效）+
lint:decodable 门禁（6 例单测，已入 CI）+ G01 组件测试 3 例（jsdom）

**验收**：JSON 配置驱动 / 答案反馈证据正确 / 点击替代 / 组件可复用 —— 代码完成，真机待验

### Phase 4 首批高质量课程 —— ✅ 已完成（2026-12-18 推送部署，真机验收待执行）

**原 PRD 范围**：
- L0 至少 4 个主题单元 + L1 第一组（s a t i p n）完整教学 + L2 少量 CVC 体验
- 每课 2–3 个活动、明确能力目标；词库扩充至首发约 180 词（分批录入）

**已交付**：
- **L0 四单元 8 课**（Hello!/Colors/Animals/Food & Fruit，每课 2–3 活动、每单元 4 核心词入检查点）
  + **L1 第一组 7 课**（6 字母课 + 1 复习课，G03/G04/G01，检查点 = 6 字母音）
  + **L2 CVC 体验 3 课**（G07 拼词 + G02 认读辨析 + G03 音素复习，全部 s a t i p n 可解码）
- 词库 12 → 29 词、知识点 17 → 53 条、音频脚本 24 → 70 行、图片清单 12 → 29 条；
  占位音频 46 条新生成（TTS draft，门禁拦截不进发布版）；课程版本 0.2.0
- **`lint:decodable` 完整版（A15）**：拼读课课内词汇受控 + G03 字母音已学校验 +
  decodableAt 引用闭合 + 知识点先修**传递闭包**（穿透 kp:phonemic.* 中间域）；18 例单测
- **内容审核记录机制** `docs/content-review/`（12.3 七步流程 + REVIEW-LOG + 模板，
  `reviewed=true` 流转后才进正式课程包）
- **内容生产管线就绪**：`docs/content-production/` 音频/词图生产计划 + `npm run audio:inventory`
  录制委托清单导出
- **Emoji 真机核验清单** `docs/emoji-device-check.md`（9.5.1，30 个在役 Emoji 逐一核验表）
- **可用性测试计划** `docs/usability-test-plan.md`（13.2：儿童/家长各 3–5 名、
  5+4 项任务、80% 独立完成通过标准、观察记录表）

**验收**：先修正确 / 不超拼读范围 / 核心音素人工核验（**决策 2026-12-18 顺延**：首发音频为 TTS 占位、
仅 en-US，真人录音推迟至后续批次，PRD V2.3.1 第 17 条，见 [docs/decisions/](docs/decisions/)）/
**13.2 可用性测试通过方可进入 Phase 5**（测试计划已备好，对象物色即可启动）

### Phase 5 学习证据、能力报告与复习 —— ✅ 已完成（2026-12-18 推送部署，真机验收待执行）

**原 PRD 范围**：
- 学习记录与知识点证据、四级掌握状态、六项能力成长面板（S19/S20）、规则型复习、家长口语观察记录（S40）

**已交付**：
- **`computeMastery` 纯函数（7.2.1，A22）**：四级掌握判定（近 3 次独立正确 ≥2 + ≥2 题型 + 24h 间隔；
  近 5 次独立正确 ≥4 + ≥3 题型 + 7 天复查；最近复查错误即降级；连续依赖提示保持）；
  口语标记映射（8.6.1）；16 例单测先行
- **掌握状态接入证据链路**：每题证据写入后自动重算 MasteryState（(kp, skill) 联合键）；
  地图/首页检查点解锁改读真实掌握状态（L1/L2 解锁闭环打通）
- **`buildReviewPlan` 纯函数（7.5.1，A23）**：间隔表（学习 1 天 / 初步 3+2 上限 7 / 独立 7+7 上限 30）、
  结果调整（答错/依赖提示回退次日、连续 3 次独立延长）、风险排序（等级低 > 距上次久 > 错误多）、
  每日上限 3、题型分配避开上次题型并按能力亲和匹配；14 例单测（跨天/降级/连续正确/上限/去重）
- **复习中心 S14**：首页复习卡与底栏复习入口真实可用；到期清单复用互动引擎逐项复习，
  完成推进调度 + 重算掌握 + +1⭐（同日去重）；复习始终可进入不受锁定影响（8.2.1 规则 5）
- **今日计划完整版（7.6）**：复习优先排序、完成度以“实际完成”计（含当日复习任务数）、
  软上限休息提示（不锁定）、口语 7 天轻提示字段；10 例单测
- **六项能力报告 S19 + 证据详情 S20**：按能力展示四级掌握分布/知识点数/证据数/待复习数
  （图标+文字，不以颜色为唯一表达，9.3.1）；点击展开逐条证据（独立/借助提示/跳过 + 题型 + 时间）
- **口语观察 S40（8.6.1）**：带口语环节课程列表 + 示范音频 + 四级标记；每次标记写 speaking 证据 +
  掌握重算 + +1⭐（每课每天 1 次）；可修改/删除（二次确认、星星保留）；满 7 天轻提示；不录音不上传
- **备份与恢复 S23/S43（11.2.1）**：本地 JSON 导出（按档案分组）；恢复校验/迁移/版本拒绝（损坏不动
  现有数据）→ 变更预览 → 合并（默认，较新优先、设置本机优先、掌握以证据重算）/ 覆盖（二次确认）；
  单事务原子应用失败回滚；恢复记录可查；9 例单测
- **多档案 S41（8.1.1）**：最多 3 档案、昵称+头像、数据按 profileId 隔离；新建/切换/删除
  （二次确认）均经家长验证入口
- **新手引导 S42（8.6.2）**：4 步引导（陪学/报告/口语/复习节奏），首次进入家长中心自动弹出、
  可跳过、按档案保存、可随时从帮助重看
- **帮助 S44（9.2）**：常见问题（音频/离线/备份/护眼）+ 关于与隐私声明 + 引导重看
- **单元完成奖励补齐**：该单元全部课程完成后 +5⭐（8.5.1 终身一次）

**验收**：不以单次正确率判定掌握 / 报告展示有依据证据 / 复习对应薄弱知识点 / 导出恢复正确

### Phase 6 扩充互动库与课程 —— ✅ 代码范围完成（6.1–6.5 已推送部署 2026-12-19，真机验收待执行）

> Phase 6 为持续迭代阶段（PRD 13.1：可按能力分批交付）。代码可实现的题型与课程管线已全部交付；
> 剩余项为内容/资产生产阻塞（场景图、故事插画与音频，12.5/12.6 生产管线），见下方"生产阻塞项"。

**已交付（6.1–6.4 批次，已推送）**：
- **互动**：G05 押韵小侦探 + G06 开头音侦探（双形态）+ G08 声音拆分（Elkonin 声音格点击版）
  + G09 单词配对
- **课程**：L0 补全 8 单元 16 课（3.8 首发基线）；L1 完整 26 字母课 + 4 复习课 = **30 课**
  （检查点 = 26 字母音全量）；L2 三单元 8 课（短元音 a/i/e/o/u 齐备）
- **门禁**：`decodableRatio` 故事可解码比例纯函数（3.7.1）+ 5 例单测

**已交付（6.5 收尾批次，已推送部署）—— 代码可实现题型全部上线**：
- **G10 看图说话**（示范音频 + 慢速 + 跟读完成；口语掌握由家长 S40 标记，练习证据不参与自动判定）
- **G11 听句选场景**（句子音频 + 词图选项承接，场景图生产后无缝替换）
- **G12 单词寻宝**（3×3 词图网格寻宝）
- **G16 翻牌配对**（记忆翻牌，固定种子可复现）+ **G17 分类排序**（语言运用证据来源）
  + **G19 影子匹配**（CSS 剪影）+ **G20 气球拼词**（G07 气球皮肤，系统减少动效时自动关闭动画）
  + **G23 字母描画**（描边字引导 + 手指描画，l1-1-1 已接入）
- **L3 首批切片**：u3-1 二合字母 sh（G07 拼词 ship——"sh" 为一个字母块 + G11 听句
  "I can see a ship." + G01 复习），打通 L3 二合字母教学管线；课程版本 0.6.0
- 词库 65 词、知识点 155 条、音频脚本 184 行；55 课全部 lint:decodable 合规；
  161 例测试（8 个新类型各有主流程用例）

### Phase 7 题型补齐与素材管线 —— ✅ 代码与首批素材完成（2026-12-21，真机验收待执行）

- **补齐 6 个缺失题型**（`ActivityRenderer` 注册 + 各 1 条主流程测试，共 21 例活动宿主测试）：
  - G13 找不同 `SpotDifference`：双面板 Emoji 场景，点右图差异项，找齐确认
  - G14 故事排序 `StorySequence`：按 order 依次点图块，固定种子洗牌可复现
  - G15 绘本互动阅读 `StoryExplorer`：逐页翻读 + 结尾理解题
  - G18 单词寻宝进阶 `WordHuntPlus`：网格中找齐全部目标词图
  - G21 单词接龙 `WordChain`：首词 → 选可接的下一词
  - G22 情景角色扮演 `RolePlay`：看情景选恰当表达
  - v1 以 Emoji/词图承接，主题场景图与故事插画到位后仅替换渲染层，配置结构不变
- **词卡图片管线**：新增 `scripts/generate-images.mjs`（Twemoji CC-BY 4.0 SVG → 奶油色卡片 → resvg 512×512 PNG）；
  已生成并审核 **65 张词卡**（`public/images/`，约 2 MB），`PicFrame` 优先显示 `approved` 词图，缺失回退 Emoji；
  新增 `src/services/imageAssets.ts` 并接入播放器、课程详情与全部活动组件
- **正式音频管线**：新增 `scripts/generate-audio.mjs`（支持 piper / edge，草稿 wav 预览 + `--approve` 转 m4a）；
  已用 Piper 1.9.2 本地生成并审核 **132 条**单词/句子音频（66 内容 × en-US/en-GB，`public/audio/*.m4a` 约 1.4 MB，
  音色 `en_US-amy-medium` / `en_GB-alan-medium`，清单记录 `provider`/`voice`）；
  自动清理 132 个旧占位 wav；**52 条字母音**（26 字母 × 2 口音）保留 draft 待真人录制
- **合规**：图片/音频清单 Schema 新增 `source`/`license`/`attribution`/`provider`/`voice`；
  `validate:assets` 强制 approved 图片记录来源与许可；家长中心「帮助与关于」新增「素材许可与署名」（`src/data/credits.ts`）
- **规则与体验修复**：
  - 活动宿主按题目 key 重挂载，修复答对后下一题仍显示上一题反馈弹窗
  - 解锁规则改为完成前一单元/Level 全部课程即解锁；未上线 Level（L4/L5）显示「敬请期待」且不可进入
  - 矮视口下活动区题面/图框/选项自适应收紧，`.content` 与首页、家长验证门、播放器词卡、弹窗遮罩统一纵向滚动兜底
  - 家长中心与复习中心补充返回按钮；音频路径测试适配 approved m4a / draft wav
- 当前测试 **185 例**（15 文件）；已审核资产 **252 条**（68 图 + 184 音频）
- **字母音（phoneme）Piper 生成**：`scripts/generate-audio.mjs` 对 phoneme 行改用 Piper `[[IPA]]` 音素输入
  （如 `[[æ]]` → /æ/，避免读成字母名），52 条（26 字母 × 双口音）已全部生成并审核为 m4a；
  `public/audio` 已无 draft wav（184 条 m4a 全部 approved）
- **故事页场景图**：新增 `scripts/generate-scenes.mjs`（Twemoji SVG + 原创 SVG 背景拼装 512×512 场景卡）；
  已生成并审核 3 张 sh 故事页场景图（`img_S01_story_sh_p1~p3_v1.png`），`StoryExplorer` 支持 `pages[].imageId`
  优先显示场景图、缺失回退 Emoji；`l3-1-1` 故事页已接入
- **新题型已接入课程**：`l0-1-2` 加入 G22 情景角色扮演；`l1-3-7` 加入 G13 找不同；
  `l2-1-3` 加入 G18 单词寻宝进阶；`l2-3-2` 加入 G21 单词接龙；
  `l3-1-1` 加入 G14 故事排序与 G15 绘本互动阅读（并新增课程覆盖测试，保证 6 个新题型均被引用）
- **双口音开放**：`settings.ts`、`scripts/contentValidation.mjs`、`scripts/validate-assets.mjs`
  三处 `LAUNCH_ACCENTS` 统一为 `['en-US', 'en-GB']`，设置页英式口音可选

**生产阻塞项（内容/资产生产，人工或后续批次接入）**：
- G11/G12/G13/G18/G22 仍用词图/Emoji 占位；G15 仅 l3-1-1 故事页有 3 张场景图，后续故事与
  约 40 张主题场景图可按 `generate-scenes.mjs` 的场景定义继续扩充（12.6：scene-image 约 40 张、story 插画 8 篇）
- L3 全量（ch/th/ng/ck/qu/连缀/元音组合，约 150 词）→ L4（Magic E/tricky words/短句，约 120 词）
  → L5 原创故事 8 篇（3.7.1：可解码 ≥80%、story_word ≤3/篇、逐句双口音音频）
- 课程/词汇内容审核 `reviewed` 尚未执行

**验收**：题型统一配置规范 / 难度随阶段递进 / 阅读符合已学拼读范围 / 每项能力均有多种证据

### 横向要求（每个 Phase 必做）

- **真机验收**：PRD 14.1 中本阶段相关项在目标 iPad 实测（桌面浏览器结果不作数）
- **性能预算**（10.10 / A42）：冷启动 ≤2s、切换 ≤100ms、音频起播 ≤300ms、60fps、内存 ≤150MB；离线资源包 ≤50MB（资源入库后测量）
- **门禁全绿**：typecheck / lint / test / validate:content / validate:assets / lint:decodable（12.8 顺序）
- **文档**：更新 README 与 [docs/dev-log.md](docs/dev-log.md)（16.12）

## 真机验收提醒（PRD 14.1）

以下必须在目标 iPad Pro 10.5"（iPadOS 17.7）真机验证，桌面浏览器结果不作为通过依据：
T01 横竖屏适配 · T02 触控与防误触 · T03 地址栏伸缩 · T04 无横向滚动 · T08 PWA 安装 ·
T09 离线启动 · T10 数据保存 · T11 系统版本确认（音频相关 T05–T07 在 Phase 2 验证）

## 隐私与安全

- 纯静态 PWA，运行时零第三方请求；CSP 以 `<meta http-equiv="Content-Security-Policy">` 注入（PRD 10.11）
- 全部学习数据仅存设备本地 IndexedDB；不录音、不采集身份信息、无账号、无埋点
- 导入导出为本地 JSON 文件，恢复只读取用户选择的文件，全程不发起网络请求

## 已知问题

见 [docs/dev-log.md](docs/dev-log.md) —— 各 Phase 的已知问题、测试结果与真机验收状态在此持续维护（PRD 16.12）。
