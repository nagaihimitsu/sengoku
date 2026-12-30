import type { CardDef, Cond, Effect, LeaderMod, MajorId, School, Shiki, StatusId } from '../engine/types';

/**
 * Card pools: one per nation, plus the colourless cards everyone shares. A card does one thing; at most one rider (`plus`)
 * rounds it off. All numbers are PROVISIONAL except 殴る (1 energy, 10 damage) and the costs of the cards named in the design.
 * Rule of thumb: 1 energy = 10 damage to one, 7 to all, 10 block on one, 6 on all. A round of ammunition is worth 4 damage; what goes off a turn later, half as much again.
 * Black strikes about 15 % above this rule: without that its decks fail at the lords, and neither more rounds nor more block made up for it (docs/BALANCE.md).
 * Mana is the small change of a turn: 50 come back each turn, and that is the most a turn should ask for. Four cards that cost mana ask for 20 to 30
 * together: 5 for an ordinary card, 10 for a strong one, 15 to 30 for a rare one that turns a battle, never more than 40. About one card in five costs
 * mana, in every nation, mostly at no energy: above all stances and slow cards that nobody had a turn to spare for. A hand full of them can be played.
 * Only yellow has cards that give mana back, and nothing lowers a mana cost. So what a deck goes round with never costs mana: cards that draw, make
 * or bring back cards, give energy, or grow with the cards of the turn (`tests/content.test.ts` holds the pool to it).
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
const st = (status: StatusId, target: 'one' | 'all' | 'random' | 'ally' | 'allies' | 'self', value: number, hits?: number): Effect => ({ type: 'status', target, status, value, ...(hits ? { hits } : {}) });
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
const burn = (what: 'choose' | 'random' | 'all' | 'junk', value = 1, sting?: number): Effect => ({ type: 'burn', what, value, ...(sting ? { sting } : {}) });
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
r1('kabutowari', '兜割り', 2, one(20), 'helm', { plus: st('vuln', 'one', 2) });
r1('inazuma', '稲妻突き', 0, one(6), 'bolt', { keep: true });
r1('kirisaki', '切り裂き', 1, one(6), 'claw', { plus: st('bleed', 'one', 6) });
r1('eguri', '傷口抉り', 1, one(11, { versus: 'bleed' }), 'drip');
r1('sutemi', '捨て身', 1, one(21), 'charge', { blood: 5 });
r1('fumikomi', '踏み込み', 1, one(8), 'stepin', { plus: draw(1) });
r1('tsubazeri', '鍔迫り合い', 1, one(7), 'crossblades', { plus: blk('allies', 3) });
r1('mineuchi', '峰打ち', 2, one(30, { spare: true }), 'backblade');
r1('ashibarai', '足払い', 1, one(6), 'footsweep', { plus: st('weak', 'one', 2) });
r1('tachikaze', '太刀風', 1, all(5), 'windcut', { plus: kenki(1) });
r1('togi', '研ぎ澄まし', 1, kenki(4), 'whetstone');
r1('moroha', '諸刃の剣', 0, one(13), 'moroha', { blood: 3 });
r1('ketsuro', '血路', 0, draw(2), 'ketsuro', { blood: 4 });
r1('seigan', '正眼の構え', 0, blk('ally', 8), 'guardstance', { mana: 5, plus: kenki(1) });
r1('kaeshidou', '返し胴', 1, st('riposte', 'ally', 15), 'counter');
r1('maai', '間合い', 1, blk('ally', 8), 'distance', { plus: next('energy', 1) });
r1('katate', '片手突き', 0, one(3, { hits: 2 }), 'lunge');
r1('ikkatsu', '一喝', 0, st('riposte', 'ally', 10), 'glare', { mana: 5, plus: st('taunt', 'ally', 1) });

r2('iai', '居合', 2, one(20, { first: true }), 'sheath');
r2('tsubame', '燕返し', 1, one(10, { per: 'attacks' }), 'swallow');
r2('keppuu', '血風', 1, st('bleed', 'all', 6), 'whirl');
r2('ichii', '一意専心', 0, one(12, { per: 'energy' }), 'focusline');
r2('rengeki', '連撃の構え', 1, stance('combo3Block', 12), 'stancesword', once);
r2('tatamikake', '畳みかけ', 3, one(26), 'barrage', { cheaper: 'attacks' });
r2('saedachi', '冴え太刀', 2, one(20), 'keenblade', { grow: 8 });
r2('suigetsu', '水月', 1, st('riposte', 'allies', 8), 'watermoon');
r2('chigiri', '血の契り', 0, energy(2), 'pact', { blood: 6 });
r2('chikatana', '血刀の誓い', 1, kenki(7), 'chikatana', { blood: 4 });
r2('chishio', '血潮', 1, stance('kenkiHurt', 1), 'boilingblood', once);
r2('emono', '得物選び', 0, { type: 'fetch', from: 'draw', value: 1, attack: true }, 'rack', once);
r2('nitou', '二刀流', 1, { type: 'echo', what: 'attack', value: 1 }, 'twinblades');
r2('zanshin', '残心', 0, stance('bigBlock', 10), 'afterform', { mana: 5, once: true });
r2('kiyoroi', '気の鎧', 1, stance('kenkiGuard', 4), 'kiyoroi', once);
r2('renkan', '連環の型', 1, stance('combo3Draw', 2), 'renkan', once);
r2('kijin', '気刃', 1, one(7, { per: 'kenki' }), 'kiblade');
r2('chikemuri', '血煙', 1, all(12), 'bloodmist', { blood: 4 });
r2('kizuhiraki', '傷開き', 1, { type: 'amplify', target: 'one', status: 'bleed', times: 2 }, 'openwound');
r2('niou', '仁王立ち', 2, blk('ally', 30), 'guardian', { plus: st('taunt', 'ally', 1) });
r2('zatsunen', '雑念断ち', 1, burn('choose'), 'cutthought', { plus: kenki(4) });
r2('oowaza', '大業物', 1, stance('bigBonus', 15), 'greatsword', { mana: 5, once: true });
r2('shichuu', '死中の活', 2, all(15, when('hurt')), 'cornered');
r2('gonosen', '後の先', 0, all(1, { per: 'riposte' }), 'afterblow', { mana: 10 });
r2('mikirikokyuu', '見切りの呼吸', 0, stance('riposteDraw', 1), 'mikirikokyuu', { mana: 5, once: true });
r2('kaeshigokui', '返しの極意', 0, { type: 'amplify', target: 'allies', status: 'riposte', times: 2 }, 'kaeshigokui', { mana: 5 });
r2('bushidou', '武士道', 1, stance('riposteTurn', 4), 'bushido', once);
r2('chisui', '血吸いの刃', 1, one(9, { drain: 50 }), 'bloodblade');
r2('hayawaza', '早業', 1, { type: 'cheapen', attack: true, value: 1 }, 'quickhand', once);
r2('iji', '意地', 1, blk('ally', 0.8, { per: 'missing' }), 'willpower');

r3('kenbu', '奥義・剣舞', 3, one(54), 'moonslash');
r3('ranbu', '乱れ突き', 1, { type: 'damage', target: 'random', value: 5, hits: 2, more: 'attacks' }, 'slash5');
r3('setsugekka', '雪月花', 0, stance('combo3Strike', 14), 'flowermoon', { mana: 10, once: true });
r3('kaerichi', '返り血', 1, stance('attackBleed', 2), 'splash', once);
r3('haisui', '背水の一刀', 2, one(1, { per: 'missing' }), 'riverblade');
r3('kijinran', '気刃嵐', 2, all(5, { per: 'kenki' }), 'kistorm');
r3('noutou', '納刀', 1, stance('kenkiKeep', 50), 'noutou', once);
r3('chitagiri', '血の滾り', 1, stance('bloodStrike', 6), 'chitagiri', once);
r3('ienukizu', '癒えぬ傷', 1, stance('bleedKeep', 1), 'ienukizu', { once: true, plus: st('bleed', 'all', 5) });
r3('fudoushin', '不動心', 3, stance('riposteKeep', 1), 'fudoushin', { once: true, plus: st('riposte', 'allies', 4) });
r3('kenki', '剣鬼', 1, stance('kenkiTurn', 3), 'sworddemon', { plus: kenki(3), once: true });
r3('musou', '無双', 1, stance('comboEnergy', 1), 'peerless', once);
r3('meikyou', '明鏡止水', 1, { type: 'kenkiDouble' }, 'stillwater', once);
r3('shura', '修羅の道', 1, stance('bloodEnergy', 1), 'shura', once);
r3('hatsudachi', '初太刀', 1, stance('bigCheap', 1), 'firststrike', { first: true, once: true });
r3('keishou', '奥義継承', 0, { type: 'fetch', from: 'discard', value: 1, free: true }, 'lineage', once);
r3('kaigan', '開眼', 3, stance('critGauge', 5), 'kaigan', { once: true, plus: kenki(4) });
r3('seichuu', '静中の動', 3, stance('keepHand', 1), 'seichuu', { once: true, plus: blk('allies', 12) });
r2('enjin', '円陣', 2, blk('allies', 14), 'enjin', { mana: 5, plus: st('riposte', 'allies', 5) });
r2('sayanouchi', '鞘の内', 2, blk('allies', 14), 'sayanouchi', { mana: 5, plus: kenki(5) });
r2('inochi', '命の灯', 2, blk('allies', 20), 'inochi', { blood: 4 });
r2('yoroinosuki', '鎧の隙', 2, stance('openerVuln', 2), 'yoroinosuki', { once: true, plus: draw(1) });
r2('kimen', '鬼面斬り', 2, all(14), 'kimen', { plus: st('weak', 'all', 1) });
r2('chishigure', '血時雨', 2, all(14, { drain: 50 }), 'chishigure', once);

// =================================================================== 忍術 (blue)
const n0 = c('ninja', 'starter'), n1 = c('ninja', 'common'), n2 = c('ninja', 'uncommon'), n3 = c('ninja', 'rare');
n0('dokukunai', '毒苦無', 1, one(8), 'poisonkunai', { plus: st('poison', 'one', 6) });
n0('shinobiashi', '忍び足', 1, blk('ally', 9), 'tiptoe', { plus: { type: 'create', id: 't_shuriken', value: 1 } });

n1('dokuya', '毒矢', 1, { type: 'status', target: 'one', status: 'poison', value: 7, stack: true }, 'poisonarrow');
n1('shuriken', '手裏剣の束', 1, { type: 'create', id: 't_shuriken', value: 3 }, 'stars');
n1('migawari', '空蝉', 0, blk('ally', 6), 'log');
n1('kemuri', '煙玉', 0, st('weak', 'all', 1), 'smoke', once);
n1('kagenui', '影縫い', 0, one(8), 'shadowpin', { mana: 5, plus: st('seal', 'one', 2) });
n1('makibishi', '撒菱', 1, st('trap', 'all', 7), 'caltrops');
n1('otoshiana', '落とし穴', 1, st('trap', 'one', 17), 'pitfall');
n1('happou', '八方手裏剣', 1, all(5, { hits: 2 }), 'eightstars');
n1('shinobigaeshi', '忍び返し', 1, blk('ally', 7), 'spikewall', { plus: st('trap', 'all', 5) });
n1('karuwaza', '軽業', 1, draw(3), 'acrobat', { plus: toss('choose') });
n1('nagesute', '投げ捨て', 1, one(15), 'throwaway', { plus: toss('choose') });
n1('kakuremino', '隠れ蓑', 1, blk('ally', 9), 'strawcloak', { onDiscard: draw(1) });
n1('dokudama', '毒玉', 1, st('poison', 'all', 4), 'poisonball');
n1('hayagawari', '早変わり', 0, toss('choose'), 'quickchange', { plus: draw(1) });
n1('kawarimi', '変わり身', 1, st('evade', 'ally', 1), 'afterimage');
n1('yamiuchi', '闇討ち', 1, one(10, when('evading')), 'nightattack');
n1('idaten', '韋駄天', 1, blk('allies', 6), 'swiftgod', { plus: draw(1) });
n1('shikomibari', '仕込み針', 0, one(3), 'needle', { plus: st('poison', 'one', 2) });

n2('kodoku', '蠱毒', 1, { type: 'amplify', target: 'one', status: 'poison', times: 2 }, 'jar');
n2('mushibami', '蝕み斬り', 1, one(3, { per: 'poison' }), 'poisonblade');
n2('ranpa', '乱破の策', 1, st('vuln', 'all', 2), 'net');
n2('anki', '暗器仕込み', 1, stance('zeroBonus', 5), 'sleeve', once);
n2('genjutsu', '幻術', 1, st('confuse', 'one', 1), 'illusion', { mana: 10, once: true });
n2('bunshin', '影分身', 1, { type: 'echo', what: 'any', value: 1 }, 'shadowdouble');
n2('dokunuri', '毒塗り', 1, stance('attackPoison', 2), 'venomcoat', once);
n2('wanashi', '罠師', 0, stance('trapBonus', 4), 'trapper', { mana: 5, once: true });
n2('kusarigama', '鎖鎌', 0, one(7, { per: 'ills' }), 'chainsickle', { mana: 5 });
n2('sutebachi', '捨て鉢', 1, all(8, { per: 'discarded' }), 'scatter');
n2('nagareya', '流れ矢', 1, stance('discardStrike', 8), 'strayarrow', once);
n2('mikiri', '見切り', 1, stance('evadeStrike', 11), 'readmove', once);
n2('enton', '煙遁', 0, blk('allies', 7, { per: 'energy' }), 'smokeescape', { onDiscard: blk('allies', 5) });
n2('oogama', '口寄せ・大蝦蟇', 2, blk('allies', 9), 'giantfrog', { plus: st('poison', 'all', 4) });
n2('katon', '火遁の術', 2, all(11, { versus: 'poison' }), 'firejutsu');
n2('zanei', '残影', 1, one(8, { per: 'evade' }), 'zanei');
n2('kasumigiri', '霞斬り', 1, one(7), 'kasumigiri', { plus: st('evade', 'self', 1) });
n2('utsusemi_g', '空蝉の極意', 0, stance('evadeDraw', 1), 'utsusemi', { mana: 5, once: true });
n2('hyourougan', '兵糧丸', 0, energy(2), 'pill', { plus: next('energy', -1), once: true });
n2('fukibari', '吹き針の雨', 2, st('poison', 'random', 3, 4), 'needlerain');
n2('kisaku', '奇策', 1, blk('allies', 5), 'kisaku', { onDiscard: energy(1) });
n2('ukemi', '受け身', 1, stance('discardBlock', 6), 'ukemi', once);
n2('kageboushi', '影法師', 3, one(44), 'longshadow', { cheaper: 'discarded' });
n2('shikakenaoshi', '仕掛け直し', 0, { type: 'amplify', target: 'all', status: 'trap', times: 2 }, 'rewire', { mana: 10 });
n2('kibaku', '起爆', 0, st('trap', 'all', 4), 'kibaku', { mana: 5, plus: { type: 'spring' } });
n2('karakuri', 'からくり屋敷', 1, stance('turnTrap', 6), 'karakuri', once);
n1('tezuma', '手妻', 1, { type: 'create', id: 't_shuriken', value: 2 }, 'conjure', { plus: draw(1) });
n2('minokonashi', '身のこなし', 1, blk('ally', 6, { per: 'cards' }), 'footwork');
n2('hijin', '飛刃乱舞', 1, one(7, { per: 'cards' }), 'hijin');
n1('youdou', '陽動', 1, st('evade', 'ally', 1), 'decoy', { plus: st('taunt', 'ally', 1) });
n2('ekibyou', '疫病', 1, stance('poisonSpread', 1), 'plague', once);

n3('dokugiri', '毒霧', 2, st('poison', 'all', 5), 'mist', { plus: st('weak', 'all', 2) });
n3('dokubaze', '毒爆ぜ', 1, { type: 'burst', target: 'all' }, 'poisonburst');
n3('dokuen', '毒煙幕', 2, stance('turnPoison', 4), 'censer', once);
n3('kasumi', '霞隠れ', 2, st('evade', 'allies', 1), 'veil', { mana: 15 });
n3('kirigakure', '霧隠れの術', 2, stance('turnEvade', 1), 'kirigakure', once);
n3('nijuu', '二重の罠', 1, stance('trapKeep', 50), 'nijuu', once);
n3('kagemodoshi', '影戻し', 0, { type: 'recall', what: 'zero' }, 'shadowhand', { mana: 10, once: true });
n3('senbon', '千本投げ', 1, toss('all', 0, 't_shuriken'), 'thousand');
n3('oborozuki', '朧月', 2, st('mist', 'allies', 1), 'hazymoon', once);
n3('tajuu', '多重影分身', 3, stance('turnEcho', 1), 'manyshadows', once);
n2('kunoichi', 'くノ一の舞', 1, stance('cardBlock', 1), 'kunoichi', once);
n3('momochi', '百地の秘伝', 1, stance('cardPoison', 1), 'secretbook', once);
n3('mujin', '無尽の手裏剣', 1, stance('turnStar', 2), 'endlessstars', once);
n3('ansatsu', '暗殺', 2, one(24, { pierce: true, when: 'evading' }), 'assassin');
n2('kagami', '鏡写し', 0, { type: 'copy', value: 2 }, 'mirrorcopy', once);
n3('yamiyo', '闇夜の同士討ち', 2, st('confuse', 'all', 1), 'darknight', { mana: 20, once: true });
n3('hayamimi', '早耳', 1, { type: 'draw', value: 7, upTo: true }, 'sharpear');
n3('torikabuto', '鳥兜', 3, stance('poisonBonus', 6), 'torikabuto', { once: true, plus: st('poison', 'all', 3) });
n3('yatsugibaya', '矢継ぎ早', 3, stance('comboEnergy', 2), 'yatsugibaya', { once: true, plus: { type: 'create', id: 't_shuriken', value: 3 } });
n3('shinshutsu', '神出鬼没', 3, stance('turnDraw', 3), 'shinshutsu', { once: true, plus: draw(2) });
n3('denkou', '電光石火', 3, draw(3), 'denkou', { once: true, plus: { type: 'cheapen', value: 3 } });
n2('machibuse', '待ち伏せ', 2, stance('noAttackEnergy', 1), 'machibuse', { once: true, plus: blk('allies', 9) });
n2('mizugumo', '水蜘蛛', 2, blk('allies', 11), 'mizugumo', { mana: 5, plus: st('evade', 'self', 1) });
n2('shouzoku', '忍び装束', 2, blk('allies', 9), 'shouzoku', { plus: { type: 'create', id: 't_shuriken', value: 3 } });
n1('sutekunai', '捨て苦無', 0, one(9, { flurry: true }), 'sutekunai', { onDiscard: draw(2) });
n2('hashigure', '刃時雨', 0, all(8, { flurry: true }), 'hashigure');

// =================================================================== 呪術 (yellow)
/** 祟り comes home with the hand that calls it. */
const tatari: Effect = { type: 'create', id: 't_tatari', value: 1, to: 'discard' }, cursed = (value: number): Effect => ({ type: 'create', id: 't_tatari', value });
const m0 = c('magic', 'starter'), m1 = c('magic', 'common'), m2 = c('magic', 'uncommon'), m3 = c('magic', 'rare');
m0('hishiki', '火の式札', 1, summon('fire'), 'shikifire');
m0('tamashibari', '魂縛り', 1, st('doom', 'one', 11), 'soulbind', { plus: mana(15) });

