# 开发记录（Dev Log）

按 PRD 16.12 要求，每个 Phase 结束时更新：交付内容、测试结果、已知问题、真机验收状态。
真机验收以目标设备实测为准（iPad Pro 10.5" / iPadOS 17.7 / Safari 与 PWA 两种方式），桌面浏览器结果不作数（PRD 14.1）。

---

## Phase 6.7 全量内容达成（2026-12-21 交付）

### 交付内容

- **规模**：35 单元 / 88 课 / 545 词 / 659 知识点；L0 16 课、L1 30 课、L2 8 课、L3 12 单元 14 课、L4 4 单元 12 课、L5 4 单元 8 篇故事
- **批次流水线**：`scripts/build-content-batches.mjs` 从 `docs/word-candidates.csv` 生成 `content-batches/words-pool-1.json`、`words-pool-2.json`、`l3-units-batch.json`、`l4-lessons-batch.json`、`l5-stories-batch.json`；`scripts/apply-content-batch.mjs` 支持幂等导入、已有 unit 合并更新、`levelUpdates` 白名单更新与 `--review`
- **资产**：已审核 1708 条（545 词图 + 19 场景图；572 条内容 × 双口音 m4a）；`generate-audio.mjs` 支持异步并发；`generate-scenes.mjs` 新增 S06–S09；`generate-images.mjs` 支持保留 FE0F 的 Twemoji 回退
- **内容**：L3 新增 u3-8–u3-12（sh/ch/th/ng/ck 拓展，15 词 + 5 checkpoint）；L4 各 Magic E 单元补至 3 课并融入 ai/ee/oa/ir 长元音词；L5 新增 4 篇原创故事（G15 4 页 + 理解题 + G14/G22，每篇 2 个 story_word，kp:story.s5–s8）
- **测试**：`npm run check` 通过（15 文件 185 例）；`npm run build` 通过

### 已知问题与待办

- 旧 65 词与旧 55 课仍为未审核（新增 436 词已 reviewed）；`vocabulary.complete` 保持 false（545 词 ≥ 534）
- 10 个候选词因重复/复数变体规则跳过；`rectangle` 的 `▬` 替换为 `🟦`
- 真机验收 T01–T11、可用性测试、性能预算测量仍未执行；测试中 canvas getContext 警告未消除
- README/dev-log 早期章节保留历史数字，以本 Phase 与顶部最近更新为准

---

## Phase 1 品牌、工程骨架与 iPad 体验（2026-12-17 交付）

### 交付内容

- 工程骨架：Vite 6 + React 19 + TypeScript（严格）+ HashRouter + Dexie + Vitest + ESLint 9
- UI 稿 V2.2 设计系统完整移植（`src/styles/`：设计令牌、全部组件样式、高对比度、减少动效、竖屏适配）；
  Nunito / Andika 字体从 UI 稿提取自托管（SIL OFL，共 76 KB）
- 页面 7 个：S01 引导页、S02 儿童首页、S03 课程地图（三级浏览 + S25 锁定弹窗）、S04 课程详情、
  S17 家长验证门、S18 家长中心（壳）、S22 学习设置（13 项真实持久化）
- 数据层：10.4.1 全部实体 TS 类型、5.2.1 G01–G23 映射表、课程/词库/知识点/文案/音频脚本/图片清单 JSON +
  6 份 JSON Schema、示例课 `l0-1-1 Hello!`（2 个活动配置，draft）
- 校验门禁：`validate:content`（Schema + 词库唯一性 + 复数变体 + 先修无环 + gCode 映射 + 双口音成对）、
  `validate:assets`（资产文件/命名/图标/字体）
- PWA：manifest、Service Worker（`CACHE_VERSION` 构建注入 = version+gitSHA、消息触发 skipWaiting 的非打断式更新基础）、
  CSP meta（`default-src 'self'`）、全套图标、`storage.persist()`
- 部署：GitHub Actions → GitHub Pages 已上线 `https://1024robotsh.github.io/WordSprout/`
  （`configure-pages` 加 `enablement: true` 解决首次部署 Pages 未启用问题）

### 测试结果（2026-12-17）

| 门禁 | 结果 |
|---|---|
| typecheck（tsc -b 严格模式） | ✅ |
| lint（ESLint 9） | ✅ 0 错误 0 警告 |
| 单元测试（Vitest，44 例，5 文件） | ✅ 2.1s |
| validate:content | ✅（词库 12 词批次警告属预期） |
| validate:assets | ✅ |
| 生产构建 | ✅ 首屏 JS+CSS gzip 145 KB（预算 ≤250 KB） |

单元测试覆盖：掌握检查点判定（8.2.1）、课程解锁与下一课推荐（8.2.1/7.6）、今日计划骨架（7.6）、
家长算术题（9.2）、内容校验核心逻辑（12.8）、设置夹紧与备份合并语义（10.4.1/11.2.1）。

### 已知问题

1. 「开始学习」按钮：提示播放器 Phase 2 上线（真实提示，非假按钮）；复习/宝箱/奖励入口同理
2. 词图为 Emoji 占位（UI 稿同款 pic-frame），512×512 PNG 随 12.6 生产替换
3. 断点恢复链路只有读端（首页读 `resumePoint`），写端随 Phase 2 播放器实现
4. 存储写入失败暂无可见提示（PRD 8.1.1），Phase 2 随会话管理补齐
5. PWA 更新提示（S24）未接 UI，SW 侧 skipWaiting 消息通道已就绪

### 真机验收

Phase 1 相关项：T01 横竖屏、T02 触控与防误触、T03 地址栏伸缩、T04 无横向滚动、
T08 PWA 安装、T09 离线启动、T10 数据保存、T11 系统版本确认。
**状态：✅ 全部通过（2026-12-18，目标 iPad Pro 10.5" / iPadOS 17.7，Safari 与 PWA 两种方式）**。

---

## Phase 2 课程播放器与音频（2026-12-18 交付）

