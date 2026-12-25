import type { CardDef, Effect, LeaderMod, School, StatusId } from '../engine/types';

/**
 * Every card has exactly ONE effect. All numbers are PROVISIONAL except 殴る (1 energy, 10 damage) and the costs of
 * the cards named in the design. Rule of thumb: 1 energy = 10 damage to one, 7 to all, 10 block on one, 5 on all.
 *
 * Schools and the decks they lead to:
 *   sword    many attacks per turn, bleeding, one huge blow (心眼), living on the edge (捨て身)
 *   ninja    poison, dodging, throwing stars and other free cards
 *   magic    死相 (doom), mana as a weapon, power from cards used up (放棄)
 *   war      block that strikes back, formations, guns and heavy blows
 *   tactics  draw, energy, hand and discard pile, unique techniques
 */
const list: CardDef[] = [];
type Extra = Pick<CardDef, 'keep' | 'once' | 'first' | 'blood'> & { source?: CardDef['source'] };
const c = (school: School, rarity: CardDef['rarity']) => (id: string, name: string, energy: number, effect: Effect, art: string, x: Extra & { mana?: number } = {}) => {
  const { mana = 0, source = ['battle', 'event'], ...rest } = x;
  list.push({ id, name, energy, mana, effect, rarity, source, school, art, ...rest });
};
const one = (value: number, o: Partial<Extract<Effect, { type: 'damage' }>> = {}): Effect => ({ type: 'damage', target: 'one', value, ...o });
const all = (value: number, o: Partial<Extract<Effect, { type: 'damage' }>> = {}): Effect => ({ type: 'damage', target: 'all', value, ...o });
const rnd = (value: number, hits: number): Effect => ({ type: 'damage', target: 'random', value, hits });
const st = (status: StatusId, target: 'one' | 'all' | 'ally' | 'allies', value: number): Effect => ({ type: 'status', target, status, value });
const blk = (target: 'ally' | 'allies', value: number, o: Partial<Extract<Effect, { type: 'block' }>> = {}): Effect => ({ type: 'block', target, value, ...o });
const stance = (mod: LeaderMod, value: number): Effect => ({ type: 'stance', mod, value });
const once = { once: true };

// ===== starting deck =====
const s0 = c('sword', 'starter'), w0 = c('war', 'starter');
s0('naguru', '殴る', 1, one(10), 'fist', { source: [] });
w0('mamoru', '守る', 1, blk('ally', 10), 'shield', { source: [] });
w0('jingamae', '陣構え', 1, blk('allies', 5), 'shields', { source: [] });

// ===== 剣術 =====
const s1 = c('sword', 'common'), s2 = c('sword', 'uncommon'), s3 = c('sword', 'rare');
s1('drawattack', '2ドロー＆攻撃', 1, { type: 'drawDamage', target: 'one', value: 11, draw: 2 }, 'scrollslash', { mana: 20 });
s1('nagiharai', '薙ぎ払い', 1, all(7), 'sweep');
s1('renzan', '三連斬', 1, rnd(5, 3), 'slash3');
s1('yoroidoshi', '鎧通し', 1, one(10, { pierce: true }), 'pierce');
s1('kabutowari', '兜割り', 2, one(23), 'helm');
s1('inazuma', '稲妻突き', 0, one(5), 'bolt');
s1('kirisaki', '切り裂き', 1, st('bleed', 'one', 6), 'claw');
s1('eguri', '傷口抉り', 1, one(9, { versus: 'bleed' }), 'drip');
s1('sutemi', '捨て身', 1, one(21), 'charge', { blood: 5 });
s2('iai', '居合', 1, one(9, { first: true }), 'sheath');
s2('tsubame', '燕返し', 1, one(8, { per: 'attacks' }), 'swallow');
s2('shingan', '心眼', 1, st('focus', 'ally', 1), 'eye');
s2('keppuu', '血風', 1, st('bleed', 'all', 4), 'whirl');
s2('shukyuu', '首級', 2, one(20, { killEnergy: 2 }), 'headtag');
s2('ichii', '一意専心', 0, one(12, { per: 'energy' }), 'focusline');
s2('rengeki', '連撃の構え', 1, stance('combo3Block', 5), 'stancesword', once);
s3('kenbu', '奥義・剣舞', 3, one(42), 'moonslash');
s3('ranbu', '乱れ突き', 2, rnd(6, 5), 'slash5');
s3('chisui', '血吸いの刃', 2, one(16, { drain: 50 }), 'bloodblade');
s3('setsugekka', '雪月花', 1, stance('combo3Strike', 8), 'flowermoon', once);
s3('kaerichi', '返り血', 1, stance('attackBleed', 1), 'splash', once);
s3('haisui', '背水の一刀', 2, one(1, { per: 'missing' }), 'riverblade');
s3('tsujikaze', '辻風', 0, all(7, { per: 'energy' }), 'tornado');