m1('juso', '呪詛', 1, st('doom', 'one', 20), 'doll');
m1('meisou', '瞑想', 1, mana(35), 'orb', { plus: draw(1) });
m1('reifu', '霊符', 0, mana(20), 'talisman', once);
m1('mizushiki', '水の式札', 1, summon('water'), 'shikiwater');
m1('kazeshiki', '風の式札', 1, summon('wind'), 'shikiwind');
m1('yamishiki', '闇の式札', 1, summon('dark'), 'shikidark');
m1('reidan', '霊撃', 0, one(13), 'spiritshot', { mana: 10 });
m1('ofuda', 'お札投げ', 0, one(7), 'throwtag', { mana: 5, plus: st('doom', 'one', 6) });
m1('kinju', '禁呪', 1, all(13), 'kinju', { plus: cursed(1) });
m1('maen', '魔縁', 1, draw(3), 'maen', { plus: tatari });
m1('hiwatari', '火渡り', 1, one(13), 'hiwatari', { plus: burn('choose') });
m1('kekkai', '結界', 0, blk('allies', 12), 'barrier', { mana: 5, once: true });
m1('yakubarai', '厄払い', 1, burn('choose'), 'exorcism', { plus: blk('allies', 5) });
m1('hitodama', '人魂', 1, all(7), 'willowisp', { mana: 5, plus: st('doom', 'all', 7) });
m1('noroikugi', '呪い釘', 1, one(8, { versus: 'doom' }), 'cursednail');
m1('yobimizu', '呼び水', 0, { type: 'release', value: 1 }, 'lurewater');
m1('kago', '厄神の加護', 1, blk('allies', 12), 'cursedward', { plus: cursed(2) });
m1('gomagi', '護摩木', 1, blk('allies', 5), 'gomawood', { onBurn: energy(2) });
m1('kuyou', '供養', 0, burn('choose'), 'memorial', { plus: mana(20) });
m1('shakyou', '写経', 1, draw(2), 'sutra', { plus: mana(20) });
m2('kanashibari', '金縛り', 0, st('weak', 'one', 2), 'bindspell', { mana: 5, plus: st('seal', 'one', 2) });
m2('hitogata', '身代わり人形', 1, blk('ally', 12), 'paperdoll', { onBurn: blk('allies', 8) });