### 交付内容

- **占位音频管线**：`npm run audio:placeholder`（Windows SAPI TTS → wav，24 条双口音占位，
  命名符合 12.5 `{类型}_{内容}_{口音}_{版本}.wav`；draft 状态，validate:assets 门禁拦截不进发布版）
- **音频管理器**（`services/audio/AudioManager.ts`）：单例状态机 `idle→loading→playing⇄paused` +
  `blocked`/`error`；单实例切换停止归零；Safari 自动播放拦截 → 可见提示不静默失败；
  后台暂停、返回不续播；音量/慢速 0.75×；路径解析 `{accent}`→en-US/en-GB（audioPaths.ts）
- **音效**（Sfx.ts）：WebAudio 合成（成功/温和/完成三档），与单词音频互斥，受 sfxEnabled 控制
- **课程播放器 S05**（`/lesson/:id/play`）：词卡步骤（图+词+播放/暂停/重播/慢速）+ 复习步 +
  步骤进度；S48 音频异常内联（blocked/error）；S26 后台恢复卡（保持暂停不续播）
- **学习会话闭环**（sessionService）：进课建会话、切步/切后台写断点（活动级）、
  courseVersion 校验回退首步（8.1.1）；首页/S04 断点续学链路全部打通
- **完成页 S12**（`/lesson/:id/complete`）：Well done + 确定性奖励（+2⭐）+ 亲子陪学卡
- **奖励服务**（rewards.ts）：8.5.1 确定规则 + 通用去重（reason+对象ID+日期）+ unit 终身一次，纯函数
- **学习计时休息提醒**：单次达到 studyReminderMinutes（8/10/12）温和提醒，可继续不锁定（7.6 规则 4）
- **离线资源管理 S24**（`/parent/offline`）：PWA 更新提示（waiting → 稍后/现在更新 → SKIP_WAITING）、
  资源统计与已用空间、下载全部音频（双口音成对预取）、清理未使用/全部缓存（二次确认，保留进度）
- **SW 更新检测**（swUpdates.ts）：updatefound/waiting/controllerchange 事件流，main.tsx 已接入

### 测试结果（2026-12-18）

| 门禁 | 结果 |
|---|---|
| typecheck / lint | ✅ 0 错误 0 警告 |
| 单元测试（70 例，8 文件） | ✅（新增：AudioManager 状态机 12 例、奖励规则 9 例、音频路径 5 例） |
| validate:content / validate:assets | ✅（占位音频 draft 状态不进入发布门禁范围） |
| 生产构建 | ✅ 首屏 JS+CSS gzip 145 KB（预算 ≤250 KB）；dist 含 24 条占位音频 |

### 已知问题 / 阶段差异

1. **完成判定（阶段差异）**：Phase 2 完成 = 教学步骤全部完成；课程数据中的
   `completionCriteria.minActivitiesCompleted` 在 Phase 3 互动引擎接入后生效
2. 占位音频为 TTS 合成（en-GB 因本机无英音语音暂以 en-US 语音代录），正式资产按 12.5
   真人录制核验后替换为 m4a + approved
3. 复习中心/单词宝箱/奖励页入口仍为后续阶段提示（Phase 5/6）
4. 「下载全部音频」为预取式缓存（SW cache-first 自动入库），批量下载队列与断点续传在
   课程包 manifest（10.9）落地后完善

### 真机验收

Phase 2 相关项：T05 音频点击触发/暂停/重播、T06 连续切换无重叠、T07 切后台暂停返回不续播、
离线状态下已缓存音频可播放。
**状态：✅ 通过（2026-12-18，目标 iPad 实测）**。反馈修正：播放器底栏按钮换行与尺寸
（9264df0）、首页「继续学习」缺失文案键（9264df0）。

---

## Phase 3 通用互动引擎 MVP（2026-12-18 交付，2026-12-18 推送部署）

### 交付内容

- **独立作答判定**（evaluateAttempt.ts）：5.4.1 纯函数（hintStage/usedHint/answerReplays/
  首次即对），8 例单测先行；makeAnswer 构造器
- **互动引擎**（ActivityHost.tsx）：单题会话状态机 —— hintStage 0/1/2、作答明细留痕、
  S11 正确反馈层 / S13 再试一次 / S47 第二次提示（缩小选项：优先移除反复点错的干扰项）、
  跳过不扣奖励；证据三时刻落盘（首次即对 / 提示后答对 / 跳过退出）
- **ActivityRenderer**（10.3）：按 type 分发，新增活动 = Schema+组件+测试+配置，不复制页面
- **5 种活动组件**（点击为主路径，拖动为 Phase 6 增强）：
  G01 听音寻图（词图选项）、G02 看图选词（Andika 字词选项）、G03 听音找字母、
  G04 大小写配对（点错记录明细不结束、温和回弹）、G07 拼词（字母格+干扰项+清空、
  固定种子洗牌可复现布局）
- **证据写入**（evidenceService.ts）：每题 1 条 SkillEvidence（knowledgePointIds[0] +
  primarySkill）+ ActivityAttempt 完整明细，事务写入
- **播放器接入**：课程步骤 = 词卡 + 活动 + 复习；复习步显示各活动完成状态；
  completionCriteria.minActivitiesCompleted 生效（未达标温和提示，A31 衔接）
- **lint:decodable 门禁**（12.8 最小版）：拼读题（G03/G04/G07/G08/G20）目标词必须
  decodableAt ∈ 本课已学拼读知识点；story_word/sight_word 不得作拼读题答案；
  已接入 npm run check 与 CI 流水线；6 例单测
- **组件测试**（jsdom + Testing Library）：G01 主流程 3 例（正确独立证据 / 提示后不独立 /
  S47 缩小+跳过）

### 测试结果（2026-12-18）

