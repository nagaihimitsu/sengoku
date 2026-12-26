import type { CardDef, Cond, Effect, LeaderMod, MajorId, School, Shiki, StatusId } from '../engine/types';

/**
 * Card pools: one per nation, plus the colourless cards everyone shares. A card does one thing; at most one rider (`plus`)
 * rounds it off. All numbers are PROVISIONAL except 殴る (1 energy, 10 damage) and the costs of the cards named in the design.
 * Rule of thumb: 1 energy = 10 damage to one, 7 to all, 10 block on one, 6 on all. A round of ammunition is worth 4 damage; what goes off a turn later, half as much again.
 *
 *   red    剣術  剣気 (spirit: feeds every blow, or is spent on one), combos, wounds, ripostes, living on the edge, huge blows
 *   blue   忍術  poison, throwing stars and free cards, dodging, traps and deceit, throwing cards away, shadow doubles
 *   yellow 呪術  familiars, 死相 (doom), mana as a weapon, cards used up (放棄), power from burdens
 *   black  砲術  ammunition (fire, reload), powder for one heavy shot, cannons that go off a turn later, explosions, volleys
 *   free   無色  war engines, bargains, gambling, borrowed arts: things no nation can do by itself
 */
const list: CardDef[] = [];
type Extra = Partial<Omit<CardDef, 'id' | 'name' | 'energy' | 'effect' | 'art' | 'rarity' | 'school'>>;
const c = (school: School, rarity: CardDef['rarity']) => (id: string, name: string, energy: number, effect: Effect, art: string, x: Extra = {}) => {
  list.push({ id, name, energy, mana: 0, effect, rarity, school, art, ...x });
};
type D = Extract<Effect, { type: 'damage' }>;
const one = (value: number, o: Partial<D> = {}): Effect => ({ type: 'damage', target: 'one', value, ...o });
const all = (value: number, o: Partial<D> = {}): Effect => ({ type: 'damage', target: 'all', value, ...o });
const rnd = (value: number, hits?: number): Effect => ({ type: 'damage', target: 'random', value, ...(hits ? { hits } : {}) });
const st = (status: StatusId, target: 'one' | 'all' | 'random' | 'ally' | 'allies', value: number, hits?: number): Effect => ({ type: 'status', target, status, value, ...(hits ? { hits } : {}) });
const blk = (target: 'ally' | 'allies', value: number, o: Partial<Extract<Effect, { type: 'block' }>> = {}): Effect => ({ type: 'block', target, value, ...o });
const heal = (target: 'ally' | 'allies', value: number): Effect => ({ type: 'heal', target, value });
const stance = (mod: LeaderMod, value: number): Effect => ({ type: 'stance', mod, value });
const draw = (value: number): Effect => ({ type: 'draw', value });
const mana = (value: number): Effect => ({ type: 'mana', value });
const energy = (value: number): Effect => ({ type: 'energy', value });
const kenki = (value: number): Effect => ({ type: 'kenki', value });
const next = (what: 'energy' | 'draw' | 'block' | 'mana', value: number): Effect => ({ type: 'next', what, value });
const summon = (kind: Shiki | 'random' | 'every', value = 1): Effect => ({ type: 'summon', kind, value });
const toss = (what: 'choose' | 'random' | 'all', value = 1, turnInto?: string): Effect => ({ type: 'toss', what, value, ...(turnInto ? { turnInto } : {}) });
const burn = (what: 'choose' | 'random' | 'all', value = 1, sting?: number): Effect => ({ type: 'burn', what, value, ...(sting ? { sting } : {}) });
const when = (w: Cond) => ({ when: w });
const once = { once: true };

export const SCHOOL_OF: Record<MajorId, School> = { red: 'sword', blue: 'ninja', yellow: 'magic', black: 'gun' };
for (const f of ['red', 'blue', 'yellow', 'black'] as const) { // the same two in every nation's own colours
  c(SCHOOL_OF[f], 'starter')(`naguru_${f}`, '殴る', 1, one(10), 'fist');
  c(SCHOOL_OF[f], 'starter')(`mamoru_${f}`, '守る', 1, blk('ally', 10), 'shield');
}

// =================================================================== 剣術 (red)
const r0 = c('sword', 'starter'), r1 = c('sword', 'common'), r2 = c('sword', 'uncommon'), r3 = c('sword', 'rare');
r0('nukiuchi', '抜き打ち', 1, one(9), 'draw_cut', { plus: kenki(2) });
r0('ukenagashi', '受け流し', 1, blk('ally', 8), 'parry', { plus: st('riposte', 'ally', 5) });

r1('nagiharai', '薙ぎ払い', 1, all(7), 'sweep');
r1('renzan', '三連斬', 1, rnd(5, 3), 'slash3');
r1('nidan', '二段斬り', 1, one(7, { hits: 2 }), 'twocuts');
r1('yoroidoshi', '鎧通し', 1, one(10, { pierce: true }), 'pierce');
r1('kabutowari', '兜割り', 2, one(20), 'helm', { plus: st('vuln', 'one', 2) });
r1('inazuma', '稲妻突き', 0, one(6), 'bolt', { keep: true });
r1('kirisaki', '切り裂き', 1, st('bleed', 'one', 7), 'claw');
r1('eguri', '傷口抉り', 1, one(9, { versus: 'bleed' }), 'drip');
r1('sutemi', '捨て身', 1, one(21), 'charge', { blood: 5 });
r1('fumikomi', '踏み込み', 1, one(8), 'stepin', { plus: draw(1) });
r1('tsubazeri', '鍔迫り合い', 1, one(7), 'crossblades', { plus: blk('allies', 3) });
r1('mineuchi', '峰打ち', 1, one(15, { spare: true }), 'backblade');
r1('ashibarai', '足払い', 1, one(6), 'footsweep', { plus: st('weak', 'one', 2) });
r1('tachikaze', '太刀風', 1, all(5), 'windcut', { plus: kenki(1) });
r1('togi', '研ぎ澄まし', 1, kenki(4), 'whetstone');
r1('kiai', '気合', 0, kenki(2), 'flame', once);
r1('seigan', '正眼の構え', 1, blk('ally', 8), 'guardstance', { plus: kenki(1) });
r1('kaeshidou', '返し胴', 1, st('riposte', 'ally', 13), 'counter');
r1('senaka', '背中合わせ', 1, blk('allies', 6), 'backtoback');
r1('maai', '間合い', 0, blk('ally', 4), 'distance', { plus: next('draw', 1) });
r1('chidome', '血止め', 0, heal('ally', 6), 'bandage', once);
r1('daijoudan', '大上段', 1, one(19), 'overhead', { plus: next('energy', -1) });
r1('katate', '片手突き', 1, one(9, when('lowHand')), 'lunge');