m2('ushi', '丑の刻参り', 2, st('doom', 'one', 28), 'nail', { keep: true, keepGrow: 10 });
m2('kitsunebi', '狐火の術', 1, rnd(7, 5), 'foxfire', { mana: 15 });
m2('yowarime', '祟り目', 1, all(7, { versus: 'doom' }), 'evileye');
m2('hyaku', '百物語', 2, one(12, { per: 'exhausted' }), 'candles');
m2('bonnou', '煩悩焚き', 1, burn('choose'), 'burnpassion', { plus: draw(2) });
m2('okuribi', '送り火', 0, one(12), 'sendfire', { mana: 10, onBurn: all(12) });
m2('goma', '護摩行', 1, stance('exhaustBlock', 4), 'goma', once);
m2('shikigaeshi', '式神返し', 0, { type: 'release', value: 9 }, 'shikireturn', { mana: 5, plus: summon('random') });
m2('shouki', '召鬼', 2, summon('fire', 3), 'callonis');
m3('onmyou', '陰陽の気', 1, stance('shikiBonus', 3), 'taiji', once);
m2('gofuuheki', '護符壁', 1, stance('manaBlock', 1), 'tagwall', once);
m2('reiheki', '霊壁', 0, blk('allies', 3, { per: 'mana' }), 'spiritwall');
m2('tamashizume', '魂鎮め', 1, blk('allies', 0.35, { per: 'maxDoom' }), 'requiem');
m2('yakugaeshi', '厄返し', 1, all(7, { per: 'junk' }), 'returnill');
m2('akuryou', '悪霊憑き', 0, energy(2), 'possessed', { plus: { type: 'create', id: 't_tatari', value: 1, to: 'draw' } });
m2('yakujin', '疫病神', 1, stance('junkStrike', 12), 'plaguegod', once);
m2('yakuyoke', '厄除けの注連縄', 1, stance('junkBlock', 10), 'yakuyoke', once);
m2('ooharae', '大祓', 1, burn('junk', 0, 20), 'ooharae');
m2('reiki', '霊気の迸り', 1, stance('manaStrike', 2), 'reiki', once);
m2('joubutsu', '成仏', 1, stance('exhaustDraw', 1), 'ascend', once);
m2('miko', '巫女の舞', 1, stance('techStrike', 16), 'mikodance', { once: true, first: true });
m2('masayume', '正夢', 0, { type: 'fetch', from: 'draw', value: 1 }, 'truedream', { mana: 10 });
m2('shourai', '百鬼招来', 1, summon('random', 2), 'monstercall', once);
m2('shikizeme', '式神総攻め', 1, one(9, { per: 'shiki' }), 'shikirush');
m2('fukamaru', '深まる呪い', 1, { type: 'amplify', target: 'one', status: 'doom', times: 2 }, 'deepening');
m2('mizukagami', '水鏡', 1, { type: 'echo', what: 'skill', value: 1 }, 'watermirror');
m2('yomeiri', '狐の嫁入り', 1, heal('allies', 5), 'foxwedding', { plus: st('doom', 'all', 10), once: true });