| 门禁 | 结果 |
|---|---|
| typecheck / lint | ✅ 0 错误 0 警告 |
| 单元+组件测试（85 例，10 文件） | ✅（+15：evaluateAttempt 8 / lint:decodable 6 / 宿主组件 3，另 decodable 汇总 9 例计 6） |
| validate:content / validate:assets / lint:decodable | ✅ |
| 生产构建 | ✅ gzip 149 KB（预算 ≤250 KB） |

### 已知问题 / 阶段差异

1. 每题证据对应 knowledgePointIds[0]；每题级知识点映射随 Phase 4 课程量产扩展
2. G03/G04/G07 组件已就绪，但课程数据尚无对应活动配置（示例课为 G01+G02）；
   随 L1 字母课程（Phase 4）配置接入
3. 拖动操作仍为点击替代（PRD 5.5 要求的主路径）；拖动手势增强在 Phase 6
4. 多题活动（一活动多题）未实现：当前一活动一题；多题支持随 Phase 4 课程数据形态确认

### 真机验收（待执行）

Phase 3 验收 4 条：活动由 JSON 配置驱动 / 答案反馈证据正确 / 拖动有点击替代 / 组件复用；
真机重点：5 种活动触控与反馈层、S47 缩小选项、学习证据写入后可在
家长中心「学习证据」查看（该页面 Phase 5 上线前以数据为准）。
**状态：已推送部署（2026-12-18），待目标 iPad 实测。**

---

## Phase 4 首批高质量课程（2026-12-18 交付，2026-12-18 推送部署）

### 交付内容

- **L0 补齐 4 个主题单元（8 课）**：Hello!（+1 课）、Colors（2 课）、Animals（2 课）、Food & Fruit（2 课）；
  每课 2–3 个活动（G01 听音寻图 / G02 看图选词）、每单元 4 个核心词入掌握检查点（3.8）
- **L1 第一组 s a t i p n 完整教学（7 课）**：6 个字母课（G03 听音找字母 + G04 大小写配对 +
  G01 锚点词听音寻图）+ 1 节混合复习课（6 字母音 + 6 组大小写配对）；单元检查点 = 6 个字母音
- **L2 CVC 体验（3 课）**：Blend with a / Blend with i / CVC Mix —— G07 拼词（sat/sit/tin，
  s a t i p n 可解码）+ G02 认读（sit/sat/sip 辨析）+ G03 音素复习
- **词库 12 → 29 词**（18 课所需分批录入，complete=false 按批次维护）：L0 16 词 + L1 锚点 6 词 +
  L2 CVC 7 词（decodableAt=kp:phonics.cvc，graphemes/phonemes 齐全）
- **知识点 17 → 53 条**：新词 kp:word.*（核心词 checkpoint）、字母 a/t/i/p/n ×3（sound 按教学
  顺序成先修链 s→a→t→i→p→n）、kp:phonics.cvc/short_a/short_i、kp:phonemic.blend；
  L0 检查点 = 16 核心词（4 单元 × 4 词，3.8）
- **资产三清单同步**：audio-scripts 24 → 70 行（29 词 + 6 字母音，双口音成对）、
  image-manifest 12 → 29 条；占位音频 TTS 生成 46 条新 wav（draft，不进发布版）
- **lint:decodable 完整版（A15）**：①拼读课课内词汇受控（decodable 词 decodableAt ∈ 本课已学，
  listening_only/sight/story 允许）；②G03 答案字母的字母音必须已学；③decodableAt 引用闭合
  （词汇级）；④已学判定按知识点先修图取**传递闭包**（穿透 kp:phonemic.* 中间域，
  如 blend→cvc→字母音）；单测 6 → 18 例
- **内容审核记录机制**（12.3/12.7）：`docs/content-review/`（README 七步流程 + 状态流转 +
  REVIEW-LOG 总表 + TEMPLATE 单课模板）；reviewed 流转后 validate:content 才按已审核课程执行
  资产闭合校验
- **内容生产管线准备（关键路径）**：`docs/content-production/` 音频生产计划（12.5：委托清单、
  录制规范、工期 17–21 工作日、入库动作）+ 词图生产计划（12.6：29 张清单、视觉规范、
  工期 20–25 工作日）；`npm run audio:inventory` 实时导出录制委托清单
- **Emoji 真机核验清单**（9.5.1）：`docs/emoji-device-check.md`（30 个在役 Emoji 逐一核验表 +
  同图不同词风险规避记录）
- **可用性测试计划**（13.2）：`docs/usability-test-plan.md`（儿童 3–5 名 × 5 任务、家长 3–5 名 ×
  4 任务、80% 独立完成通过标准、观察记录表、问题清单模板）
- 课程数据版本 0.1.0 → **0.2.0**（courseVersion 校验自动让旧断点优雅回退）；移除 4 个无课
  空单元（u0-2/4/6/7，Phase 6 补内容时按 PRD 编号恢复），L0 单元顺序重排为 1–4

### 测试结果（2026-12-18）

| 门禁 | 结果 |
|---|---|
| typecheck / lint | ✅ 0 错误 0 警告 |
| 单元+组件测试 | ✅ 104 例 / 11 文件（+18：lint:decodable 完整版规则与传递闭包；修复 vitest include 不含 .tsx 的遗漏——Phase 3 的 3 例组件测试自此真正纳入套件；+5：首发口音模式门禁与设置回落） |
| validate:content | ✅（29 词批次警告属预期，complete=false） |
| validate:assets | ✅（70 条占位音频 draft 状态） |
| lint:decodable | ✅ 18 课全部拼读合规（含传递闭包） |
| 生产构建 | ✅ 首屏 JS+CSS gzip 164 KB（预算 ≤250 KB）；dist 含 70 条占位音频 |

### 已知问题 / 阶段差异