// ===== 忍術 =====
const n1 = c('ninja', 'common'), n2 = c('ninja', 'uncommon'), n3 = c('ninja', 'rare');
n1('dokuya', '毒矢', 1, st('poison', 'one', 7), 'poisonarrow');
n1('fukiya', '吹き矢', 0, st('poison', 'one', 3), 'blowdart');
n1('migawari', '空蝉', 0, blk('ally', 6), 'log');
n1('shuriken', '手裏剣の束', 1, { type: 'create', id: 't_shuriken', value: 3 }, 'stars');
n1('kemuri', '煙玉', 0, st('weak', 'all', 1), 'smoke', once);
n1('kuchifuji', '口封じ', 0, st('seal', 'one', 2), 'gag');
n1('suki', '隙を突く', 1, st('vuln', 'one', 3), 'crackshield');
n1('kyuusho', '急所突き', 1, one(9, { versus: 'vuln' }), 'target');
n2('kawarimi', '変わり身', 1, st('evade', 'ally', 1), 'afterimage', once);
n2('kodoku', '蠱毒', 1, { type: 'amplify', target: 'one', status: 'poison', times: 2 }, 'jar');
n2('mushibami', '蝕み斬り', 1, one(2, { per: 'poison' }), 'poisonblade');
n2('ranpa', '乱破の策', 1, st('vuln', 'all', 1), 'net');
n2('anki', '暗器仕込み', 1, stance('zeroBonus', 3), 'sleeve', once);
n3('dokugiri', '毒霧', 2, st('poison', 'all', 6), 'mist');
n3('dokubaze', '毒爆ぜ', 1, { type: 'burst', target: 'all' }, 'poisonburst');
n3('dokuen', '毒煙幕', 2, stance('turnPoison', 3), 'censer', once);
n3('kasumi', '霞隠れ', 2, st('evade', 'allies', 1), 'veil', { mana: 40, once: true });
n3('kagemodoshi', '影戻し', 1, { type: 'recall', what: 'zero' }, 'shadowhand', once);

// ===== 呪術 =====
const m1 = c('magic', 'common'), m2 = c('magic', 'uncommon'), m3 = c('magic', 'rare');
m1('juso', '呪詛', 1, st('doom', 'one', 15), 'doll');
m1('meisou', '瞑想', 1, { type: 'mana', value: 30 }, 'orb');
m1('reifu', '霊符', 0, { type: 'mana', value: 20 }, 'talisman', once);
m1('misogi', '身削ぎの祈祷', 0, { type: 'mana', value: 30 }, 'candle', { blood: 4 });
m1('hyaku', '百物語', 1, one(2, { per: 'exhausted' }), 'candles');
m2('ushi', '丑の刻参り', 2, st('doom', 'one', 30), 'nail');
m2('kitsunebi', '狐火の術', 1, all(15), 'foxfire', { mana: 35 });
m2('yowarime', '祟り目', 2, all(10, { versus: 'weak' }), 'evileye');
m2('shinsui', '神水', 1, st('regen', 'allies', 3), 'spring', once);
m2('goma', '護摩行', 1, stance('exhaustBlock', 3), 'goma', once);
m2('kotodama', '言霊縛り', 0, st('seal', 'all', 2), 'kanji', { mana: 30 });
m3('ryouiki', '呪術・領域切断', 1, all(28), 'domain', { mana: 80 });
m3('kamikakushi', '神隠し', 1, st('stun', 'one', 1), 'gate', { mana: 50, source: ['event'] });
m3('hyakki', '百鬼夜行', 1, st('doom', 'all', 24), 'parade', { mana: 40 });
m3('noroi', '呪い返し', 1, { type: 'amplify', target: 'one', status: 'doom', times: 2 }, 'mirrorcurse', once);
m3('sasayaki', '怨霊の囁き', 2, stance('turnDoom', 7), 'whisper', once);
m3('kashou', '火生三昧', 1, stance('exhaustStrike', 3), 'pyre', once);
m3('reimyaku', '霊脈解放', 1, one(6, { per: 'mana' }), 'beam');
m3('ryumyaku', '龍脈', 1, stance('manaRegen', 20), 'dragonline', once);
m3('tokidome', '時止め', 2, st('stun', 'all', 1), 'clock', { mana: 100, once: true });