m3('kamikakushi', '神隠し', 1, st('stun', 'one', 1), 'gate', { mana: 20 });
m3('hyakki', '百鬼夜行', 1, st('doom', 'all', 24), 'parade', { mana: 20 });
m3('noroi', '呪い返し', 1, { type: 'amplify', target: 'all', status: 'doom', times: 2 }, 'mirrorcurse', once);
m3('sasayaki', '怨霊の囁き', 2, stance('turnDoom', 8), 'whisper', once);
m3('kashou', '火生三昧', 1, stance('exhaustStrike', 5), 'pyre', once);
m3('reimyaku', '霊脈解放', 1, one(8, { per: 'mana' }), 'beam');
m3('tokidome', '時止め', 3, st('stun', 'all', 1), 'clock', { once: true, plus: next('draw', 2) });
m3('juunishin', '十二神将', 1, stance('shikiSlots', 2), 'twelve', { plus: summon('random'), once: true });
m3('hangon', '反魂', 1, { type: 'fetch', from: 'exhausted', value: 1, free: true }, 'soulreturn', once);
m3('gouka', '業火の契り', 1, stance('turnEnergy', 1), 'hellpact', { plus: stance('turnJunk', 1), once: true });
m3('kataku', '火宅', 3, stance('skillBurn', 1), 'burninghouse', once);
m3('gomadaki', '護摩焚き', 2, burn('all', 0, 12), 'bonfire');
m3('magatsu', '禍津の契り', 2, stance('junkFuel', 2), 'magatsu', once);
m3('taizan', '泰山府君', 3, stance('turnShiki', 1), 'taizan', { once: true, plus: summon('random') });
m3('kyuubi', '九尾の召喚', 2, summon('every'), 'ninetails', once);
m3('jusatsu', '呪殺', 2, all(1, { per: 'doom' }), 'cursekill');
m3('rinne', '輪廻転生', 0, { type: 'reshuffle' }, 'wheel', { plus: draw(3), once: true });
m3('kamigakari', '神懸かり', 0, energy(2), 'divine', { mana: 15 });
m2('kotodamashi', '言霊', 3, stance('magicBonus', 8), 'kotodamashi', once);
m3('yamabiko', '山彦', 3, stance('turnEcho', 1), 'yamabiko', { fleeting: true, once: true });
m3('mandoue', '万灯会', 3, stance('exhaustCard', 1), 'mandoue', once);
m2('gohou', '護法童子', 2, stance('summonBlock', 5), 'gohou', once);
m2('misogimizu', '禊の水', 2, blk('allies', 10), 'misogimizu', { plus: summon('water') });
m2('koujin', '荒神の炉', 2, blk('allies', 14), 'koujin', { plus: burn('choose') });
m2('kujiin', '九字の印', 0, blk('allies', 7, { per: 'energy' }), 'kujiin');
m2('honryuu', '龍脈の奔流', 2, all(5, { per: 'mana' }), 'honryuu');