r2('iai', '居合', 1, one(9, { first: true }), 'sheath');
r2('tsubame', '燕返し', 1, one(8, { per: 'attacks' }), 'swallow');
r2('shingan', '心眼', 1, st('focus', 'ally', 1), 'eye');
r2('keppuu', '血風', 1, st('bleed', 'all', 5), 'whirl');
r2('shukyuu', '首級', 2, one(20, { killEnergy: 2 }), 'headtag');
r2('ichii', '一意専心', 0, one(12, { per: 'energy' }), 'focusline');
r2('rengeki', '連撃の構え', 1, stance('combo3Block', 6), 'stancesword', once);
r2('tatamikake', '畳みかけ', 3, one(23), 'barrage', { cheaper: 'attacks' });
r2('saedachi', '冴え太刀', 1, one(7), 'keenblade', { grow: 5 });
r2('koubou', '攻防一体', 1, stance('attackBlock', 1), 'yinyang', once);
r2('suigetsu', '水月', 1, st('riposte', 'allies', 7), 'watermoon');
r2('chigiri', '血の契り', 0, energy(2), 'pact', { blood: 6, once: true });
r2('chishio', '血潮', 1, stance('kenkiHurt', 1), 'boilingblood', once);
r2('emono', '得物選び', 0, { type: 'fetch', from: 'draw', value: 1, attack: true }, 'rack', once);
r2('nitou', '二刀流', 1, { type: 'echo', what: 'attack', value: 1 }, 'twinblades');
r2('zanshin', '残心', 1, blk('allies', 4, { per: 'attacks' }), 'afterform');
r2('bukiotoshi', '武器落とし', 1, st('weak', 'one', 4), 'disarm');
r2('kijin', '気刃', 1, one(6, { per: 'kenki' }), 'kiblade');
r2('chikemuri', '血煙', 1, all(6, { versus: 'bleed' }), 'bloodmist');
r2('kizuhiraki', '傷開き', 1, { type: 'amplify', target: 'one', status: 'bleed', times: 2 }, 'openwound');
r2('niou', '仁王立ち', 2, blk('ally', 18), 'guardian', { plus: st('taunt', 'ally', 1) });
r2('zatsunen', '雑念断ち', 1, burn('choose'), 'cutthought', { plus: kenki(4) });
r2('oowaza', '大業物', 1, stance('bigBonus', 8), 'greatsword', once);
r2('kamaekuzushi', '構え崩し', 1, one(9), 'breakstance', { plus: { type: 'strip', target: 'one' } });
r2('shichuu', '死中の活', 2, all(11, when('hurt')), 'cornered');
r2('gonosen', '後の先', 1, one(10, when('wounded')), 'afterblow');
r2('gyakujou', '逆上', 1, stance('desperate', 5), 'rage', once);
r2('nadegiri', '撫で斬り', 1, one(11), 'mow', { onKill: 'back' });
r2('hayawaza', '早業', 1, { type: 'cheapen', attack: true, value: 1 }, 'quickhand', once);
r2('ikkatsu', '一喝', 1, st('weak', 'all', 2), 'glare');
r2('iji', '意地', 1, blk('ally', 0.6, { per: 'missing' }), 'willpower');

r3('kenbu', '奥義・剣舞', 3, one(42), 'moonslash');
r3('ranbu', '乱れ突き', 1, { type: 'damage', target: 'random', value: 5, hits: 2, more: 'attacks' }, 'slash5');
r3('chisui', '血吸いの刃', 2, one(16, { drain: 50 }), 'bloodblade');
r3('setsugekka', '雪月花', 1, stance('combo3Strike', 12), 'flowermoon', once);
r3('kaerichi', '返り血', 1, stance('attackBleed', 1), 'splash', once);
r3('haisui', '背水の一刀', 2, one(1, { per: 'missing' }), 'riverblade');
r3('tsujikaze', '辻風', 0, all(7, { per: 'energy' }), 'tornado');
r3('kijinran', '気刃嵐', 2, all(4, { per: 'kenki' }), 'kistorm');
r3('kaishaku', '介錯', 1, one(12), 'finalcut', { plus: { type: 'execute', value: 22 } });
r3('kenki', '剣鬼', 1, stance('kenkiTurn', 2), 'sworddemon', once);
r3('musou', '無双', 1, stance('comboEnergy', 1), 'peerless', once);
r3('meikyou', '明鏡止水', 1, { type: 'kenkiDouble' }, 'stillwater', once);
r3('shura', '修羅の道', 1, stance('bloodEnergy', 1), 'shura', once);
r3('samidare', '五月雨斬り', 0, one(8, { flurry: true }), 'rainblade');
r3('bushidou', '武士道', 1, stance('riposteTurn', 4), 'bushido', once);
r3('hatsudachi', '初太刀', 1, one(26), 'firststrike', { first: true, once: true });
r3('keishou', '奥義継承', 0, { type: 'fetch', from: 'discard', value: 1, free: true }, 'lineage', once);

