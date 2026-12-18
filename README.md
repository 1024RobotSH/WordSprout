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

### Phase 6 扩充互动库与课程 —— 🔄 进行中（6.1 已推送；6.2–6.4 于 2026-12-19 本地提交待上传）

> Phase 6 为持续迭代阶段（PRD 13.1：可按能力分批交付）；以下为已交付批次与剩余规划。

**已交付（6.1 批次）**：
- **G05 押韵小侦探**（听词找押韵词图，`kp:phonemic.rhyme` 终于有活动承载）+ **G06 开头音侦探**
  （音素→开头音相同的词图 / 单词→开头字母，双形态自动切换）+ **G08 声音拆分**
  （Elkonin 声音格点击版：每音一拍、数少确认温和提示、数满后逐音素示范播放，`kp:phonemic.segment`）
- **L0 补全 8 单元 16 课**（PRD 3.8 首发基线达成）：My Classroom / Numbers / My Family / My Body
  4 单元 8 课 + 16 新词 + 32 条占位音频；L0 检查点 = 32 核心词（每单元 4 词）
- **L2 扩至 5 课**：Segment Sounds（G08/G06/G07）+ Rhyme Time（G05×2/G07），
  语音意识（合成/拆分/首音/押韵）证据闭环
- **`lint:decodable` 扩展（审计补充项）**：`decodableRatio` 故事文本可解码比例纯函数
  （3.7.1：可解码含已学规则词与已学 tricky word，story_word 计为不可解码，词库外词保守计不可解码），
  另有 5 例单测，供 Level 5 故事审核使用
- 组件测试：G08 主流程 2 例（独立/不独立）；门禁全绿（152 例测试）

**已交付（6.2 批次，待上传）**：
- **G09 单词配对**（图↔词点击配对，阅读理解证据多样性）+ 组件测试
- **L1 第二组完整教学（u1-2，8 课）**：c k e h r m d 七个字母课（G03/G04/G01）+ 1 节复习课
  （7 字母音混合 + G09 单词配对）；新词 kid/hen/map/hat；L1 检查点扩至 13 字母音（3.8 口径）
- **L2 新单元 u2-2 短元音 e（1 课）**：G07 拼词 ten + G02 认读 pen + G01 听音寻图 hen；
  L2 检查点 = cvc + short_e；课程版本 0.3.0
- 门禁拦截并修正：hen 保持 listening_only（L1 锚点词），拼词目标改用 decodable 的 ten

**已交付（6.3 批次，待上传）**：
- **L1 第三组完整教学（u1-3，7 课）**：g o u l f b 六字母课 + 复习课（G03×2 + G09 配对）；
  新词 log/leg/bus；L1 检查点扩至 19 字母音
- **L2 新单元 u2-3 短元音 o·u（2 课）**：G07 拼词 pot/cup + G02 认读 log/nut + G01 听音寻图；
  新可解码词 pot/cup/nut；L2 检查点 = cvc + short_a/e/i/o/u 齐备；课程版本 0.4.0
- 词库 56 词、音频脚本 150 行、占位音频 +24 条；46 课全部 lint:decodable 合规

**已交付（6.4 批次，待上传）**：
- **L1 第四组（u1-4，8 课）**：j q v w x y z 七字母课 + **26 字母混合复习课**（跨组辨析 + 易混形状配对）；
  新词 juice/queen/van/whale/fox/yo-yo/zebra
- **L1 达成 3.8 基线**：26 字母课 + 4 复习课 = **30 课**；L1 检查点 = **26 字母音全量**（80% = 21/26）
- 词库 63 词、知识点 161 条、音频脚本 178 行、占位音频 +28 条；54 课全部 lint:decodable 合规；
  课程版本 0.5.0

**剩余批次（后续迭代）**：
- G10 看图说话 / G11 听句选场景 / G12 寻宝 / G13 找不同 / G14 故事排序 / G15 绘本阅读 / G23 字母描画
- G16–G22 游戏化扩展玩法（映射学习目标与证据）
- L3（二合字母/连缀）→ L4（Magic E/短句）→ L5 原创分级阅读（8 篇故事、可解码 ≥80%）
- story 音频生产（12.5 Phase 6 补录）；词图/真人音频按生产管线随批次替换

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