// =================================================================== 砲術 (black)
const g0 = c('gun', 'starter'), g1 = c('gun', 'common'), g2 = c('gun', 'uncommon'), g3 = c('gun', 'rare');
const load = (value: number, full?: true): Effect => ({ type: 'load', value, ...(full ? { full } : {}) });
const powder = (value: number): Effect => ({ type: 'powder', value });
const cannon = (value: number, turns = 1): Effect => ({ type: 'cannon', value, turns });
const fires = (ammo: number | 'all', x: Extra = {}): Extra => ({ ammo, ...x });
g0('tanegashima', '種子島', 1, one(16), 'musket', fires(1));
g0('taketaba', '竹束', 1, blk('ally', 8), 'bamboo', { plus: load(2) });

g1('hayagou', '早合', 0, load(3), 'cartridge');
g1('nirenju', '二連筒', 1, one(10, { hits: 2 }), 'doublebarrel', fires(2));
g1('sandan', '三段撃ち', 2, rnd(14, 3), 'threeranks', fires(3));
g1('hourokuhiya', '焙烙火矢', 1, one(15, { splash: 9 }), 'firerocket', fires(1));
g1('nagehouroku', '投げ焙烙', 1, one(13, { splash: 9 }), 'nagehouroku');
g1('kayakudutsu', '火薬筒', 0, powder(9), 'powderhorn');
g1('yamagatana', '山刀', 1, one(9), 'hatchet', { plus: load(1) });
g1('sazama', '鉄砲狭間', 1, blk('allies', 7), 'loophole', { plus: load(1) });
g1('dorui', '土塁', 1, blk('ally', 9), 'earthwork', { plus: powder(7) });
g1('tatenarabi', '鉄の楯列', 1, blk('allies', 13), 'ironshields', { mana: 5 });
g1('tandutsu', '短筒', 0, one(10), 'pistol', fires(1, { keep: true }));
g1('yoroikudaki', '鎧砕き', 1, one(13), 'armorbreak', fires(1, { plus: st('vuln', 'one', 2) }));
g1('shouen', '硝煙', 1, blk('allies', 4), 'gunsmoke', { plus: st('weak', 'all', 1) });
g1('kizutsu', '木砲', 1, cannon(13), 'woodcannon');
g1('tsurube', '釣瓶撃ち', 1, all(8, { hits: 2 }), 'volleyfire', fires(2));
g1('monomi', '物見櫓', 1, draw(2), 'watchtower', { plus: load(2) });
g1('tameshi', '試し撃ち', 1, one(15), 'testshot', fires(1, { plus: draw(1) }));
g1('tamahiroi', '弾拾い', 0, load(1), 'gatherballs', { plus: draw(1) });
g1('shikin', '至近弾', 1, one(29), 'pointblank', fires(1, { blood: 4 }));
g1('hikiuchi', '引き撃ち', 1, one(10), 'fallback', fires(1, { plus: blk('allies', 4) }));

