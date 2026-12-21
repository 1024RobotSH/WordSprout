/**
 * 素材许可与署名清单（S44 关于页展示）
 * 新增第三方素材时同步登记来源与许可证；CC-BY / CC-BY-SA 类必须保留署名。
 */
export interface CreditEntry {
  name: string;
  usage: string;
  license: string;
  url: string;
}

export const ASSET_CREDITS: CreditEntry[] = [
  {
    name: 'Twemoji',
    usage: '词卡插画与故事页场景图（Twemoji SVG + 原创 SVG 构图，CC-BY 4.0）',
    license: 'CC-BY 4.0',
    url: 'https://github.com/jdecked/twemoji',
  },
  {
    name: 'OpenMoji',
    usage: '备选词卡插画素材（当前未使用）',
    license: 'CC-BY-SA 4.0',
    url: 'https://openmoji.org',
  },
  {
    name: 'Kenney Game Assets',
    usage: '备选场景图 / 物品插画素材（当前未使用）',
    license: 'CC0 1.0',
    url: 'https://kenney.nl/assets',
  },
  {
    name: 'Piper TTS',
    usage: '本地离线语音合成生成音频（具体音色许可见模型页）',
    license: 'MIT（模型音色各有许可）',
    url: 'https://github.com/rhasspy/piper',
  },
  {
    name: 'Kokoro-82M',
    usage: '备选本地语音合成模型（当前未使用）',
    license: 'Apache-2.0',
    url: 'https://huggingface.co/hexgrad/Kokoro-82M',
  },
];
