# 内容审核流程与记录（PRD 12.3 / 12.7）

本目录承载芽语全部教学内容的**人工审核记录**。课程内容由 AI 协助起草草案，但正式进入课程包前必须走完 12.3 的人工审核流程：只有 `contentReview.status = "reviewed"` 的课程才会被 `validate:content` 按"已审核课程"执行资产闭合校验，`reviewed=false` 的内容不得进入 production 构建。

## 12.3 审核流程（7 步）

| 步骤 | 内容 | 执行人 |
|---|---|---|
| 1 | AI 协助生成课程草案、题目变体和脚本初稿 | 开发（AI 代理） |
| 2 | 检查年龄适宜性（5–6 岁零基础）、语言自然度、答案唯一性 | 内容编辑 |
| 3 | 核验音素、字素、拼读规则（具备自然拼读知识） | 拼读审核人 |
| 4 | 音频逐条试听，确认发音与文本一致（音素必须逐条，不得抽检） | 拼读审核人 |
| 5 | 检查阅读词汇是否超出已学规则（工具：`npm run lint:decodable`） | 拼读审核人 |
| 6 | 检查图片与目标词/句是否匹配 | 内容编辑 |
| 7 | 审核通过后标记版本（`reviewed=true`），才能进入正式课程包 | 内容编辑 |

## 记录机制

- **REVIEW-LOG.md**：全部课程/资产的审核状态总表（每课一行：状态、审核人、日期、备注）。审核进度在此更新。
- **TEMPLATE.md**：单课审核记录模板。一课通过全部 7 步后，按模板在 `lessons/` 下建立 `{lessonId}.md` 记录，并把 REVIEW-LOG 中该课状态改为 reviewed。
- 数据字段流转（三处联动）：
  1. `curriculum.json → lessons[i].contentReview`：`{status, reviewer, reviewedAt, version}`
  2. `vocabulary.json → words[i].reviewed`：词的 `imageReviewed` 与 `audioReviewed` 均为 true 时才为 true（12.6）
  3. `audio-scripts.json / image-manifest.json → status`：`draft → pending → approved`

## 状态流转规则

```
draft ──内容编辑自查──▶ pending ──拼读审核+试听+图词核对──▶ approved
        （初稿，不进发布）              （待核验）              （可进正式课程包）
```

- 课程 `contentReview.status`：`draft → reviewed`（reviewed 时须填写 reviewer / reviewedAt / version）
- 只有 `approved` 的音频/图片才能被已审核课程引用（`validate:content` 引用闭合 + `validate:assets` 物理文件校验）
- 口音成对（首发口径，PRD V2.3.1 第 17 条）：同一 audioId 须保留 en-US 与 en-GB 两条记录行；
  首发只需 en-US approved 即可进发布（en-GB 行保持 draft）；恢复双口音批次后须成对 approved 且版本一致
- 修改内容后版本号递增，重新走审核，不覆盖历史记录

## Phase 4 内容现状（2026-12-18）

- 18 课全部 `draft`；29 词全部 `reviewed=false`；音频脚本 70 行、图片清单 29 条全部 `draft`
- 占位资产为 TTS wav / Emoji，**门禁确保其不得进入发布版**（approved 缺物理文件即失败）
- 真人录音（12.5）与词图（12.6）到位后，按上述流转逐课审核入库