g2('ishibiya', '石火矢', 2, one(32, { splash: 16 }), 'mortarshot', fires(2));
g2('kakaezutsu', '抱え筒', 1, one(32, { heft: 3 }), 'handcannon', fires(2, { mana: 10 }));
g2('danyakuko', '弾薬庫', 1, stance('ammoMax', 3), 'magazine', { plus: load(3), once: true });
g2('taketabajin', '竹束の陣', 1, stance('loadBlock', 8), 'bamboowall', once);
g2('hiden', '砲術秘伝', 1, stance('gunBonus', 3), 'gunmanual', once);
g2('choudan', '跳弾', 1, stance('shotStrike', 7), 'ricochet', once);
g2('sandangamae', '三段の構え', 1, stance('volley', 16), 'rankdrill', once);
g2('oodutsu', '大筒', 2, cannon(25), 'bigcannon');
g2('kyuuhou_g', '臼砲', 1, cannon(10), 'mortar', { plus: draw(1) });
g2('tenka', '点火', 0, { type: 'fire', value: 1, boost: 12 }, 'linstock');
g2('houdai', '砲台', 2, cannon(15), 'battery', { plus: blk('allies', 8) });
g2('shinan', '砲術指南', 1, stance('cannonBonus', 10), 'gunnermaster', { mana: 5, once: true });
g2('chougou', '火薬調合', 1, powder(17), 'mixing', { plus: draw(1) });
g2('sogeki', '狙撃', 1, one(17, { first: true }), 'sniper', fires(1));
g2('hikae', '控えの銃', 0, stance('emptyLoad', 4), 'sparegun', { mana: 5, plus: load(3), once: true });
g2('niramizutsu', '睨み筒', 1, one(6, { per: 'ammo' }), 'aimedgun');
g2('souja', '掃射', 0, all(10, { flurry: true }), 'strafe', fires(2));
g2('hidaru', '火樽', 1, all(9), 'firebarrel', { plus: st('vuln', 'all', 2) });
g2('issaisouten', '一斉装填', 1, load(6, true), 'fullload');
g2('tsukaikomi', '使い込んだ銃', 1, one(13), 'wornmusket', fires(1, { grow: 6 }));
g2('hayauchi', '早撃ち', 0, one(8, { hits: 2 }), 'quickdraw', fires(2));
g2('tamabako', '弾箱の陰', 1, blk('allies', 2, { per: 'ammo' }), 'ammobox');
g2('furuzutsu', '古筒解体', 0, burn('choose'), 'dismantle', { plus: load(2) });
g2('hazeru', '爆ぜ玉の工夫', 1, stance('splashBonus', 14), 'burstball', { mana: 5, once: true });
g2('uchitsukushi', '撃ち尽くし', 1, one(8, { flurry: 'ammo' }), 'emptying', fires('all'));