1. **首发音频口径（决策 2026-12-18，PRD V2.3.1 第 17 条）**：首发全部使用 TTS 占位音频
   （本地预生成、draft wav）、仅 en-US 口音（en-GB 选项在设置中禁用，旧档案自动回落 en-US）；
   真人录音（12.5）与验收 A24 顺延至后续批次。已知教学风险：TTS 音素会读成字母名
   （/s/ → "ess"），L1 字母课与 L2 拼读课的音素教学须在真人录音到位后按 12.3 复验。
   决策记录与跟进项见 docs/decisions/2026-12-18-audio-launch-mode.md；双口音门禁已调整为
   "首发口音优先"模式（LAUNCH_ACCENTS，含单测）
2. 词图生产尚未启动（12.6）；当前 Emoji 占位（29 词），清单见 docs/content-production/
3. 全部 18 课为 draft 状态（AI 起草）；12.3 七步人工审核与 reviewed 流转待执行
4. L0 首发范围为 4 单元 8 课（PRD 3.8 基线 8 单元 16 课）；其余 4 单元（My Classroom /
   Numbers / My Family / My Body）随 Phase 6 课程扩充补入
5. G04 复习课证据落在 knowledgePointIds[0]（单条证据）；多知识点每题证据仍为 Phase 3 已知
   限制，随 Phase 5 computeMastery 一并扩展
6. L2 只交付 s a t i p n 可解码的 CVC 体验课；其余短元音（e/o/u）与 G08 声音拆分随
   Phase 6 扩充

### 真机验收（待执行）

Phase 4 验收 4 条：课程先修关系正确（由 unlock 单测 + validate:content 先修无环保障）/
题目不超已学拼读知识（lint:decodable 全绿）/ 核心音素人工核验（**顺延至真人录音批次**，
PRD V2.3.1 第 17 条）/ 13.2 可用性测试（通过方可进入 Phase 5）。
真机重点：iPad 逐课试学 L0→L1→L2 解锁链路与检查点、7 课字母课触控、CVC 拼词、
Emoji 渲染核验清单、可用性测试物色。
**状态：已推送部署（2026-12-18），待目标 iPad 实测。**


---

## Phase 5 学习证据、能力报告与复习（2026-12-18 交付，2026-12-18 推送部署）

### 交付内容

- **computeMastery（7.2.1 / A22，纯函数）**：四级判定（近 3 次独立正确 ≥2 + ≥2 题型 + 24h 间隔 →
  初步掌握；近 5 次独立正确 ≥4 + ≥3 题型 + 7 天复查 → 独立运用；最近复查错误即降级；
  连续 2 次依赖提示保持学习；独立正确率 <50% 保持）；口语映射 computeSpeakingMastery（8.6.1：
  模仿→学习、词/短语→初步、表达→独立，最新标记重算）；16 例单测
- **掌握状态接入**：writeActivityEvidence 后自动重算 MasteryState（联合键 (kp, skill)）；
  地图/首页检查点解锁读真实掌握（L1/L2 解锁闭环打通）；recomputeAllMastery 供备份合并后重算
- **buildReviewPlan / advanceSchedule（7.5.1 / A23，纯函数）**：间隔表配置化（REVIEW_CONFIG：
  学习 1/0/1、初步 3/+2/7、独立 7/+7/30）；答错/依赖提示 → 次日+基础间隔+难度降级；
  连续 3 次独立 → 增量延长；风险排序（等级低 > 距上次久 > 错误多）；每日上限 3；
  题型避开上次并按能力亲和（G 编号）分配；14 例单测（跨天/降级/连对/上限/去重/确定性）
- **复习中心 S14**：`/review`（首页复习卡 + 底栏复习 tab 真实入口）；到期清单逐项复用互动引擎；
  完成 → advanceSchedule + 掌握重算 + +1⭐（review_complete，同日去重）；跳过不惩罚（次日再入清单）；
  无任务时友好空状态；口语知识点不建调度（8.6.1）
- **今日计划完整版（7.6）**：复习优先 + 完成度以实际完成计（completedReviewToday）+
  软上限休息提示（首页 planText，不锁定）+ 口语 7 天轻提示字段；10 例单测
- **能力报告 S19/S20**：六项能力卡（四级分布图标+文字、知识点数、证据数、待复习数；
  9.3.1 不以颜色为唯一表达）；点击展开逐条证据（知识点标题、G 题型、独立/借助提示/跳过、
  口语等级标签、时间）
- **口语观察 S40**：带口语环节课程（kp:speak.* 目标）列表 + 示范音频播放 + 四级标记按钮；
  每次标记 → speaking 证据（G10、speakingLevel 字段）+ 掌握重算 + +1⭐（speaking_log，
  每课每天 1 次）；修改=重新标记、删除=二次确认（星星保留）；满 7 天轻提示；不录音不上传
- **备份与恢复 S23/S43（11.2.1）**：exportBackup（按档案分组 JSON 下载）；restoreBackup：
  校验/迁移/更新版本拒绝（损坏不动现有数据）→ 变更预览（新档案数/合并档案数）→
  合并（默认：实体按 updatedAt 较新优先、设置本机优先、mastery 以证据重算）/
  覆盖（二次确认）；单事务原子应用失败回滚；BackupMetadata 记录与最近一次展示；9 例单测
- **多档案 S41（8.1.1）**：AppContext 扩展 profiles/create/switch/delete/reload；
  最多 3 档案（超限提示）、昵称+头像、切换即换上下文、删除二次确认（连带全部数据）；
  档案管理页在家长中心（经家长验证门）
- **新手引导 S42（8.6.2）**：4 步（陪学/报告/口语/复习节奏），首次进入家长中心自动全屏弹出、
  可跳过、onboardingDone 按档案保存；帮助页可重看
- **帮助 S44**：4 条 FAQ（音频无声/离线/备份/护眼时长）+ 关于（版本与隐私声明）+ 引导重看入口
- **单元完成奖励补齐**：PlayerPage finish 时该单元全部 lesson 完成后发放 unit_complete +5⭐
  （8.5.1 终身一次）
- 文案新增 ~110 键（review/report/speaking/profiles/guide/help/backup 七个域，全部 reviewed=true）

### 测试结果（2026-12-18）