// =================================================================== 忍術 (blue)
const n0 = c('ninja', 'starter'), n1 = c('ninja', 'common'), n2 = c('ninja', 'uncommon'), n3 = c('ninja', 'rare');
n0('dokukunai', '毒苦無', 1, one(8), 'poisonkunai', { plus: st('poison', 'one', 6) });
n0('shinobiashi', '忍び足', 1, blk('ally', 9), 'tiptoe', { plus: { type: 'create', id: 't_shuriken', value: 1 } });

n1('dokuya', '毒矢', 1, { type: 'status', target: 'one', status: 'poison', value: 7, stack: true }, 'poisonarrow');
n1('fukiya', '吹き矢', 0, st('poison', 'one', 3), 'blowdart');
n1('shuriken', '手裏剣の束', 1, { type: 'create', id: 't_shuriken', value: 3 }, 'stars');
n1('migawari', '空蝉', 0, blk('ally', 6), 'log');
n1('kemuri', '煙玉', 0, st('weak', 'all', 1), 'smoke', once);
n1('kuchifuji', '口封じ', 0, st('seal', 'one', 2), 'gag');
n1('suki', '隙を突く', 1, st('vuln', 'one', 3), 'crackshield');
n1('kyuusho', '急所突き', 1, one(9, { versus: 'vuln' }), 'target');
n1('kagenui', '影縫い', 1, one(8), 'shadowpin', { plus: st('seal', 'one', 1) });
n1('makibishi', '撒菱', 1, st('trap', 'all', 5), 'caltrops');
n1('otoshiana', '落とし穴', 1, st('trap', 'one', 14), 'pitfall');
n1('happou', '八方手裏剣', 1, all(4, { hits: 2 }), 'eightstars');
n1('shinobigaeshi', '忍び返し', 1, blk('ally', 7), 'spikewall', { plus: st('trap', 'all', 3) });
n1('karuwaza', '軽業', 1, draw(3), 'acrobat', { plus: toss('choose') });
n1('nagesute', '投げ捨て', 1, one(13), 'throwaway', { plus: toss('choose') });
n1('kakushiba', '隠し刃', 1, one(8), 'hiddenblade', { onDiscard: rnd(9) });
n1('kakuremino', '隠れ蓑', 1, blk('ally', 9), 'strawcloak', { onDiscard: draw(1) });
n1('dokudama', '毒玉', 1, st('poison', 'all', 3), 'poisonball');
n1('hayagawari', '早変わり', 0, toss('choose'), 'quickchange', { plus: draw(1) });
n1('kimachi', '機を待つ', 1, next('energy', 2), 'waiting');
n1('fuiuchi', '不意打ち', 1, one(9, when('idle')), 'ambush');
n1('idaten', '韋駄天', 1, blk('allies', 4), 'swiftgod', { plus: draw(1) });
n1('shikomibari', '仕込み針', 0, one(3), 'needle', { plus: st('poison', 'one', 2) });

n2('kawarimi', '変わり身', 1, st('evade', 'ally', 1), 'afterimage', once);
n2('kodoku', '蠱毒', 1, { type: 'amplify', target: 'one', status: 'poison', times: 2 }, 'jar');
n2('mushibami', '蝕み斬り', 1, one(2, { per: 'poison' }), 'poisonblade');
n2('ranpa', '乱破の策', 1, st('vuln', 'all', 1), 'net');
n2('anki', '暗器仕込み', 1, stance('zeroBonus', 3), 'sleeve', once);
n2('genjutsu', '幻術', 1, st('confuse', 'one', 1), 'illusion', { mana: 30, once: true });
n2('bunshin', '影分身', 1, { type: 'echo', what: 'any', value: 1 }, 'shadowdouble');
n2('dokunuri', '毒塗り', 1, stance('attackPoison', 1), 'venomcoat', once);
n2('wanashi', '罠師', 1, stance('trapBonus', 3), 'trapper', once);
n2('kusarigama', '鎖鎌', 1, one(6, { per: 'ills' }), 'chainsickle');
n2('sutebachi', '捨て鉢', 1, all(5, { per: 'discarded' }), 'scatter');
n2('nagareya', '流れ矢', 1, stance('discardStrike', 4), 'strayarrow', once);
n2('mikiri', '見切り', 1, stance('evadeStrike', 11), 'readmove', once);
n2('enton', '煙遁', 1, blk('allies', 6), 'smokeescape', { onDiscard: blk('allies', 4) });
n2('oogama', '口寄せ・大蝦蟇', 2, blk('allies', 8), 'giantfrog', { plus: st('poison', 'all', 3) });
n2('katon', '火遁の術', 2, all(9, { versus: 'poison' }), 'firejutsu');
n2('suiton', '水遁の術', 1, blk('allies', 5), 'waterjutsu', { plus: next('block', 5) });
n2('yamiuchi', '闇討ち', 1, one(10, when('evading')), 'nightattack');
n2('hyourougan', '兵糧丸', 0, energy(2), 'pill', { plus: next('energy', -1), once: true });
n2('fukibari', '吹き針の雨', 1, st('poison', 'random', 2, 4), 'needlerain');
n2('saiki', '再起の策', 0, { type: 'recall', what: 'last' }, 'return', once);
n2('senpuku', '潜伏', 1, blk('ally', 7), 'lurking', { keep: true, keepGrow: 4 });
n2('kageboushi', '影法師', 3, one(25), 'longshadow', { cheaper: 'discarded' });
n2('shikakenaoshi', '仕掛け直し', 1, { type: 'amplify', target: 'all', status: 'trap', times: 2 }, 'rewire');
n2('dokushu', '毒酒', 1, st('poison', 'one', 5), 'poisonwine', { plus: st('weak', 'one', 2) });
n1('tezuma', '手妻', 1, { type: 'create', id: 't_shuriken', value: 2 }, 'conjure', { plus: draw(1) });
n2('minokonashi', '身のこなし', 1, blk('ally', 4, { per: 'cards' }), 'footwork');
n2('ninken', '忍犬の追跡', 1, one(9), 'ninjadog', { plus: next('draw', 1) });
n1('youdou', '陽動', 1, st('taunt', 'ally', 1), 'decoy', { plus: st('evade', 'ally', 1), once: true });
n2('ekibyou', '疫病', 1, stance('poisonSpread', 1), 'plague', once);
n2('kyuushomikiri', '急所見切り', 1, stance('vulnBonus', 4), 'weakpoint', once);

