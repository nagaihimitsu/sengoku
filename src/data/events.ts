/** PROVISIONAL event content. Card gains obey the one-card-per-turn limit. */
export interface EventOption {
  label: string; cost?: 'merchantPrice' | 'roninPrice';
  action: 'card' | 'ronin' | 'money' | 'leave';
}
export interface EventDef { id: string; title: string; text: string; needs?: 'ronin'; cardSource?: boolean; options: EventOption[] }
export const EVENTS: EventDef[] = [
  { id: 'merchant', title: '旅の商人', text: '諸国を巡る商人が城を訪れた。\n「珍しい札がございます。おひとつ、いかがで？」', cardSource: true,
    options: [{ label: '札を1枚買う', action: 'card', cost: 'merchantPrice' }, { label: '見送る', action: 'leave' }] },
  { id: 'hermit', title: '山の仙人', text: '霧の中から現れた老人が、三枚の札を差し出した。\n「ひとつだけ、持ってゆくがよい」', cardSource: true,
    options: [{ label: '札を1枚授かる', action: 'card' }, { label: '断る', action: 'leave' }] },
  { id: 'ronin', title: '仕官を望む者', text: '腕に覚えのある浪人が、門前で頭を下げている。\n「支度金をいただければ、この命、お預けいたす」', needs: 'ronin',
    options: [{ label: '召し抱える', action: 'ronin', cost: 'roninPrice' }, { label: '断る', action: 'leave' }] },
  { id: 'harvest', title: '豊作', text: '今年の実りは上々。民から米と銭が届けられた。',
    options: [{ label: '受け取る', action: 'money' }] },
];
