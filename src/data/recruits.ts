import type { Ground, RecruitRule } from '../engine/types';

/**
 * Who can be hired, and when. Which people live in a nation depends on its land: every territory has grounds (data/territories.ts), and
 * every ordinary person asks for some of them. The conditions are looked at anew each time, so a territory lost closes the door again;
 * whoever has been hired stays. A step of development is five turns of an administrator (buildTurns in config.ts), and the steps of all places
 * of a kind are added up, so three administrators in three towns bring three. All numbers are PROVISIONAL.
 *
 * To add somebody: a hire(...) entry in warriors.ts, a line in growth.ts and one here. Spirits have no place in this table: they join in
 * stories only (`join` in sites.ts and dungeons/), and a test makes sure that nobody is forgotten.
 *
 *   own('town', 3)            three towns                     built('castle', 2)   two steps of development in castles, added up
 *   own(['road', 'waste'], 2) two places that are both        all('n11', 'na')     these very places
 *   from('town', [a, b], [c]) a and b together, or else c
 */
export const GROUNDS: Record<Ground, { name: string; /** where to look for it */ note: string }> = {
  town: { name: '町', note: '家や田畑が集まる地' },
  castle: { name: '城', note: '本拠と、各地の城' },
  road: { name: '街道', note: '初めは誰の国でもなかった道沿いの地' },
  waste: { name: '荒れ地', note: '砂と岩の地、廃墟' },
  wild: { name: '山林', note: '山と森' },
  water: { name: '水辺', note: '海、湖、川' },
  temple: { name: '寺社', note: '社、塔、霊山と、その門前' },
};
export const GROUND_IDS = Object.keys(GROUNDS) as Ground[];

const list = (on: Ground | Ground[]) => (Array.isArray(on) ? on : [on]);
const own = (on: Ground | Ground[], count: number) => ({ on: list(on), count });
const built = (on: Ground | Ground[], steps: number) => ({ on: list(on), built: steps });
const all = (...places: string[]) => ({ places });
const from = (ground: RecruitRule['from'], ...ways: RecruitRule['ways']): RecruitRule => ({ from: ground, ways });

export const RECRUIT_RULES: Record<string, RecruitRule> = {
  // --- wherever a banner is raised ---
  c_chounin: from('start'), ashigaru: from('start'), c_nouhei: from('start'),
  // --- towns: trades and entertainers ---
  c_shounin: from('town', [own('town', 4)], [built('town', 1)]),
  c_kaji: from('town', [own('town', 5)], [built('town', 2)]),
  c_monjin: from('town', [own('town', 3)], [built('town', 1)]), // red
  c_kitoushi: from('town', [own('town', 4)], [built('town', 1)]), // yellow
  c_karuwaza: from('town', [own('town', 6)], [built('town', 2)]),
  c_rikishi: from('town', [own('town', 7)], [built('town', 3)]),
  // --- castles: soldiers under a banner, and those who lead them ---
  c_aka: from('castle', [built('castle', 1)], [own('castle', 2)]), c_ao: from('castle', [built('castle', 1)], [own('castle', 2)]), // each nation its own
  c_ki: from('castle', [built('castle', 1)], [own('castle', 2)]), c_kuro: from('castle', [built('castle', 1)], [own('castle', 2)]),
  c_teppou: from('castle', [built('castle', 1)], [own('castle', 2)]), // black
  c_deshi: from('castle', [built('castle', 2)], [own('castle', 2)]), // yellow
  c_onnamusha: from('castle', [built('castle', 2)], [own('castle', 2)]), // red
  c_oozutsu: from('castle', [built('castle', 2)], [own('castle', 2)]), // black
  c_yumi: from('castle', [built('castle', 1)], [own('castle', 2)]),
  c_jizamurai: from('castle', [built('castle', 2)], [own('castle', 2)]),
  c_kiba: from('castle', [own('castle', 2), built('castle', 1)], [own('castle', 3)]),
  c_ashigarudai: from('castle', [own('castle', 3), built('castle', 2)]),
  c_samuraidai: from('castle', [own('castle', 4), built('castle', 3)]),
  // --- roads: people on the move ---
  c_tabibito: from('road', [own('road', 1)]),
  c_kusuri: from('road', [own('road', 3)], [built('road', 1)]),
  c_hikyaku: from('road', [own('road', 5)], [own('road', 3), own('town', 4)]),
  c_biwa: from('road', [own('road', 6)], [built('road', 2)]),
  c_uranai: from('road', [own('road', 7), own('town', 4)]),
  c_tosei: from('road', [own('road', 9)], [built('road', 3)]),
  c_youjin: from('road', [own('road', 10), own('town', 4)]),
  // --- roads through barren land: rough people without a master ---
  nobushi: from('waste', [own(['road', 'waste'], 1)], [own(['road', 'wild'], 3)]),
  c_rounin: from('waste', [own(['road', 'waste'], 2)], [own('road', 11)]),
  c_sanzoku: from('waste', [own(['road', 'waste'], 1), own('wild', 3)], [own(['road', 'wild'], 5)]),
  c_burai: from('waste', [own(['road', 'waste'], 3)], [own('waste', 2), own('road', 13)]),
  c_youhei: from('waste', [own(['road', 'waste'], 3), own('castle', 2)], [built('waste', 2)]),
  c_musha: from('waste', [own('waste', 5)], [own('waste', 3), own('road', 15)], [built('waste', 3)]),
  // --- mountains and forests ---
  c_ryoushi: from('wild', [own('wild', 2)], [built('wild', 1)]),
  c_annai: from('wild', [own('wild', 3)], [built('wild', 1)]),
  c_genin: from('wild', [own('wild', 1)], [built('castle', 1)]), // blue
  c_yamabushi: from('wild', [own('wild', 4)], [own('wild', 2), own('temple', 1)], [built('wild', 2)]),
  // --- sea, lakes and rivers ---
  c_gyofu: from('water', [own('water', 3)], [built('water', 1)]),
  c_suigun: from('water', [own('water', 3)], [built('water', 1)]), // blue
  c_sendou: from('water', [own('water', 4)], [built('water', 2)]),
  c_funanori: from('water', [own('water', 5), own('town', 4)], [own(['water', 'castle'], 1)], [built('town', 2)]), // sea castles, and the harbour of a town that has grown
  // --- shrines, temples and holy mountains ---
  c_miko: from('temple', [own('temple', 1)]),
  c_sou: from('temple', [own('temple', 2)], [built('temple', 1)]),
  c_souhei: from('temple', [own('temple', 3)], [all('n11', 'na')], [all('n30', 'n36', 'inari')]),
};