n3('dokugiri', '毒霧', 2, st('poison', 'all', 5), 'mist', { plus: st('weak', 'all', 2) });
n3('dokubaze', '毒爆ぜ', 1, { type: 'burst', target: 'all' }, 'poisonburst');
n3('dokuen', '毒煙幕', 2, stance('turnPoison', 3), 'censer', once);
n3('kasumi', '霞隠れ', 2, st('evade', 'allies', 1), 'veil', { mana: 40, once: true });
n3('kagemodoshi', '影戻し', 1, { type: 'recall', what: 'zero' }, 'shadowhand', once);
n3('senbon', '千本投げ', 1, toss('all', 0, 't_shuriken'), 'thousand');
n3('oborozuki', '朧月', 3, st('mist', 'allies', 1), 'hazymoon', once);
n3('tajuu', '多重影分身', 2, stance('turnEcho', 1), 'manyshadows', once);
n3('kunoichi', 'くノ一の舞', 1, stance('cardBlock', 1), 'kunoichi', once);
n3('momochi', '百地の秘伝', 1, stance('cardPoison', 1), 'secretbook', once);
n3('densen', '伝染', 1, { type: 'spread', target: 'one' }, 'contagion', once);
n3('mujin', '無尽の手裏剣', 1, stance('turnStar', 1), 'endlessstars', once);
n3('ansatsu', '暗殺', 2, one(22, { pierce: true, when: 'halfHp' }), 'assassin', once);
n2('kagami', '鏡写し', 0, { type: 'copy', value: 2 }, 'mirrorcopy', once);
n3('yamiyo', '闇夜の同士討ち', 2, st('confuse', 'all', 1), 'darknight', { mana: 60, once: true });
n3('futokoro', '懐刀', 1, stance('keepHand', 1), 'dagger', once);
n3('hayamimi', '早耳', 1, { type: 'draw', value: 7, upTo: true }, 'sharpear');

// =================================================================== 呪術 (yellow)
const m0 = c('magic', 'starter'), m1 = c('magic', 'common'), m2 = c('magic', 'uncommon'), m3 = c('magic', 'rare');
m0('hishiki', '火の式札', 1, summon('fire'), 'shikifire');
m0('tamashibari', '魂縛り', 1, st('doom', 'one', 11), 'soulbind', { plus: mana(15) });

m1('juso', '呪詛', 1, st('doom', 'one', 16), 'doll');
m1('meisou', '瞑想', 1, mana(35), 'orb');
m1('reifu', '霊符', 0, mana(20), 'talisman', once);
m1('misogi', '身削ぎの祈祷', 0, mana(30), 'candle', { blood: 4 });
m1('hyaku', '百物語', 1, one(3, { per: 'exhausted' }), 'candles');
m1('mizushiki', '水の式札', 1, summon('water'), 'shikiwater');
m1('kazeshiki', '風の式札', 1, summon('wind'), 'shikiwind');
m1('yamishiki', '闇の式札', 1, summon('dark'), 'shikidark');
m1('reidan', '霊撃', 0, one(13), 'spiritshot', { mana: 20 });
m1('ofuda', 'お札投げ', 1, one(7), 'throwtag', { plus: st('doom', 'one', 5) });
m1('hoshiura', '星占い', 1, { type: 'scry', value: 3 }, 'stargazing', { plus: draw(2) });
m1('kekkai', '結界', 1, blk('allies', 9), 'barrier', once);
m1('nenbutsu', '念仏', 0, st('regen', 'allies', 2), 'prayer', once);
m1('yakubarai', '厄払い', 1, burn('choose'), 'exorcism', { plus: blk('allies', 5) });
m1('hitodama', '人魂', 1, all(4), 'willowisp', { plus: st('doom', 'all', 3) });
m1('noroikugi', '呪い釘', 1, one(8, { versus: 'doom' }), 'cursednail');
m1('yobimizu', '呼び水', 0, { type: 'release', value: 1 }, 'lurewater');
m1('kuyou', '供養', 0, burn('random'), 'memorial', { plus: mana(20) });
m1('zashiki', '座敷童', 1, blk('ally', 8), 'zashiki', { plus: mana(10) });
m1('shakyou', '写経', 1, draw(2), 'sutra', { plus: mana(10) });
m2('kanashibari', '金縛り', 1, st('weak', 'one', 2), 'bindspell', { plus: st('seal', 'one', 2) });
m2('hitogata', '身代わり人形', 1, blk('ally', 17), 'paperdoll', once);
m1('katashiro', '形代流し', 0, { type: 'transfer', target: 'one' }, 'driftdoll');