| 门禁 | 结果 |
|---|---|
| typecheck / lint | ✅ 0 错误 0 警告 |
| 单元测试（145 例，14 文件） | ✅（+49：computeMastery 16 / reviewPlanner 14 / backupCore 9 / dailyPlan 完整版 +3 / 设置回落等） |
| validate:content / validate:assets / lint:decodable | ✅ |
| 生产构建 | ✅ 首屏 JS+CSS gzip 170 KB（预算 ≤250 KB） |

### 已知问题 / 阶段差异

1. 复习项的题型分配依赖课程数据的知识点-活动映射（findReviewActivity）；该知识点无活动配置时
   跳过该项（当前 18 课全部知识点均有对应活动）
2. 备份合并以“实体 updatedAt 较新优先”为粒度；证据按 id 去重；mastery 一律以证据重算（11.2.1）
3. 口语观察只覆盖课程数据中带 kp:speak.* 目标的课程（当前 l0-1-1 / l0-1-2）；随课程扩充自动出现
4. 单词宝箱、自定义词（8.4/S50）、徽章体系（8.5.1 徽章表）仍为后续阶段（Phase 6）
5. 复习中心为单题单活动粒度；多题复习与跨知识点组合复习随 Phase 6 题型扩充

### 真机验收（待执行）

Phase 5 验收 4 条：不以单次正确率判定掌握（computeMastery 单测 + 报告等级展示）/
报告展示有依据证据（S20 证据明细）/ 复习对应薄弱知识点（buildReviewPlan 排序与题型匹配）/
导出恢复正确（backupCore 单测 + iPad 实测导出→合并恢复→数据完整）。
真机重点：完成 L0 课程后次日复习清单出现并完成 +1⭐；报告页等级随学习变化；
口语标记四级与删除；备份导出导入；多档案切换；首次家长中心引导弹出。
**状态：已推送部署（2026-12-18），待目标 iPad 实测。**

---

## Phase 6 扩充互动库与课程（6.1 批次，2026-12-18 交付，2026-12-18 推送部署）

### 交付内容

- **G05 押韵小侦探**（rhyme_detective）：听词 → 从词图中选押韵词；kP:phonemic.rhyme 自 Phase 1
  建知识点以来首次有活动承载；resolveTarget 扩展图片答案反查
- **G06 开头音侦探**（first_sound）：双形态自动切换 —— 听音素找开头音相同的词（图片选项）/
  听单词找开头字母（字母选项）；kP:phonemic.onset
- **G08 声音拆分**（sound_boxes，Elkonin 声音格点击版）：每听到一个音点一下（ref 计数防快速
  点击状态闭包过期）；数少确认 → 温和提示 + 记录明细；数满后逐音素示范播放按钮
  （phonemeAudioIds 配置）；kP:phonemic.segment
- **L0 补全 8 单元 16 课（PRD 3.8 首发基线达成）**：My Classroom（book/pen/pencil/bag）/
  Numbers（one-two-three-four）/ My Family（mum/dad/baby/sister）/ My Body（head/eye/ear/nose）
  8 课 × 3 活动（G01/G02）；词库 29 → 45 词；音频脚本 70 → 102 行；图片清单 29 → 45 条；
  占位音频 32 条新生成；L0 检查点 = 32 核心词（每单元 4 词，3.8 口径）
- **L2 扩至 5 课**：l2-1-4 Segment Sounds（G08 拆分 sit + G06 首音 /s/ + G07 拼词 sip）、
  l2-1-5 Rhyme Time（G05 tin/pin、nap/tap 两组押韵 + G07 拼词 sat）；
  语音意识三段（blend/segment/onset/rhyme）证据闭环；新知识点 kp:phonemic.segment / onset
- **lint:decodable 扩展（审计补充项）**：decodableRatio 故事可解码比例纯函数（3.7.1：
  词次口径、可解码含已学规则词与已学 tricky word、story_word/词库外词计不可解码）；
  5 例单测（全可解码/未学 tricky/story_word/词库外/词次与空文本）；供 Level 5 故事数据审核使用
- 组件测试：G08 主流程 2 例（数满独立 / 数少确认后不独立）；修正 G08 点超路径在设计上不可达
  （数满即禁用拍打按钮）的测试表述
- 文案新增 10 键（g05/g06/g08 提示与反馈）

### 测试结果（2026-12-18）

| 门禁 | 结果 |
|---|---|
| typecheck / lint | ✅ 0 错误 0 警告 |
| 单元+组件测试（152 例，14 文件） | ✅（+7：decodableRatio 5 / G08 组件 2） |
| validate:content | ✅（45 词批次警告属预期，complete=false） |
| validate:assets | ✅（102 条占位音频 draft 状态） |
| lint:decodable | ✅ 28 课全部拼读合规（G08 目标词受 12.8 约束：sip 为 decodable，替换了 listening_only 的 tap——门禁按设计拦截） |
| 生产构建 | ✅ 首屏 JS+CSS gzip 175 KB（预算 ≤250 KB） |

### 已知问题 / 阶段差异

1. G08 只支持"数音素个数 + 逐音示范"粒度；按音素顺序排列（拖拽/点击排序）留待后续批次
2. L0 检查点扩至 32 词后，L1 解锁需要 26/32 核心词初步掌握——复习循环会更充分，
   家长可手动开放（8.2.1 规则 4）作为兜底
3. 新 L0 单元插入了既有进度中间（u0-2 教室在 u0-1 之后）：已完成的旧档案不受影响，
   新解锁顺序按 PRD 3.8 编号执行
4. 剩余批次：G10–G15/G23 与 G16–G22、L1 第二组起完整课程、L3–5 与原创故事（decodableRatio
   工具已就绪）、story 音频生产（12.5 Phase 6 补录）

### 真机验收（待执行）

