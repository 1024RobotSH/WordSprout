# 课程审核记录：`{lessonId}`（模板）

> 复制本文件为 `docs/content-review/lessons/{lessonId}.md` 并填写。审核通过后同步更新：
> `REVIEW-LOG.md` 状态列与 `curriculum.json` 中该课 `contentReview` 字段。

| 字段 | 值 |
|---|---|
| 课程 | {lessonId} {title} |
| 内容版本 | {version} |
| 审核状态 | draft / reviewed |
| 内容编辑 | |
| 拼读审核人 | |
| 审核日期 | |

## 12.3 七步核验

| 步骤 | 检查项 | 结果 | 备注 |
|---|---|---|---|
| 2 | 年龄适宜性、语言自然、答案唯一 | ☐ | |
| 3 | 音素 / 字素 / 拼读规则正确 | ☐ | |
| 4 | 音频逐条试听，与文本一致（音素逐条） | ☐ | |
| 5 | `npm run lint:decodable` 通过，词汇不超已学规则 | ☐ | |
| 6 | 图片与目标词/句匹配 | ☐ | |
| 7 | 标记版本，进入正式课程包 | ☐ | |

## 资产核对

- 本课引用音频：{列出 audioId ×2 口音} —— 状态均为 approved 且版本一致
- 本课引用图片：{列出 imageId} —— 状态均为 approved
- 本课词汇：{列出 wordId} —— `reviewed=true` 且 accents 双口音齐备

## 发现的问题与处理

（逐条记录：问题描述 → 处理方式 → 复检结果）