m2('ushi', '丑の刻参り', 2, st('doom', 'one', 24), 'nail', { keep: true, keepGrow: 10 });
m2('kitsunebi', '狐火の術', 1, rnd(7, 5), 'foxfire', { mana: 35 });
m2('yowarime', '祟り目', 2, all(10, { versus: 'weak' }), 'evileye');
m2('shinsui', '神水', 1, st('regen', 'allies', 3), 'spring', { plus: mana(30), once: true });
m2('goma', '護摩行', 1, stance('exhaustBlock', 3), 'goma', once);
m2('kotodama', '言霊縛り', 0, st('seal', 'all', 2), 'kanji', { mana: 30 });
m2('shikigaeshi', '式神返し', 1, { type: 'release', value: 9 }, 'shikireturn');
m2('shouki', '召鬼', 2, summon('fire', 2), 'callonis');
m3('onmyou', '陰陽の気', 1, stance('shikiBonus', 2), 'taiji', once);
m2('gofuuheki', '護符壁', 1, stance('manaBlock', 1), 'tagwall', once);
m2('reiheki', '霊壁', 0, blk('allies', 2, { per: 'mana' }), 'spiritwall');
m2('tamashizume', '魂鎮め', 1, blk('allies', 0.3, { per: 'maxDoom' }), 'requiem');
m2('yakugaeshi', '厄返し', 1, all(6, { per: 'junk' }), 'returnill');
m2('akuryou', '悪霊憑き', 0, energy(2), 'possessed', { plus: { type: 'create', id: 't_tatari', value: 1, to: 'draw' } });
m2('yakujin', '疫病神', 1, stance('junkStrike', 12), 'plaguegod', once);
m2('joubutsu', '成仏', 1, stance('exhaustDraw', 1), 'ascend', once);
m2('kamioroshi', '神降ろし', 1, { type: 'freeTech' }, 'godcall');
m2('miko', '巫女の舞', 1, stance('techStrike', 6), 'mikodance', once);
m2('yobimodoshi', '呼び戻し', 1, { type: 'fetch', from: 'discard', value: 1 }, 'callback');
m2('masayume', '正夢', 0, { type: 'fetch', from: 'draw', value: 1 }, 'truedream', { mana: 15 });
m2('tamagurai', '魂喰らい', 1, one(11), 'souleater', { onKill: mana(60) });
m2('shourai', '百鬼招来', 1, summon('random', 2), 'monstercall', once);
m2('shikizeme', '式神総攻め', 1, one(7, { per: 'shiki' }), 'shikirush');
m2('fukamaru', '深まる呪い', 1, st('doom', 'one', 9), 'deepening', { grow: 6 });
m2('mizukagami', '水鏡', 1, { type: 'echo', what: 'skill', value: 1 }, 'watermirror');
m2('yomeiri', '狐の嫁入り', 1, heal('allies', 5), 'foxwedding', { plus: st('doom', 'all', 8), once: true });
m2('mangan', '満願', 1, one(10, when('fullMana')), 'fulfilled');
m3('tatarigami', '祟り神', 1, stance('doomSpread', 20), 'tatarigami', once);
m2('amagoi', '雨乞い', 1, mana(20), 'rainprayer', { plus: next('mana', 40) });
m2('kimon', '鬼門封じ', 0, { type: 'strip', target: 'one' }, 'sealgate', { plus: st('seal', 'one', 3) });
m2('ushimitsu', '丑三つ時', 1, st('doom', 'all', 10), 'midnight');

m3('ryouiki', '呪術・領域切断', 1, all(28), 'domain', { mana: 80 });
m3('kamikakushi', '神隠し', 1, st('stun', 'one', 1), 'gate', { mana: 50 });
m3('hyakki', '百鬼夜行', 1, st('doom', 'all', 24), 'parade', { mana: 40 });
m3('noroi', '呪い返し', 1, { type: 'amplify', target: 'one', status: 'doom', times: 2 }, 'mirrorcurse', once);
m3('sasayaki', '怨霊の囁き', 2, stance('turnDoom', 7), 'whisper', once);
m3('kashou', '火生三昧', 1, stance('exhaustStrike', 4), 'pyre', once);
m3('reimyaku', '霊脈解放', 1, one(6, { per: 'mana' }), 'beam');
m3('ryumyaku', '龍脈', 1, stance('manaRegen', 20), 'dragonline', once);
m3('tokidome', '時止め', 1, st('stun', 'all', 1), 'clock', { mana: 100, once: true });
m3('juunishin', '十二神将', 1, stance('shikiSlots', 2), 'twelve', { plus: summon('random'), once: true });
m3('hangon', '反魂', 1, { type: 'fetch', from: 'exhausted', value: 1 }, 'soulreturn', once);
m3('gomadaki', '護摩焚き', 2, burn('all', 0, 10), 'bonfire');
m3('taizan', '泰山府君', 2, stance('turnShiki', 1), 'taizan', once);
m3('kyuubi', '九尾の召喚', 2, summon('every'), 'ninetails', once);
m3('jusatsu', '呪殺', 2, all(0.6, { per: 'doom' }), 'cursekill');
m3('rinne', '輪廻転生', 0, { type: 'reshuffle' }, 'wheel', { plus: draw(3), once: true });
m3('kamigakari', '神懸かり', 0, energy(2), 'divine', { mana: 40 });

// =================================================================== 砲術 (black)
const g0 = c('gun', 'starter'), g1 = c('gun', 'common'), g2 = c('gun', 'uncommon'), g3 = c('gun', 'rare');
const load = (value: number, full?: true): Effect => ({ type: 'load', value, ...(full ? { full } : {}) });
const powder = (value: number): Effect => ({ type: 'powder', value });
const cannon = (value: number, turns = 1): Effect => ({ type: 'cannon', value, turns });
const fires = (ammo: number | 'all', x: Extra = {}): Extra => ({ ammo, ...x });
g0('tanegashima', '種子島', 1, one(14), 'musket', fires(1));
g0('taketaba', '竹束', 1, blk('ally', 8), 'bamboo', { plus: load(2) });