本批真机重点：iPad 试学 4 个新 L0 单元（地图单元顺序 0.1→0.8 完整呈现）、
G08 声音拆分触控（拍打计数、数少提示、音素示范按钮）、G05/G06 语音意识活动、
L2 新 2 课的解锁与复习调度。
**状态：已推送部署（2026-12-18），待目标 iPad 实测。**

---

## Phase 6 扩充互动库与课程（6.2 批次，2026-12-19 交付，2026-12-19 推送部署）

### 交付内容

- **G09 单词配对**（word_match）：图↔词点击配对（复用 G04 配对交互模式，PicFrame 图选项 +
  Andika 词选项）；点错记录明细不结束、温和回弹；全部配对后确认 → 正确反馈层；
  resolveTarget 扩展（配对首对展示）；组件测试 1 例（主流程独立证据）
- **L1 第二组完整教学（u1-2，8 课）**：c k e h r m d 七个字母课（G03 听音找字母 +
  G04 大小写配对 + G01 锚点词听音寻图，锚点词 cat/kid/hen/hat/red/map/dog）+
  l1-2-8 复习课（7 字母音混合 G03×2 + G09 单词配对 cat/kid/map）；
  新词 kid/hen/map/hat；字母知识点 +21（sound 按教学顺序成先修链 c→k→e→h→r→m→d）
- **L2 新单元 u2-2 短元音 e（1 课）**：l2-2-1 Blend with e（G07 拼词 ten + G02 认读 pen +
  G01 听音寻图 hen）；新知识点 kp:phonics.short_e（checkpoint）+ word_ten；
  L2 检查点 = cvc + short_e（3.8 口径：5 短元音逐步补齐）
- **检查点扩展（3.8 口径）**：L1 检查点 6 → 13 字母音（第一、二组）；L2 解锁需 13 音 80%
  （11/13）初步掌握；课程版本 0.2.0 → 0.3.0
- **数据同步**：词库 45 → 50 词、知识点 80 → 107 条、音频脚本 102 → 126 行（7 新音素 + 5 新词
  × 双口音）、图片清单 45 → 50 条；占位音频 24 条新生成
- **门禁拦截与修正（记录在案）**：①hen 若标 decodable 会在 L1 字母课触发 lint 词汇受控规则
  （decodableAt=cvc 未在已学）——按 Phase 4 既定模式保持 listening_only（L1 锚点听认，
  L2 只做听/认读，不做拼写目标）；②L2 拼词目标改用 decodable 的 ten
- 文案新增 3 键（g09 提示与完成）

### 测试结果（2026-12-19）

| 门禁 | 结果 |
|---|---|
| typecheck / lint | ✅ 0 错误 0 警告 |
| 单元+组件测试（153 例，14 文件） | ✅（+1：G09 单词配对主流程） |
| validate:content | ✅（50 词批次警告属预期，complete=false） |
| validate:assets | ✅（126 条占位音频 draft 状态） |
| lint:decodable | ✅ 37 课全部拼读合规 |
| 生产构建 | ✅ 首屏 JS+CSS gzip 178 KB（预算 ≤250 KB） |

### 已知问题 / 阶段差异

1. L1 检查点扩至 13 音后，L2 解锁门槛随之提高（11/13 初步掌握）——按 3.8 设计；
   家长可手动开放（8.2.1 规则 4）
2. 课程版本 0.3.0：旧断点按 courseVersion 校验优雅回退
3. 剩余批次：G10–G15/G23、G16–G22、L1 第三四组、L3–5 与故事、story 音频

### 真机验收（待执行）

本批真机重点：L1 第二组 8 课试学（c/k 同音辨析、G09 配对触控）、L2 短元音 e 拼词、
L1→L2 解锁（13 音检查点）与复习调度联动。
**状态：已推送部署（2026-12-19），待目标 iPad 实测。**

---

## Phase 6 扩充互动库与课程（6.3 批次，2026-12-19 交付，2026-12-19 推送部署）

### 交付内容

- **L1 第三组完整教学（u1-3，7 课）**：g o u l f b 六字母课（G03/G04/G01，锚点词
  dog/log/sun/leg/fish/bus，其中 dog/sun/fish 复用 L0 词）+ l1-3-7 复习课
  （6 字母音混合 G03×2 + G09 单词配对 dog/leg/bus）；新词 log/leg/bus（listening_only 锚点）；
  字母知识点 +18（先修链 g→o→u→l→f→b）
- **L2 新单元 u2-3 短元音 o·u（2 课）**：l2-3-1 Blend with o（G07 拼词 pot + G02 认读 log +
  G01 听音寻图 dog）、l2-3-2 Blend with u（G07 拼词 cup + G02 认读 nut + G01 听音寻图 sun）；
  新可解码词 pot/cup/nut；kp:phonics.short_o / short_u（checkpoint）
- **检查点扩展（3.8 口径）**：L1 检查点 13 → 19 字母音（第一至三组）；L2 检查点 =
  cvc + short_e + short_o + short_u（5 短元音还差 i 未单独入检查点——i 已由 cvc 覆盖，
  3.4 基线 5 元音 + cvc 齐备）；课程版本 0.3.0 → 0.4.0
- **数据同步**：词库 50 → 56 词、知识点 107 → 133 条、音频脚本 126 → 150 行、图片清单 50 → 56 条；
  占位音频 24 条新生成
- 第三组字母课沿用第二组结构（题型统一配置规范——同一组件跨单元复用，验收项）

### 测试结果（2026-12-19）

| 门禁 | 结果 |
|---|---|
| typecheck / lint | ✅ 0 错误 0 警告 |
| 单元+组件测试（153 例，14 文件） | ✅（本批无新组件，纯内容批次；既有用例全部回归通过） |
| validate:content | ✅（56 词批次警告属预期，complete=false） |
| validate:assets | ✅（150 条占位音频 draft 状态） |
| lint:decodable | ✅ 46 课全部拼读合规 |
| 生产构建 | ✅ 首屏 JS+CSS gzip 181 KB（预算 ≤250 KB） |

### 已知问题 / 阶段差异

