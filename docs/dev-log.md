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

### 真机验收（待执行）

Phase 1 相关项：T01 横竖屏、T02 触控与防误触、T03 地址栏伸缩、T04 无横向滚动、
T08 PWA 安装、T09 离线启动、T10 数据保存、T11 系统版本确认。
**状态：未执行**（部署与静态资源已在桌面浏览器验证，不替代真机）。

---

## 后续 Phase

Phase 2–6 范围与审计补充项见 [README.md](../README.md)「开发阶段」章节；各阶段完成后在此追加记录。