g1('hayagou', '早合', 0, load(2), 'cartridge');
g1('tamagome', '弾込め', 1, load(3), 'ramrod', { plus: draw(1) });
g1('nukidama', '貫き玉', 1, one(15, { pierce: true }), 'piercingball', fires(1));
g1('nirenju', '二連筒', 1, one(9, { hits: 2 }), 'doublebarrel', fires(2));
g1('sandan', '三段撃ち', 2, rnd(11, 3), 'threeranks', fires(3));
g1('chirashi', '散らし玉', 1, all(10), 'buckshot', fires(1));
g1('hourokuhiya', '焙烙火矢', 1, one(10, { splash: 5 }), 'firerocket', fires(1));
g1('kayakudutsu', '火薬筒', 0, powder(5), 'powderhorn');
g1('daijiri', '台尻打ち', 1, one(9, when('noAmmo')), 'riflebutt');
g1('yamagatana', '山刀', 1, one(8), 'hatchet', { plus: load(1) });
g1('sazama', '鉄砲狭間', 1, blk('allies', 5), 'loophole', { plus: load(1) });
g1('dorui', '土塁', 1, blk('ally', 9), 'earthwork', { plus: powder(2) });
g1('tatenarabi', '鉄の楯列', 2, blk('allies', 13), 'ironshields');
g1('tandutsu', '短筒', 0, one(9), 'pistol', fires(1, { keep: true }));
g1('yoroikudaki', '鎧砕き', 1, one(11), 'armorbreak', fires(1, { plus: st('vuln', 'one', 2) }));
g1('shouen', '硝煙', 1, blk('allies', 4), 'gunsmoke', { plus: st('weak', 'all', 1) });
g1('kizutsu', '木砲', 1, cannon(11), 'woodcannon');
g1('tsurube', '釣瓶撃ち', 1, all(6, { hits: 2 }), 'volleyfire', fires(2));
g1('monomi', '物見櫓', 1, draw(2), 'watchtower', { plus: load(1) });
g1('tameshi', '試し撃ち', 1, one(11), 'testshot', fires(1, { plus: draw(1) }));
g1('tamahiroi', '弾拾い', 0, load(1), 'gatherballs', { plus: draw(1) });
g1('shikin', '至近弾', 1, one(25), 'pointblank', fires(1, { blood: 4 }));
g1('hikiuchi', '引き撃ち', 1, one(9), 'fallback', fires(1, { plus: blk('allies', 4) }));

g2('ishibiya', '石火矢', 2, one(22, { splash: 10 }), 'mortarshot', fires(2));
g2('kakaezutsu', '抱え大筒', 2, one(34), 'handcannon', fires(2));
g2('houroku', '焙烙玉', 1, all(12), 'bomb', once);
g2('danyakuko', '弾薬庫', 1, stance('ammoMax', 3), 'magazine', { plus: load(3), once: true });
g2('hayagomegamae', '早込めの構え', 1, stance('loadTurn', 1), 'quickload', once);
g2('taketabajin', '竹束の陣', 1, stance('loadBlock', 3), 'bamboowall', once);
g2('hiden', '砲術秘伝', 1, stance('gunBonus', 2), 'gunmanual', once);
g2('choudan', '跳弾', 1, stance('shotStrike', 3), 'ricochet', once);
g2('sandangamae', '三段の構え', 1, stance('volley', 8), 'rankdrill', once);
g2('oodutsu', '大筒', 2, cannon(22), 'bigcannon');
g2('kyuuhou_g', '臼砲', 2, cannon(34, 2), 'mortar', fires(1));
g2('tenka', '点火', 0, { type: 'fire', value: 1, boost: 6 }, 'linstock');
g2('houdai', '砲台', 2, cannon(13), 'battery', { plus: blk('allies', 8) });
g2('shinan', '砲術指南', 1, stance('cannonBonus', 6), 'gunnermaster', once);
g2('chougou', '火薬調合', 1, powder(10), 'mixing', { plus: draw(1) });
g2('sogeki', '狙撃', 1, one(13, { first: true }), 'sniper', fires(1));
g2('hikae', '控えの銃', 1, stance('emptyLoad', 3), 'sparegun', once);
g2('niramizutsu', '睨み筒', 1, one(4, { per: 'ammo' }), 'aimedgun');
g2('buntori', '分捕り玉', 1, one(13), 'plunderedballs', fires(1, { onKill: load(4) }));
g2('souja', '掃射', 2, all(6, { hits: 3 }), 'strafe', fires(3));
g2('hidaru', '火樽', 1, all(6), 'firebarrel', { plus: st('vuln', 'all', 2) });
g2('issaisouten', '一斉装填', 1, load(6, true), 'fullload');
g2('tsukaikomi', '使い込んだ銃', 1, one(9), 'wornmusket', fires(1, { grow: 5 }));
g2('hayauchi', '早撃ち', 0, one(7, { hits: 2 }), 'quickdraw', fires(2));
g2('yonabe', '夜なべの弾作り', 1, load(2), 'casting', { plus: next('draw', 2) });
g2('tamabako', '弾箱の陰', 1, blk('allies', 2, { per: 'ammo' }), 'ammobox');
g2('joumon', '城門破り', 1, one(12, { pierce: true, when: 'guarded' }), 'gatebreaker', fires(1));
g2('furuzutsu', '古筒解体', 1, burn('choose'), 'dismantle', { plus: load(4) });
g2('tanebi', '種火', 0, energy(1), 'matchcord', fires(1, { plus: draw(1) }));
g2('hazeru', '爆ぜ玉の工夫', 1, stance('splashBonus', 7), 'burstball', once);
g2('uchitsukushi', '撃ち尽くし', 1, one(6, { flurry: 'ammo' }), 'emptying', fires('all'));