g3('kunikuzushi', '国崩し', 3, one(53, { splash: 21, heft: 3 }), 'cannon', fires(3));
g3('teppou', '鉄砲三段', 3, all(10, { hits: 3 }), 'guns', fires(3, { cheaper: 'attacks' }));
g3('tenkahou', '天下砲', 3, cannon(55, 2), 'greatcannon');
g3('issei', '一斉砲撃', 1, { type: 'fire', value: 9, boost: 16 }, 'allguns', { mana: 10 });
g3('hyakurai', '百雷', 3, all(5, { flurry: 'ammo' }), 'hundredthunder', fires('all'));
g3('suetsuke', '据え付け大筒', 2, stance('barrage', 8), 'mountedgun', once);
g3('tekkou', '徹甲弾', 1, stance('gunThrough', 1), 'steelball', { mana: 5, plus: powder(14), once: true });
g3('bugyou', '火薬奉行', 3, stance('powderTurn', 12), 'powdermaster', once);
g3('kayakuko', '火薬庫爆破', 0, all(18, { per: 'energy' }), 'blowup', { blood: 10, once: true });
g3('hourokujikomi', '焙烙仕込み', 1, stance('gunSplash', 10), 'hourokujikomi', { mana: 5, once: true });
g3('senganzutsu', '千貫筒', 1, one(23, { heft: 4 }), 'senganzutsu', fires(2, { mana: 15 }));
g3('tsutsusaki', '筒先の壁', 2, all(6, { per: 'ammo' }), 'tsutsusaki');
g3('senri', '千里眼の銃', 1, one(16, { pierce: true }), 'longgun', fires(1, { keep: true, keepGrow: 10 }));
g3('gourei', '鉄砲頭の号令', 0, energy(2), 'guncommand', { plus: load(3), once: true });
g3('gouten', '轟天雷', 1, one(23), 'thundercrash', fires(2, { plus: st('stun', 'one', 1), once: true }));
g3('sokushahou', '子母砲', 1, cannon(14), 'breechloader', { grow: 7 });
g3('karyuu', '火龍の咆哮', 1, all(18, { versus: 'vuln' }), 'firedragon', fires(2, { mana: 10 }));
g3('banzen', '万全の備え', 1, load(6, true), 'readiness', { plus: next('energy', 2) });
g3('rakujou', '落城の一撃', 2, one(32, { ...when('halfHp'), heft: 2 }), 'castlefall', fires(2));
g3('kurumauchi', '車撃ち', 3, stance('gunBonus', 6), 'kurumauchi', { plus: load(3), once: true });
g3('furaku', '不落の城', 3, stance('keepBlockPct', 100), 'furaku', { plus: blk('allies', 10), once: true });
g2('babousaku', '馬防柵', 2, stance('turnBlock', 7), 'babousaku', once);
g2('sakayose', '逆寄せ', 2, all(1, { per: 'block' }), 'sakayose');
g2('fusehinawa', '伏せ火縄', 2, blk('allies', 10), 'fusehinawa', { plus: powder(14) });
g2('mochidate', '持ち楯', 2, blk('allies', 7), 'mochidate', { plus: { type: 'freeCards', value: 1 } });
g2('nokihouroku', '退き焙烙', 2, one(14, { splash: 9 }), 'nokihouroku', { plus: blk('allies', 13) });
g2('sakemeuchi', '裂け目撃ち', 1, one(18, { versus: 'vuln' }), 'sakemeuchi', fires(1));
g2('ninotama', '二の玉', 0, one(14), 'ninotama', fires(1, { onKill: 'back' }));
g2('uchinaoshi', '撃ち直し', 1, { type: 'fetch', from: 'discard', value: 1 }, 'uchinaoshi', { plus: load(2) });

// =================================================================== 無色: from merchants, stories and captured castles
const f2 = c('free', 'uncommon'), f3 = c('free', 'rare');
f2('drawattack', '巻物斬り', 1, { type: 'drawDamage', target: 'one', value: 11, draw: 2 }, 'scrollslash', { mana: 10 });
f2('kagyuu', '火牛の計', 1, all(10), 'fireoxen', { plus: st('bleed', 'all', 2), once: true });
f2('kyuuhou', '急報', 0, draw(3), 'letter', once);
f2('gungi', '軍議', 0, { type: 'cycle' }, 'cycle');
f2('kiyome', '清めの塩', 0, { type: 'cleanse' }, 'salt', once);
f2('ishin', '以心伝心', 0, stance('techBlock', 20), 'hearts', { mana: 5, once: true, first: true });
f2('toki', '鬨の声', 1, st('power', 'allies', 3), 'horn');
f2('kakuyoku', '鶴翼の陣', 2, all(4, { per: 'hand' }), 'crane');
f2('tatezuki', '楯突き', 0, one(1, { per: 'block' }), 'shieldbash', { mana: 10 });
f2('ishigaki', '石垣固め', 0, { type: 'fortify', target: 'ally' }, 'stones', { mana: 5 });
f2('sakamogi', '逆茂木', 1, st('thorns', 'allies', 5), 'stakes', once);
f2('souzure', '総崩れ', 1, { type: 'strip', target: 'all' }, 'brokenflag', { plus: st('vuln', 'all', 1) });
f2('shingari', '殿軍', 2, blk('ally', 28), 'rearguard', { keep: true });
f2('zenitsubute', '銭つぶて', 0, one(17), 'coinshot', { gold: 80 });
f2('baishuu', '買収', 0, st('stun', 'one', 1), 'bribe', { gold: 300, once: true });
f2('torinawa', '捕り縄', 0, one(12, { spare: true }), 'rope', { plus: { type: 'recapture' }, once: true });
f2('taryuu', '他流試合', 0, { type: 'discover', pool: 'other' }, 'dojo', { mana: 5, once: true });
f2('hyoutan', '兵糧の備え', 0, { type: 'saveEnergy' }, 'supplies', { plus: next('energy', 1) });
f2('hyoujou', '戦評定', 1, { type: 'cheapen', value: 1 }, 'council', once);
f2('jintou', '陣中食', 2, heal('allies', 9), 'riceball', once);
f2('kenshou', '懸賞首', 2, one(24), 'bounty', { onKill: { type: 'gold', value: 250 } });
f3('touseki', '投石機', 3, all(8, { hits: 3 }), 'catapult');
f3('hajoutsui', '破城槌', 3, one(44, when('guarded')), 'ram');
f3('roujou', '籠城', 2, stance('keepBlockPct', 50), 'castle', { plus: blk('allies', 10), once: true });
f3('fuurin', '風林火山', 1, stance('might', 3), 'fuurin', { mana: 10, once: true });
f3('senken', '先見の明', 2, stance('turnDraw', 2), 'telescope', once);
f3('gunshin', '軍神', 2, stance('turnEnergy', 1), 'wargod', { mana: 20, ...once, first: true });
f3('kagemusha', '影武者', 0, stance('secondWind', 1), 'bodydouble', { mana: 10, once: true });
f3('bakuchi', '天下の大博打', 1, one(5, { per: 'dice' }), 'gamble');
f3('waboku', '和睦', 2, st('stun', 'all', 1), 'treaty', { plus: next('energy', -1), once: true });
f3('gekokujou', '下剋上', 2, { type: 'gouge', target: 'one', value: 40 }, 'usurper');
f3('hisaku', '秘策', 1, { type: 'gamble', value: 2 }, 'secretplan', once);
f3('ichimi', '一味同心', 3, stance('armor', 4), 'ichimi', { once: true, plus: blk('allies', 8) });
f3('kuruma', '車懸かりの陣', 2, stance('shuffleEnergy', 2), 'kuruma', { once: true, plus: { type: 'reshuffle' } });
f3('myoushu', '妙手', 2, { type: 'awaken' }, 'myoushu', { keep: true, once: true });
f2('ifuu', '威風堂々', 2, { type: 'wane', target: 'one', value: 5 }, 'ifuu', once);
f2('injiuchi', '印地打ち', 0, one(5), 'injiuchi', { plus: draw(1) });