1. L1 检查点扩至 19 音后 L2 解锁门槛 = 16/19 初步掌握（3.8 设计）；家长可手动开放（8.2.1 规则 4）
2. 课程版本 0.4.0：旧断点按 courseVersion 校验优雅回退
3. 剩余批次：L1 第四组（j q v w x y z + 26 字母混合复习）、G10–G15/G23、G16–G22、
   L3–5 与故事、story 音频

### 真机验收（待执行）

本批真机重点：L1 第三组 7 课试学（o/u 短音辨析、G09 配对）、L2 短元音 o/u 拼词、
L1→L2 解锁（19 音检查点）与复习调度联动。
**状态：已推送部署（2026-12-19），待目标 iPad 实测。**

---

## Phase 6 扩充互动库与课程（6.4 批次，2026-12-19 交付，2026-12-19 推送部署）

### 交付内容

- **L1 第四组完整教学（u1-4，8 课）**：j q v w x y z 七字母课（G03/G04/G01 统一结构，
  锚点词 juice/queen/van/whale/fox/yo-yo/zebra，全部新词）+ l1-4-8 **26 字母混合复习课**
  （跨组辨析 G03×2：j vs g/w/c/s/z 与 w vs v/u/m/n/z；易混形状大小写配对 G04×6：
  B/D/P/Q/G/J）
- **L1 达成 3.8 基线**：26 字母课 + 4 复习课 = **30 课 / 4 单元**；L1 检查点 =
  **26 个字母音全量**（kp:letter.{a–z}.sound，80% 通过即 21/26）
- **数据同步**：词库 56 → 63 词、知识点 133 → 161 条（7 字母 ×3 + 7 锚点词）、
  音频脚本 150 → 178 行（7 音素 + 7 词 × 双口音）、图片清单 56 → 63 条；
  占位音频 28 条新生成；课程版本 0.4.0 → 0.5.0
- 26 字母复习课难度标注 difficulty 3（组合应用档，5.2.1 难度量表随阶段递进——验收项）

### 测试结果（2026-12-19）

| 门禁 | 结果 |
|---|---|
| typecheck / lint | ✅ 0 错误 0 警告 |
| 单元+组件测试（153 例，14 文件） | ✅（纯内容批次，既有用例全部回归通过） |
| validate:content | ✅（63 词批次警告属预期，complete=false） |
| validate:assets | ✅（178 条占位音频 draft 状态） |
| lint:decodable | ✅ 54 课全部拼读合规 |
| 生产构建 | ✅ 首屏 JS+CSS gzip 184 KB（预算 ≤250 KB） |

### 已知问题 / 阶段差异

1. L1 检查点扩至 26 音后 L2 解锁门槛 = 21/26 初步掌握（3.8 基线口径）；家长可手动开放
2. 课程版本 0.5.0：旧断点按 courseVersion 校验优雅回退
3. 剩余批次：G10–G15/G23、G16–G22、L3（二合字母/连缀）、L4（Magic E/短句）、
   L5 原创故事（decodableRatio 工具已就绪）、story 音频

### 真机验收（待执行）

本批真机重点：L1 第四组 8 课试学（q/kw、x/ks、y/j 特殊音素）、26 字母复习课跨组辨析、
L1 30 课完成后 21/26 字母音检查点 → L2 解锁。
**状态：已推送部署（2026-12-19），待目标 iPad 实测。**

---

## Phase 6 扩充互动库与课程（6.5 收尾批次，2026-12-19 交付，2026-12-19 推送部署）

### 交付内容（代码可实现题型全部上线）

- **G10 看图说话**（look_speak）：示范音频 + 慢速 0.75× + 跟读完成；口语掌握由家长 S40 标记
  （8.6.1 儿童端不自评），练习证据 skill=speaking 且不携带 speakingLevel → computeSpeakingMastery
  忽略，不参与自动掌握判定
- **G11 听句选场景**（listen_choose_scene）：复用 G01 组件（按 type 切换文案）；句子音频 +
  词图选项承接（场景图为 12.6 生产阻塞项，生产后无缝替换）
- **G12 单词寻宝**（word_hunt）：3×3 词图网格寻宝（场景图生产前以网格承接）
- **G16 翻牌配对**（match_clear）：记忆翻牌，固定种子 Fisher-Yates 可复现布局（测试同种子复刻），
  翻错记录明细 + 800ms 翻回
- **G17 分类排序**（sort_it）：点图 → 点"家"，放错温和提示 + 弹回；**语言运用能力首个证据来源**
- **G19 影子匹配**（shadow_match）：Emoji 以 CSS brightness(0) 生成剪影（正式影子图随 12.6 替换）
- **G20 气球拼词**（balloon_spell）：G07 气球皮肤（CSS 漂浮动画，prefers-reduced-motion 自动关闭），
  lint:decodable 按 G20 目标词规则覆盖（与 G07 同口径）
- **G23 字母描画**（letter_trace）：描边字（WebkitTextStroke）引导 + canvas 手指描画
  （pointer events，touch-action none）；练习性质不判对错（3.3：描画可并行不强制）；
  l1-1-1 已接入第 4 个活动（描 Ss）
- **L3 首批切片（u3-1 二合字母 sh）**：新可解码词 ship/shop（graphemes 用 "sh" 单块）；
  G07 拼词 ship（distractors s/h 强化"两字母一音"）+ G11 听句 "I can see a ship."（新增
  sentence 类型音频 sentence_ship）+ G01 fish 复习；kp:phonics.digraph.sh checkpoint；
  L3 检查点 = digraph.sh；L3 解锁依赖 L2 检查点（cvc + 短元音 e/o/u）
- **数据同步**：词库 63 → 65 词、知识点 161 → 166 条、音频脚本 178 → 184 行（ship/shop 词音 +
  句子音频，双口音）、图片清单 63 → 65 条；占位音频 6 条新生成；课程版本 0.5.0 → 0.6.0
