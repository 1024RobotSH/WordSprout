# 开发记录（Dev Log）

按 PRD 16.12 要求，每个 Phase 结束时更新：交付内容、测试结果、已知问题、真机验收状态。
真机验收以目标设备实测为准（iPad Pro 10.5" / iPadOS 17.7 / Safari 与 PWA 两种方式），桌面浏览器结果不作数（PRD 14.1）。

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

## Phase 3 通用互动引擎 MVP（2026-12-18 交付，待上传）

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
**状态：待目标 iPad 实测（代码已本地提交，等待上传指令后部署）。**

