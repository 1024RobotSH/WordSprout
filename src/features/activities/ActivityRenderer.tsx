/**
 * ActivityRenderer —— 按 activity.type 选择活动组件（PRD 10.3）
 * 新增活动 = 定义 Schema + 实现可复用组件 + 测试 + 课程 JSON 配置，不复制页面代码。
 */
import type { ActivityDefinition } from '@/data/entities';
import type { ActivityHostApi, ActivityTarget } from './ActivityHost';
import { ListenChooseImage } from './activities/ListenChooseImage';
import { LookChooseWord } from './activities/LookChooseWord';
import { SoundToLetter } from './activities/SoundToLetter';
import { UpperLowerMatch } from './activities/UpperLowerMatch';
import { WordBuilder } from './activities/WordBuilder';
import { RhymeDetective } from './activities/RhymeDetective';
import { FirstSound } from './activities/FirstSound';
import { SoundBoxes } from './activities/SoundBoxes';
import { WordMatch } from './activities/WordMatch';

export interface ActivityComponentProps {
  activity: ActivityDefinition;
  api: ActivityHostApi;
  target: ActivityTarget;
}

export function ActivityRenderer({ activity, api, target }: ActivityComponentProps) {
  switch (activity.type) {
    case 'listen_choose_image':
      return <ListenChooseImage activity={activity} api={api} target={target} />;
    case 'look_choose_word':
      return <LookChooseWord activity={activity} api={api} target={target} />;
    case 'sound_to_letter':
      return <SoundToLetter activity={activity} api={api} target={target} />;
    case 'upper_lower_match':
      return <UpperLowerMatch activity={activity} api={api} target={target} />;
    case 'word_builder':
      return <WordBuilder activity={activity} api={api} target={target} />;
    case 'rhyme_detective':
      return <RhymeDetective activity={activity} api={api} target={target} />;
    case 'first_sound':
      return <FirstSound activity={activity} api={api} target={target} />;
    case 'sound_boxes':
      return <SoundBoxes activity={activity} api={api} target={target} />;
    case 'word_match':
      return <WordMatch activity={activity} api={api} target={target} />;
    default:
      // 其余 G 编号按里程碑实现（Phase 6）；不可达时给出明确占位而非静默空白
      return (
        <div className="card empty-state">
          <b>🔧</b>
          {activity.gCode} 活动将在后续阶段上线
        </div>
      );
  }
}