g3('kunikuzushi', '国崩し', 3, one(52, { splash: 18 }), 'cannon', fires(3));
g3('teppou', '鉄砲三段', 3, all(9, { hits: 3 }), 'guns', fires(3));
g3('tenkahou', '天下砲', 3, cannon(48, 2), 'greatcannon');
g3('issei', '一斉砲撃', 1, { type: 'fire', value: 9, boost: 8 }, 'allguns');
g3('hyakurai', '百雷', 2, all(6, { flurry: 'ammo' }), 'hundredthunder', fires('all'));
g3('suetsuke', '据え付け大筒', 2, stance('barrage', 7), 'mountedgun', once);
g3('tekkou', '徹甲弾', 2, stance('gunPierce', 1), 'steelball', once);
g3('bugyou', '火薬奉行', 1, stance('powderTurn', 4), 'powdermaster', once);
g3('kayakuko', '火薬庫爆破', 2, all(32), 'blowup', { blood: 10, once: true });
g3('senri', '千里眼の銃', 1, one(14, { pierce: true }), 'longgun', fires(1, { keep: true, keepGrow: 10 }));
g3('gourei', '鉄砲頭の号令', 0, energy(2), 'guncommand', { plus: load(3), once: true });
g3('gouten', '轟天雷', 2, one(20), 'thundercrash', fires(2, { plus: st('stun', 'one', 1), once: true }));
g3('sokushahou', '子母砲', 1, cannon(12), 'breechloader', { grow: 6 });
g3('karyuu', '火龍の咆哮', 1, all(9, { versus: 'vuln' }), 'firedragon', fires(2));
g3('houretsu', '砲列', 1, all(9, { per: 'cannons' }), 'gunrow');
g3('banzen', '万全の備え', 1, load(6, true), 'readiness', { plus: next('energy', 2) });
g3('rakujou', '落城の一撃', 2, one(25, when('halfHp')), 'castlefall', fires(2));

// =================================================================== 無色: from merchants, stories and captured castles
const f2 = c('free', 'uncommon'), f3 = c('free', 'rare');
f2('drawattack', '2ドロー＆攻撃', 1, { type: 'drawDamage', target: 'one', value: 11, draw: 2 }, 'scrollslash', { mana: 20 });
f2('kagyuu', '火牛の計', 1, all(10), 'fireoxen', { plus: st('bleed', 'all', 2), once: true });
f2('kyuuhou', '急報', 0, draw(3), 'letter', once);
f2('gungi', '軍議', 0, { type: 'cycle' }, 'cycle');
f2('kiyome', '清めの塩', 0, { type: 'cleanse' }, 'salt', once);
f2('kuujou', '空城の計', 1, stance('emptyDraw', 2), 'emptygate', once);
f2('ishin', '以心伝心', 1, stance('techBlock', 5), 'hearts', once);
f2('sae', '技の冴え', 1, stance('techDraw', 1), 'spark', once);
f2('toki', '鬨の声', 1, st('power', 'allies', 3), 'horn');
f2('kakuyoku', '鶴翼の陣', 2, all(3, { per: 'hand' }), 'crane');
f2('tatezuki', '楯突き', 1, one(1, { per: 'block' }), 'shieldbash');
f2('ishigaki', '石垣固め', 1, { type: 'fortify', target: 'ally' }, 'stones');
f2('sakamogi', '逆茂木', 1, st('thorns', 'allies', 5), 'stakes', once);
f2('souzure', '総崩れ', 1, { type: 'strip', target: 'all' }, 'brokenflag');
f2('shingari', '殿軍', 2, blk('ally', 26), 'rearguard', { keep: true });
f2('zenitsubute', '銭つぶて', 0, one(17), 'coinshot', { gold: 80 });
f2('baishuu', '買収', 0, st('stun', 'one', 1), 'bribe', { gold: 300, once: true });
f2('torinawa', '捕り縄', 0, { type: 'recapture' }, 'rope', { plus: draw(1), once: true });
f2('suketachi', '助太刀', 1, { type: 'discover', pool: 'own' }, 'helper', once);
f2('taryuu', '他流試合', 1, { type: 'discover', pool: 'other' }, 'dojo', once);
f2('hyoutan', '兵糧の備え', 0, { type: 'saveEnergy' }, 'supplies');
f2('hyoujou', '戦評定', 1, { type: 'cheapen', value: 1 }, 'council', once);
f2('jintou', '陣中食', 2, heal('allies', 9), 'riceball', once);
f2('kenshou', '懸賞首', 1, one(12), 'bounty', { onKill: { type: 'gold', value: 200 } });
f2('kachidoki', '勝ち鬨', 1, { type: 'gold', value: 120 }, 'spoils', once);
f3('touseki', '投石機', 3, all(8, { hits: 3 }), 'catapult');
f3('hajoutsui', '破城槌', 4, one(64), 'ram');
f3('roujou', '籠城', 1, stance('keepBlockPct', 50), 'castle', once);
f3('fuurin', '風林火山', 2, stance('might', 3), 'fuurin', once);
f3('senken', '先見の明', 1, stance('turnDraw', 1), 'telescope', once);
f3('gunshin', '軍神', 3, stance('turnEnergy', 1), 'wargod', { ...once, first: true });
f3('taishou', '大将交代', 0, { type: 'swapLeader', target: 'ally' }, 'swapleader', once);
f3('kagemusha', '影武者', 1, stance('secondWind', 1), 'bodydouble', once);
f3('bakuchi', '天下の大博打', 1, one(5, { per: 'dice' }), 'gamble');
f3('waboku', '和睦', 2, st('stun', 'all', 1), 'treaty', { plus: next('energy', -3), once: true });
f3('gekokujou', '下剋上', 2, { type: 'gouge', target: 'one', value: 40 }, 'usurper');
f3('hisaku', '秘策', 1, { type: 'gamble', value: 2 }, 'secretplan', once);

// =================================================================== 極: given up by the lords of the labyrinths alone. About twice what a rare card does, still one thing each
const signature = c('free', 'legend'), l1 = c('sword', 'legend'), l2 = c('ninja', 'legend'), l3 = c('magic', 'legend'), l4 = c('gun', 'legend');
signature('l_ootsunami', '沈み宮の大津波', 2, all(30), 'l_tsunami', { plus: st('weak', 'all', 2) });
signature('l_tokiwatari', '潮時渡り', 1, { type: 'echo', what: 'any', value: 3 }, 'l_tide', once);
signature('l_shintetsu', '神鉄の大槌', 2, one(48, { pierce: true }), 'l_hammer');
signature('l_meifu', '冥府の門', 2, st('doom', 'all', 38), 'l_hellgate');