// ===== 合戦 =====
const w1 = c('war', 'common'), w2 = c('war', 'uncommon'), w3 = c('war', 'rare');
w1('oodate', '大盾', 1, blk('ally', 14), 'bigshield');
w1('tetsuheki', '鉄壁', 2, blk('allies', 12), 'wall');
w1('hiya', '火矢の雨', 2, all(13), 'firearrows');
w1('toki', '鬨の声', 1, st('power', 'allies', 2), 'horn');
w1('ikaku', '威嚇', 1, st('weak', 'all', 2), 'glare');
w1('nanori', '名乗り', 0, st('taunt', 'ally', 1), 'flag');
w1('houroku', '焙烙玉', 1, all(11), 'bomb', once);
w1('tatezuki', '楯突き', 1, one(1, { per: 'block' }), 'shieldbash');
w2('ishigaki', '石垣固め', 1, { type: 'fortify', target: 'ally' }, 'stones');
w2('shingari', '殿軍', 2, blk('ally', 24), 'rearguard', { keep: true });
w2('sakamogi', '逆茂木', 1, st('thorns', 'allies', 3), 'stakes', once);
w2('hazama', '狭間の構え', 1, stance('turnBlock', 4), 'loophole', once);
w2('kakuyoku', '鶴翼の陣', 2, all(3, { per: 'hand' }), 'crane');
w2('soukamae', '総構え', 0, blk('allies', 6, { per: 'energy' }), 'moat');
w2('oowaza', '大業物', 1, stance('bigCostPct', 30), 'greatsword', once);
w2('souzure', '総崩れ', 1, { type: 'strip', target: 'all' }, 'brokenflag');
w3('teppou', '鉄砲三段', 3, all(7, { hits: 3 }), 'guns');
w3('kunikuzushi', '国崩し', 4, one(64), 'cannon');
w3('roujou', '籠城', 1, stance('keepBlockPct', 50), 'castle', once);
w3('fuurin', '風林火山', 3, stance('damagePct', 25), 'fuurin', once);

// ===== 軍略 =====
const t1 = c('tactics', 'common'), t2 = c('tactics', 'uncommon'), t3 = c('tactics', 'rare');
t1('gunryaku', '軍略', 1, { type: 'draw', value: 3 }, 'scroll');
t1('hayauma', '早馬', 0, { type: 'draw', value: 1 }, 'horse');
t1('kyuuhou', '急報', 0, { type: 'draw', value: 3 }, 'letter', once);
t1('gungi', '軍議', 0, { type: 'cycle' }, 'cycle');
t1('yakusou', '薬草', 1, { type: 'heal', target: 'ally', value: 9 }, 'herb');
t1('kiyome', '清めの塩', 0, { type: 'cleanse' }, 'salt', once);
t2('saiki', '再起の策', 0, { type: 'recall', what: 'last' }, 'return', once);
t2('chigiri', '血の契り', 0, { type: 'energy', value: 2 }, 'pact', { blood: 6, once: true });
t2('kuujou', '空城の計', 1, stance('emptyDraw', 2), 'emptygate', once);
t2('sae', '技の冴え', 1, stance('techDraw', 1), 'spark', once);
t2('ishin', '以心伝心', 1, stance('techBlock', 5), 'hearts', once);
t3('jintou', '陣中食', 2, { type: 'heal', target: 'allies', value: 8 }, 'riceball', once);
t3('kiai', '気合', 0, { type: 'energy', value: 1 }, 'flame');
t3('senken', '先見の明', 1, stance('turnDraw', 1), 'telescope', once);
t3('futokoro', '懐刀', 1, stance('keepHand', 1), 'dagger', once);
t3('gunshin', '軍神', 3, stance('turnEnergy', 1), 'wargod', { ...once, first: true });

// ===== made by other cards, or thrown into the deck by enemies: gone after use =====
const k = c('ninja', 'token'), x0 = c('none', 'token');
k('t_shuriken', '手裏剣', 0, one(4), 'star', { source: [] });
x0('t_doro', '泥', 1, { type: 'junk' }, 'mud', { source: [] });
x0('t_hinoko', '火の粉', 1, { type: 'curse', value: 2 }, 'ember', { source: [] });
x0('t_ito', '蜘蛛の糸', 1, { type: 'junk' }, 'web', { source: [], keep: true });

// ===== harmful; only from the stories of certain places and a few treasures =====
const h = c('none', 'curse');
h('onnen', '怨念', 1, { type: 'curse', value: 3 }, 'skull', { source: [] });
h('ashikase', '足枷', 1, { type: 'junk' }, 'shackle', { source: [], keep: true });

export const CARDS: Record<string, CardDef> = Object.fromEntries(list.map((d) => [d.id, d]));
/** Everything a player can choose to own. */
export const POOL = list.filter((d) => d.rarity !== 'token' && d.rarity !== 'curse');
export const isX = (d: CardDef) => 'per' in d.effect && (d.effect.per === 'energy' || d.effect.per === 'mana');
export const STARTING_DECK = [
  'naguru', 'naguru', 'naguru', 'naguru', 'naguru', 'mamoru', 'mamoru', 'mamoru', 'jingamae', 'drawattack',
];