- 文案新增 22 键（g10/g11/g12/g16/g17/g19/g23 七个域）

### 测试结果（2026-12-19）

| 门禁 | 结果 |
|---|---|
| typecheck / lint | ✅ 0 错误 0 警告 |
| 单元+组件测试（161 例，14 文件） | ✅（+8：G10/G11/G12/G16/G17/G19/G20/G23 各 1 条主流程用例，PRD 13.3） |
| validate:content | ✅（65 词批次警告属预期，complete=false） |
| validate:assets | ✅（184 条占位音频 draft 状态） |
| lint:decodable | ✅ 55 课全部拼读合规（G07 sh 块目标词、G20 口径） |
| 生产构建 | ✅ 首屏 JS+CSS gzip 188 KB（预算 ≤250 KB） |

### 已知问题 / 生产阻塞项（代码侧已完成，内容/资产生产待人工管线）

1. G13 找不同 / G14 故事排序 / G15 绘本阅读 / G18 寻宝进阶 / G22 角色扮演：
   需 12.6 主题场景图（约 40 张）与故事分镜插画（8 篇），生产后按既有配置规范接入
2. L3 全量（ch/th/ng/ck/qu/辅音连缀/元音组合，约 150 词）与 L4（Magic E/tricky/短句）、
   L5（原创故事 8 篇）为后续内容生产批次；decodableRatio 工具已就绪
3. G10 练习证据在报告页显示为口语类证据（无等级标签）；家长标记（S40）为口语掌握唯一来源
4. G12/G11/G19 的网格/剪影为生产占位形态（词图/Emoji 承接），正式资产到位后同配置无缝替换

### 真机验收（待执行）

本批真机重点：G23 手指描画触控（iPad pointer events）、G20 气球点按与减少动效、G16 翻牌
时序（800ms 翻回）、G17 分类、G10 跟读流程、L3 sh 拼词（sh 字母块）与听句选图。
**状态：已推送部署（2026-12-19），待目标 iPad 实测。**

---

## Phase 6.6 题型补齐与素材管线（2026-12-21）

- **补齐 6 个缺失题型**：G13 找不同、G14 故事排序、G15 绘本互动阅读（逐页 + 理解题）、
  G18 单词寻宝进阶、G21 单词接龙、G22 情景角色扮演；`ActivityRenderer` 全部注册，
  `tests/activityHost.test.tsx` 新增 6 条主流程用例（共 21 例）。
- **词卡图片管线**：新增 `scripts/generate-images.mjs`（Twemoji CC-BY 4.0 → resvg 512 PNG）；
  65 张词卡生成并审核为 `approved`，`PicFrame` 优先显示词图，缺失回退 Emoji；
  新增 `src/services/imageAssets.ts`；清单 Schema 新增 source/license/attribution，`validate:assets` 校验合规字段。
- **正式音频管线**：新增 `scripts/generate-audio.mjs`（piper / edge，草稿 wav 预览，`--approve` 转 m4a 并置 approved）；
  使用 Piper 1.9.2（uv tool 安装）+ en_US-amy-medium / en_GB-alan-medium 生成 132 条单词/句子 m4a（双口音），
  自动清理对应占位 wav；52 条字母音（26 字母 × 2 口音）保留 draft 待真人录制。
- **规则与体验修复**：
  - ActivityHost 按活动/步骤 key 重挂载，修复答对后下一题仍残留反馈弹窗；
  - 解锁规则：前一单元/Level 全部课程完成即解锁；无课程内容的 Level 返回 coming（地图显示「敬请期待」，不可进入），
    上一级无内容时不再把空检查点视为通过；
  - 布局：`.content` 统一纵向滚动兜底，活动区矮视口自适应收紧，首页/家长门/播放器词卡/弹窗遮罩防裁切；
  - 家长中心与复习中心补齐返回按钮；
  - 新增「素材许可与署名」帮助卡片（`src/data/credits.ts`）。
- **测试与门禁**：测试 179 例（15 文件）全绿；已审核资产 197 条（65 图 + 132 音频）；README 同步更新。

### 待办（内容/资产生产阻塞）

1. 52 条字母音需真人录制后转 m4a 置 approved；
2. G13/G14/G15/G18/G21/G22 尚无课程数据引用，G11/G12/G13/G15/G18/G22 待场景图/故事插画替换；
3. L3 全量、L4、L5 原创故事内容未生产；课程/词汇 reviewed 审核未执行；
4. en-GB 音频已就绪但 App 内仍按 LAUNCH_ACCENTS=['en-US'] 禁用英式口音，待产品决策。

### P0 推进（2026-12-21）

- 新题型接入现有课程：l0-1-2 加 G22；l1-3-7 加 G13；l2-1-3 加 G18；l2-3-2 加 G21；l3-1-1 加 G14/G15；
  新增课程覆盖单测（6 个新题型均被引用），测试增至 185 例。
- 双口音开放：en-GB 设置可选，三处 LAUNCH_ACCENTS 同步为 ['en-US','en-GB']。
- 仍待人工：52 条字母音真人录制；场景图与故事插画生产；L3–L5 内容与审核。

### P0 补齐（2026-12-21 续）

- 字母音：`generate-audio.mjs` 对 phoneme 行使用 Piper `[[IPA]]` 音素输入（已验证 `[[æ]]→æ` 等），
  52 条字母音（26 字母 × en-US/en-GB）已生成并审核为 m4a，清理全部占位 wav；音频 184 条全部 approved。
- 故事页场景图：新增 `scripts/generate-scenes.mjs`（Twemoji SVG + 原创 SVG 背景，512×512），
  生成并审核 img_S01_story_sh_p1~p3_v1.png；StoryExplorer 支持 pages[].imageId 优先显示场景图；
  l3-1-1 故事页已接入；已审核资产 252 条（68 图 + 184 音频）。
- 仍待后续：G11/G12/G13/G18/G22 主题场景图、L3–L5 内容与审核、课程/词汇 reviewed。