l1('l_ichinotachi', '一の太刀', 2, one(28, { first: true }), 'l_onecut');
l1('l_shura', '修羅道', 1, stance('kenkiTurn', 5), 'l_shura', once);
l1('l_chizakura', '血桜', 1, stance('attackHeal', 3), 'l_bloodcherry', once);
l1('l_gorin', '五輪の太刀', 2, one(9, { hits: 5 }), 'l_fiverings');

l2('l_senbon', '千手観音の構え', 1, stance('turnStar', 3), 'l_thousandhands', once);
l2('l_oboro', '朧月夜', 2, st('evade', 'allies', 2), 'l_hazymoon', once);
l2('l_yamata', '蛇毒・八岐', 2, st('poison', 'all', 9), 'l_eightvenom');
l2('l_kagemai', '影の舞', 1, one(6, { per: 'cards' }), 'l_shadowdance');

l3('l_kaibyaku', '天地開闢', 1, all(52), 'l_genesis', { mana: 100 });
l3('l_yomotsu', '黄泉比良坂', 1, { type: 'amplify', target: 'all', status: 'doom', times: 2 }, 'l_yomotsu', once);
l3('l_amaterasu', '天照の加護', 1, stance('manaRegen', 50), 'l_sunblessing', once);
l3('l_shikigami_ou', '式神王', 2, stance('shikiBonus', 5), 'l_shikiking', once);

l4('l_ikazuchi', '神鳴りの巨砲', 3, cannon(58), 'l_thundergun');
l4('l_mugen', '尽きぬ弾倉', 1, stance('loadTurn', 4), 'l_endlessammo', once);
l4('l_ryuugan', '龍眼の一弾', 1, one(38, { pierce: true }), 'l_dragoneye', fires(3));
l4('l_hyappatsu', '百発百中', 2, stance('gunBonus', 5), 'l_bullseye', once);

// =================================================================== made by other cards: gone after use
c('ninja', 'token')('t_shuriken', '手裏剣', 0, one(5), 'star');

// =================================================================== 状態札: clutter of a battle, thrown into the deck by enemies; gone when it ends
const x0 = c('status', 'status'), junk: Effect = { type: 'junk' };
x0('t_doro', '泥', 1, junk, 'mud', once);
x0('t_ito', '蜘蛛の糸', 1, junk, 'web', { keep: true, once: true });
x0('t_hinoko', '火の粉', 0, junk, 'ember', { unplayable: true, onEnd: { type: 'loseHp', target: 'allies', value: 2 } });
x0('t_kizu', '手傷', 0, junk, 'gash', { unplayable: true });
x0('t_memai', '目眩', 0, junk, 'dizzy', { unplayable: true, fleeting: true });
x0('t_kyodatsu', '虚脱', 0, junk, 'hollow', { unplayable: true, fleeting: true, onDraw: { type: 'loseEnergy', value: 1 } });
x0('t_tatari', '祟り', 0, junk, 'haunt', { unplayable: true, onDraw: { type: 'loseHp', target: 'allies', value: 2 } });

// =================================================================== 呪い札: stay in the deck until a story or the merchant takes them away
const h = c('curse', 'curse');
h('onnen', '怨念', 0, junk, 'skull', { unplayable: true, onEnd: { type: 'loseHp', target: 'allies', value: 3 } });
h('ashikase', '足枷', 0, junk, 'shackle', { unplayable: true, keep: true });
h('gishin', '疑心暗鬼', 0, junk, 'doubt', { unplayable: true, onEnd: st('weak', 'allies', 1) });
h('okubyou', '臆病風', 0, junk, 'fright', { unplayable: true, onEnd: st('vuln', 'allies', 1) });
h('kaikon', '悔恨', 0, junk, 'regret', { unplayable: true, onEnd: { type: 'loseHp', target: 'leader', value: 1, per: 'hand' } });
h('uzuki', '古傷の疼き', 0, junk, 'oldwound', { unplayable: true, toll: 1 });
h('jubaku', '呪縛', 0, junk, 'chains', { unplayable: true, limit: 3 });
h('binbou', '貧乏神', 0, junk, 'poorgod', { unplayable: true, tithe: 60 });
h('nanadai', '七代祟り', 0, junk, 'sevengens', { unplayable: true, bound: true, onDraw: { type: 'loseHp', target: 'leader', value: 2 } });

export const CARDS: Record<string, CardDef> = Object.fromEntries(list.map((d) => [d.id, d]));
const RARITIES = ['common', 'uncommon', 'rare'];
/** Every regular card that can be won, found or bought by someone. */
export const POOL = list.filter((d) => RARITIES.includes(d.rarity));
export const FREE_POOL = POOL.filter((d) => d.school === 'free');
export const poolOf = (school: School) => POOL.filter((d) => d.school === school);
/** 極: in nobody's pool and no nation's book. */
export const LEGENDS = list.filter((d) => d.rarity === 'legend');
export const CURSES = list.filter((d) => d.school === 'curse');
/** The nations' whole books of about 75 cards each, starting cards included. */
export const bookOf = (f: MajorId) => list.filter((d) => d.school === SCHOOL_OF[f] && d.rarity !== 'token' && d.rarity !== 'legend');
export const isX = (d: CardDef) => ('per' in d.effect && ['energy', 'mana', 'kenki'].includes(d.effect.per!)) || (d.effect.type === 'damage' && d.effect.flurry === true);
/** Cards that get in the way: states and curses. */
export const isJunk = (d: CardDef) => d.school === 'status' || d.school === 'curse';
const SIGNATURE: Record<MajorId, [string, string]> = { red: ['nukiuchi', 'ukenagashi'], blue: ['dokukunai', 'shinobiashi'], yellow: ['hishiki', 'tamashibari'], black: ['tanegashima', 'taketaba'] };
export const startingDeck = (f: MajorId): string[] => [...Array<string>(5).fill(`naguru_${f}`), ...Array<string>(4).fill(`mamoru_${f}`), ...SIGNATURE[f]];