// =================================================================== 極: given up by the lords of the labyrinths alone. About twice what a rare card does, still one thing each
const signature = c('free', 'legend'), l1 = c('sword', 'legend'), l2 = c('ninja', 'legend'), l3 = c('magic', 'legend'), l4 = c('gun', 'legend');
signature('l_ootsunami', '沈み宮の大津波', 2, all(30), 'l_tsunami', { plus: st('weak', 'all', 2) });
signature('l_tokiwatari', '潮時渡り', 1, { type: 'echo', what: 'any', value: 3 }, 'l_tide', once);
signature('l_shintetsu', '神鉄の大槌', 2, one(48, { pierce: true }), 'l_hammer');
signature('l_meifu', '冥府の門', 2, st('doom', 'all', 38), 'l_hellgate');

l1('l_ichinotachi', '一の太刀', 2, one(28, { first: true }), 'l_onecut');
l1('l_shura', '修羅の化身', 1, stance('kenkiTurn', 5), 'l_shura', { ...once, blood: 6 });
l1('l_chizakura', '血桜', 1, stance('attackHeal', 3), 'l_bloodcherry', once);
l1('l_gorin', '五輪の太刀', 2, one(9, { hits: 5 }), 'l_fiverings');

l2('l_senbon', '千手観音の構え', 1, stance('turnStar', 3), 'l_thousandhands', once);
l2('l_oboro', '朧月夜', 2, st('evade', 'allies', 2), 'l_hazymoon', once);
l2('l_yamata', '蛇毒・八岐', 2, st('poison', 'all', 9), 'l_eightvenom');
l2('l_kagemai', '影の舞', 1, one(6, { per: 'cards' }), 'l_shadowdance');

l3('l_kaibyaku', '天地開闢', 1, all(52), 'l_genesis', { mana: 40 });
l3('l_yomotsu', '黄泉比良坂', 1, { type: 'amplify', target: 'all', status: 'doom', times: 3 }, 'l_yomotsu', once);
l3('l_amaterasu', '天照の加護', 1, stance('manaRegen', 50), 'l_sunblessing', once);
l3('l_shikigami_ou', '式神王', 2, stance('shikiBonus', 5), 'l_shikiking', once);

l4('l_ikazuchi', '神鳴りの巨砲', 3, cannon(66), 'l_thundergun');
l4('l_mugen', '尽きぬ弾倉', 1, stance('loadTurn', 4), 'l_endlessammo', once);
l4('l_ryuugan', '龍眼の一弾', 1, one(44, { pierce: true }), 'l_dragoneye', fires(3));
l4('l_hyappatsu', '百発百中', 2, stance('gunBonus', 5), 'l_bullseye', once);

// =================================================================== made by other cards: gone after use
c('ninja', 'token')('t_shuriken', '手裏剣', 0, one(5), 'star');

// =================================================================== 状態札: clutter of a battle, thrown into the deck by enemies; gone when it ends
const x0 = c('status', 'status'), junk: Effect = { type: 'junk' };
x0('t_doro', '泥', 1, junk, 'mud', once);
x0('t_ito', '蜘蛛の糸', 1, junk, 'web', { keep: true, once: true });
x0('t_hinoko', '火の粉', 0, junk, 'ember', { unplayable: true, onEnd: { type: 'loseHp', target: 'allies', value: 2 } });
x0('t_kizu', '負傷', 0, junk, 'gash', { unplayable: true });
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
export const isX = (d: CardDef) => ('per' in d.effect && ['energy', 'mana', 'kenki'].includes(d.effect.per!)) || (d.effect.type === 'damage' && d.effect.flurry === true);
/** Cards that get in the way: states and curses. */
export const isJunk = (d: CardDef) => d.school === 'status' || d.school === 'curse';
const SIGNATURE: Record<MajorId, [string, string]> = { red: ['nukiuchi', 'ukenagashi'], blue: ['dokukunai', 'shinobiashi'], yellow: ['hishiki', 'tamashibari'], black: ['tanegashima', 'taketaba'] };
export const startingDeck = (f: MajorId): string[] => [...Array<string>(5).fill(`naguru_${f}`), ...Array<string>(4).fill(`mamoru_${f}`), ...SIGNATURE[f]];
