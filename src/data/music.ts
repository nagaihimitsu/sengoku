import { FACTIONS } from './factions';
import type { GameState, MajorId } from '../engine/types';

/**
 * The music of the game, written as scores. src/ui/synth.ts plays them on synthesised instruments, src/ui/bgm.ts brings them to the speaker.
 *
 * A note is a degree of the scale, 1 upwards; ' and , move it by an octave. `-` holds the note before, `.` is a rest, `+` joins notes to a
 * chord, ^ strikes the neighbour above first, ~ repeats a struck note quickly. Spaces and | are for the eye. A drum line has one letter for
 * each stroke (see DRUMS). Every sign lasts 1/step of a beat. A line shorter than its section is repeated until the section is full.
 */
export type Inst = 'koto' | 'bass' | 'shamisen' | 'biwa' | 'shaku' | 'fue' | 'pad' | 'rin' | 'drums';
export const DRUMS: Record<string, string> = { D: '大太鼓', d: '大太鼓（弱く）', t: '締太鼓', T: '締太鼓（強く）', k: '縁', c: 'チャッパ', g: '銅鑼', w: '木魚', b: '鈴', s: '神楽鈴', a: '鉄床', o: '水滴', v: '風' };
export const SCALES = {
  in: [0, 1, 5, 7, 8], pelog: [0, 1, 3, 7, 8], hira: [0, 2, 3, 7, 8], yo: [0, 3, 5, 7, 10], ryo: [0, 2, 4, 7, 9],
  minor: [0, 2, 3, 5, 7, 8, 10], phryg: [0, 1, 3, 5, 7, 8, 10], hijaz: [0, 1, 4, 5, 7, 8, 10],
};
export interface Part { on: Inst; /** loudness, about 0 to 1 */ vol: number; /** -1 left, 1 right */ pan?: number; /** share of the hall */ wet?: number; /** octaves up or down */ oct?: number; /** signs to a beat, 2 unless given */ step?: number;
  /** section letters -> notes; a key of several letters stands for all of them */ play: Record<string, string> }
export interface Piece { name: string; bpm: number; /** MIDI note of degree 1 */ key: number; scale: keyof typeof SCALES; /** the order of the sections; it starts over at the end */ form: string; /** bars of four beats in each section, 8 unless given */ bars?: Record<string, number>; /** evens out the pieces against each other */ level: number; parts: Part[] }

/** Writes an accompaniment as a row of chord names, one a bar. */
const chords = (shape: Record<string, string>, row: string) => row.split(' ').map((k) => shape[k]).join('|');

// ---------- the four nations: on the map ----------
const redA = '1--2 3-2-|1--- 5,---|1--2 3-4-|3--- ----|4--5 4-3-|2--3 2-1-|5,-1- 2-1-|1--- ---.', redB = '4-4- 5-4-|1^\'--- 5-4-|5-4- 3-2-|3--- ---.|4-4- 5-4-|3-2- 1---|5,-1- 2-3-|1--- ---.';
const redS = { E: "1.41' .41'.", D: '5,.35 .35.', A: '3,.13 .13.', G: '2.45 .45.' }, redL = { E: '1,--- --5,,-', D: '5,,--- --3,-', A: '3,,--- --1,-', G: '2,--- --5,,-' };
const redRow = 'E D E A G E D E', redRowB = 'G E G A G A D E';

const blueA = '4--- --5-|4-3- 2---|3--- 2-1-|2--- ---.|1--2 3-4-|5--- 4-3-|2-3- 2-5,-|1--- ---.', blueB = "1'--- 5-4-|5--- 4---|3-4- 5-4-|2--- ---.|1'--2' 1'-5-|4-5- 4-3-|2--- 3-2-|1--- ---.";
const blueK = { A: "1341' 3'1'43", F: "5,135 1'531", E: "4,242' 4'2'42" }, blueL = { A: '1,--- 4,---', F: '5,,--- 1,---', E: '4,,--- 2,---' };
const blueRow = 'A E F E A F E A', blueRowB = 'A F A E F A E A';

const goldA = '3--4 5-4-|3-2- 1---|2--3 2-1-|5,--- ---.|1--2 3-5-|4--- 3-2-|1-2- 3-2-|1--- ---.', goldB = "5-5- 1'-5-|4--- 3---|5-4- 3-4-|2--- ---.|3-4- 5-1'-|5-4- 3-2-|1-2- 3-2-|1--- ---.";
const goldK = { G: "1341' 3'1'43", E: "5,135 1'531", D: "4,242' 4'2'42" }, goldL = { G: '1,--- 4,---', E: '5,,--- 3,---', D: '4,,--- 2,---' };
const goldRow = 'G E D E G E D G', goldRowB = 'E G E D E G D G';

const blackA = '1--1 2-3-|4--- 3---|2-3- 2-1-|4,--- ---.|1--1 2-3-|4--5 4---|3-2- 1-2-|1--- ---.', blackB = "5--- 4-3-|4--- 3-2-|3--- 2-1-|2--- ---.|5--5 1'-5-|4-5- 4-3-|2-1- 2-4,-|1--- ---.";
const blackS = { D: '1.1. 4.31', B: '5,.5,. 3.15,', A: '4,.4,. 2.4,2' }, blackL = { D: '1,--- 1,-4,,-', B: '5,,--- 5,,-1,-', A: '4,,--- 4,,-2,-' };
const blackRow = 'D D B A D A B D', blackRowB = 'B D B A B D A D';

// ---------- battles ----------
const warA = "1--2 3-5-|5--- 4-3-|6--5 3-1-|2--- ---.|1--2 3-5-|6--5 6-1'-|7--6 5-4-|5--- ----", warB = "1'--- 7-5-|6--- 5-3-|4--5 6-5-|5--- ---.|1'--2' 1'-7-|6-7- 1'-6-|5-4- 3-2-|1--- ---.";
const warS = { i: "11'5 11'5 15", VI: '6,63 6,63 6,3', VII: '7,74 7,74 7,4', v: '5,52 5,52 5,2', iv: "44'1' 44'1' 41'" }, warL = { i: '1,--1, --1,-', VI: '6,,--6,, --6,,-', VII: '7,,--7,, --7,,-', v: '5,,--5,, --5,,-', iv: '4,,--4,, --4,,-' };
const warRow = 'i i VI VII i VI VII v', warRowB = 'i VI iv v i VI v i';

const lordA = "5--- 6-5-|3--- 2---|1--2 3-2-|1--- ---.|5--- 6-5-|1'--- 7-6-|5-6- 4-5-|5--- ---.", lordB = "1'-1'- 2'-1'-|7--- 5---|6-6- 7-6-|5--- 3---|4-4- 5-4-|3--- 1---|2--3 2-7,-|1--- ---.";
const lordS = { i: '11.1 2.17,', II: '22.2 3.21', VI: '6,6,.6, 7,.6,5,', iv: '44.4 5.43', VII: '7,7,.7, 1.7,6,', III: '33.3 4.32' }, lordL = { i: '1,-1,- --1,-', II: '2,-2,- --2,-', VI: '6,,-6,,- --6,,-', iv: '4,,-4,,- --4,,-', VII: '7,,-7,,- --7,,-', III: '3,-3,- --3,-' };
const lordC = { i: '1+5---', III: '3+7---', iv: '4,+1---', VI: '6,+3---', VII: '7,+4---' };
const lordRow = 'i VII VI i i VI III i', lordRowB = 'VI III iv i iv VI VII i';

const skyA = "1--- --5-|6--- 5-4-|3--- 4-3-|2--- ---.|1--- 3-5-|6--- 1'-6-|5-4- 3-2-|1--- ---.", skyB = "5--- 6-5-|1'--- 7-6-|5--6 5-4-|3--- ---.|4--- 5-4-|6--- 5-4-|4-2- 3-2-|1--- ---.";
const skyK = { I: "1351' 5353", II: "2462' 6464", iv: "4,146 41'61", vii: '7,247 4242' }, skyL = { I: '1,--1, --1,-', II: '2,--2, --2,-', iv: '4,,--4,, --4,,-', vii: '7,,--7,, --7,,-' };
const skyC = { I: '1+3+5-------', II: '2+4+6-------', iv: "4+6+1'-------", vii: '7,+2+4-------' }, skyRow = 'I iv I II I iv vii I', skyRowB = 'I iv I I iv II vii I';

const march = 'D...d...D.d.t.t.|D...d...D.d.tttt', charge = 'D..tt.d.D.t.d.t.|D..tt.d.D.t.dtTt';

const score = <K extends string>(all: Record<K, Piece>) => all;
export const PIECES = score({
  title: {
    name: '天下布札', bpm: 63, key: 62, scale: 'in', form: 'XABaB', bars: { X: 4 }, level: 0.91, parts: [
      { on: 'shaku', vol: 0.62, pan: 0.12, wet: 0.5, play: { A: '4--- --5-|4--- 3---|2-3- 4---|1--- ---.|1--2 3-4-|5--- 4-3-|2--- 3-2-|1--- ---.', B: "1'--- --2'-|1'--- 5-4-|5-4- 3---|4--- ---.|1'-2'- 3'---|2'-1'- 5---|4-5- 4-2-|1--- ---." } },
      { on: 'koto', vol: 0.74, pan: 0.25, wet: 0.4, play: { a: '4^--- --5-|4~--- 3---|2-3- 4---|1--- 4-1\'-|1--2 3-4-|5^--- 4-3-|2~--- 3-2-|1--- ----' } },
      { on: 'koto', vol: 0.4, pan: -0.3, wet: 0.4, oct: -1, play: { X: chords({ D: "141'4 1''4'1'4", G: "31'3'1' 5'3'1'3'", E: "252'3' 5'3'2'5" }, 'D E D D'), Aa: chords({ D: "141'4 1''4'1'4", G: "31'3'1' 5'3'1'3'", E: "252'3' 5'3'2'5" }, 'D D E D G E E D'), B: chords({ D: "141'4 1''4'1'4", G: "31'3'1' 5'3'1'3'", E: "252'3' 5'3'2'5" }, 'D D G D G E E D') } },
      { on: 'bass', vol: 0.5, wet: 0.2, oct: -2, step: 1, play: { X: '1---|2---|1---|1--4', Aa: '1---|1---|2---|1---|3---|2---|2---|1--4', B: '1---|1---|3---|1---|3---|2---|2---|1--4' } },
      { on: 'pad', vol: 0.22, wet: 0.6, step: 1, play: { B: "1+3+1'---|1+3+1'---|1+3+1'---|1+4+1'---|1+3+1'---|2+3+5---|1+3---|1+4+1'---" } },
      { on: 'drums', vol: 0.42, wet: 0.45, play: { X: 'D.......|........|b.......|......dd', A: 'D.......|........|b.......|........', a: 'b.......|........|........|......dd', B: 'D.....d.|........|b.......|......dD' } },
    ],
  },
  map_red: {
    name: '緋の旗', bpm: 94, key: 64, scale: 'yo', form: 'XABaBA', bars: { X: 4 }, level: 0.87, parts: [
      { on: 'fue', vol: 0.56, pan: 0.15, wet: 0.35, oct: 1, play: { A: redA, B: redB } },
      { on: 'shamisen', vol: 0.68, pan: 0.2, wet: 0.2, play: { a: redA } },
      { on: 'shamisen', vol: 0.34, pan: -0.3, wet: 0.18, oct: -1, play: { X: chords(redS, 'E D A E'), Aa: chords(redS, redRow), B: chords(redS, redRowB) } },
      { on: 'bass', vol: 0.5, wet: 0.12, oct: -1, play: { X: chords(redL, 'E D A E'), Aa: chords(redL, redRow), B: chords(redL, redRowB) } },
      { on: 'drums', vol: 0.36, pan: 0.1, wet: 0.2, step: 4, play: { XABa: 'D..t..t.d.t...t.|D..t..t.d.t.t.k.' } },
    ],
  },
  map_blue: {
    name: '雪嶺の霧', bpm: 78, key: 69, scale: 'hira', form: 'XAaBAB', bars: { X: 4 }, level: 1.04, parts: [
      { on: 'shaku', vol: 0.55, pan: 0.15, wet: 0.5, play: { A: blueA, B: blueB } },
      { on: 'koto', vol: 0.72, pan: 0.3, wet: 0.45, play: { a: blueA } },
      { on: 'koto', vol: 0.34, pan: -0.3, wet: 0.4, oct: -1, play: { X: chords(blueK, 'A F E A'), Aa: chords(blueK, blueRow), B: chords(blueK, blueRowB) } },
      { on: 'bass', vol: 0.44, wet: 0.2, oct: -1, play: { X: chords(blueL, 'A F E A'), Aa: chords(blueL, blueRow), B: chords(blueL, blueRowB) } },
      { on: 'drums', vol: 0.26, pan: -0.1, wet: 0.45, play: { X: 'v.......|........|w.......|......ww', A: 'w...w...|w...w.ww', a: 'v.......|........|....w...|......ww', B: 'd...w...|w...w.ww' } },
    ],
  },
  map_yellow: {
    name: '黄金の社', bpm: 84, key: 67, scale: 'ryo', form: 'XAaBAB', bars: { X: 4 }, level: 1.02, parts: [
      { on: 'fue', vol: 0.46, pan: 0.15, wet: 0.45, oct: 1, play: { A: goldA, B: goldB } },
      { on: 'koto', vol: 0.66, pan: 0.25, wet: 0.4, play: { a: goldA, B: goldB } },
      { on: 'koto', vol: 0.32, pan: -0.3, wet: 0.35, oct: -1, play: { X: chords(goldK, 'G E D G'), Aa: chords(goldK, goldRow), B: chords(goldK, goldRowB) } },
      { on: 'bass', vol: 0.44, wet: 0.2, oct: -1, play: { X: chords(goldL, 'G E D G'), Aa: chords(goldL, goldRow), B: chords(goldL, goldRowB) } },
      { on: 'rin', vol: 0.16, pan: 0.4, wet: 0.6, step: 1, oct: 1, play: { X: "4...|3...|2...|1'...", ABa: '....|3...|....|1...' } },
      { on: 'drums', vol: 0.28, wet: 0.3, play: { X: 's.......|........', AaB: 's...w...|w...w.w.' } },
    ],
  },
  map_black: {
    name: '天元の砲列', bpm: 88, key: 62, scale: 'hira', form: 'XAaBAB', bars: { X: 4 }, level: 0.77, parts: [
      { on: 'shaku', vol: 0.5, pan: 0.15, wet: 0.35, play: { B: blackB } },
      { on: 'biwa', vol: 0.6, pan: 0.15, wet: 0.22, play: { A: blackA, a: blackA } },
      { on: 'fue', vol: 0.26, pan: 0.3, wet: 0.45, oct: 1, play: { a: blackA } },
      { on: 'biwa', vol: 0.4, pan: -0.3, wet: 0.16, oct: -1, play: { X: chords(blackS, 'D B A D'), Aa: chords(blackS, blackRow), B: chords(blackS, blackRowB) } },
      { on: 'bass', vol: 0.5, wet: 0.12, oct: -1, play: { X: chords(blackL, 'D B A D'), Aa: chords(blackL, blackRow), B: chords(blackL, blackRowB) } },
      { on: 'drums', vol: 0.42, wet: 0.25, step: 4, play: { XAaB: march } },
    ],
  },
  battle: {
    name: '合戦', bpm: 138, key: 62, scale: 'minor', form: 'XAaBCaB', bars: { X: 4, C: 4 }, level: 0.66, parts: [
      { on: 'fue', vol: 0.62, pan: 0.15, wet: 0.3, oct: 1, play: { a: warA, B: warB } },
      { on: 'shamisen', vol: 0.72, pan: 0.22, wet: 0.16, play: { A: warA, B: warB } },
      { on: 'shamisen', vol: 0.36, pan: -0.28, wet: 0.14, oct: -1, play: { XC: chords(warS, 'i VI VII v'), Aa: chords(warS, warRow), B: chords(warS, warRowB) } },
      { on: 'bass', vol: 0.52, wet: 0.08, oct: -1, play: { XC: chords(warL, 'i VI VII v'), Aa: chords(warL, warRow), B: chords(warL, warRowB) } },
      { on: 'koto', vol: 0.62, pan: 0.35, wet: 0.3, play: { C: "1'-5- 3-1-|3'-1'- 6-3-|4'-2'- 7-4-|2'-7- 5-2-" } },
      { on: 'drums', vol: 0.46, wet: 0.18, step: 4, play: { XAaBC: charge } },
    ],
  },
  lord: {
    name: '大将戦', bpm: 150, key: 64, scale: 'phryg', form: 'XABCAB', bars: { X: 4, C: 8 }, level: 0.64, parts: [
      { on: 'fue', vol: 0.64, pan: 0.15, wet: 0.3, oct: 1, play: { B: lordB, C: lordA } },
      { on: 'shamisen', vol: 0.8, pan: 0.22, wet: 0.16, play: { A: lordA, B: lordB } },
      { on: 'biwa', vol: 0.5, pan: -0.25, wet: 0.14, oct: -1, play: { X: chords(lordS, 'i II i VII'), AC: chords(lordS, lordRow), B: chords(lordS, lordRowB) } },
      { on: 'bass', vol: 0.54, wet: 0.08, oct: -1, play: { X: chords(lordL, 'i II i VII'), AC: chords(lordL, lordRow), B: chords(lordL, lordRowB) } },
      { on: 'pad', vol: 0.2, wet: 0.4, step: 1, play: { B: chords(lordC, lordRowB), C: chords(lordC, lordRow) } },
      { on: 'drums', vol: 0.5, wet: 0.2, step: 4, play: { X: 'D...D...D...DdDd|D...D...D..tTtTt', ABC: 'D..dt.d.D..dt.Tt|D..dt.d.D.dtTtTt|D..dt.d.D..dt.Tt|D.dDt.dDt.dtc...' } },
    ],
  },
  heaven: {
    name: '天魔降臨', bpm: 132, key: 62, scale: 'hijaz', form: 'XABCAB', bars: { X: 4 }, level: 0.75, parts: [
      { on: 'fue', vol: 0.6, pan: 0.12, wet: 0.45, oct: 1, play: { A: skyA, C: skyB } },
      { on: 'shaku', vol: 0.64, pan: -0.1, wet: 0.4, play: { B: skyB } },
      { on: 'koto', vol: 0.36, pan: -0.32, wet: 0.3, play: { X: chords(skyK, 'I II I vii'), A: chords(skyK, skyRow), BC: chords(skyK, skyRowB) } },
      { on: 'pad', vol: 0.3, wet: 0.55, play: { X: chords(skyC, 'I II I vii'), A: chords(skyC, skyRow), BC: chords(skyC, skyRowB) } },
      { on: 'bass', vol: 0.54, wet: 0.1, oct: -1, play: { X: chords(skyL, 'I II I vii'), A: chords(skyL, skyRow), BC: chords(skyL, skyRowB) } },
      { on: 'drums', vol: 0.46, wet: 0.3, step: 4, play: { X: 'g...........d.d.|D.......D...DdDd', ABC: 'D..tt.d.D.t.d.t.|D..tt.d.D.dtTtTt|D..tt.d.D.t.d.t.|D.dDt.dDt.dtc...' } },
    ],
  },
  // ---------- below ground: slow, with much silence ----------
  deep_soukai: {
    name: '沈み宮', bpm: 58, key: 64, scale: 'pelog', form: 'XABAX', bars: { X: 4 }, level: 1.13, parts: [
      { on: 'rin', vol: 0.42, pan: 0.2, wet: 0.65, oct: 1, play: { A: '4--- 5---|4--- 3-2-|1--- --2-|3--- ---.|5--- 4---|3-4- 3-2-|1-2- 3-2-|1--- ---.' } },
      { on: 'shaku', vol: 0.4, pan: -0.1, wet: 0.65, play: { B: "1'--- ----|5--- 4---|3--- 5-4-|3--- ---.|3--- 5---|4--- 3-2-|1--- ----|---- ...." } },
      { on: 'koto', vol: 0.36, pan: -0.3, wet: 0.55, play: { X: "1.3. 4.1'.|1.3. 4.3.|1.3. 5.3.|1.3. 5...", A: "1.3. 1'.3.|1.3. 4.1'.|1.3. 5.3.|1.3. 5.3.|1.3. 1'.3.|1.3. 4.1'.|1.3. 5.3.|1.3. 1'...", B: "1.3. 4.1'.|1.3. 1'.3.|1.3. 5.3.|1.3. 5.3.|1.3. 1'.3.|1.3. 4.1'.|1.3. 5.3.|1.4. 1'..." } },
      { on: 'pad', vol: 0.26, wet: 0.7, step: 1, oct: -1, play: { XAB: "1+3+1'---|----|5,+1+3---|----" } },
      { on: 'drums', vol: 0.34, pan: 0.3, wet: 0.7, play: { XAB: 'o.....o.|...o....|.o......|....oo..' } },
    ],
  },
  deep_shiomi: {
    name: '潮待ちの岩戸', bpm: 64, key: 71, scale: 'in', form: 'XAXB', bars: { X: 4 }, level: 1.04, parts: [
      { on: 'shaku', vol: 0.5, pan: 0.15, wet: 0.65, play: { A: "1'--- ----|5-4- 5---|4--- ----|---- ..3-|4--- 3-2-|3--- 2---|1--- ----|---- ....", B: "4--- --5-|1'--- ----|5-4- 3---|4--- ....|2--- 3-2-|1--- ----|2-1- 5,---|1--- ---." } },
      { on: 'koto', vol: 0.4, pan: -0.3, wet: 0.5, oct: -1, play: { X: "1... 4...|1'~... ....|2... 5...|4... 1...", A: "1... 4.1'.|.... ....|3... 1'.3'.|.... ....|1... 4...|.... 5.2'.|1... 4...|1'... ....", B: "1... 4.1'.|.... ....|3... 1'.3'.|.... ....|2... 5.2'.|1... ....|2... 5...|1... 4.1'." } },
      { on: 'bass', vol: 0.42, wet: 0.35, oct: -2, step: 1, play: { X: '1---|----|2---|1---', A: '1---|----|----|----|1---|2---|1---|----', B: '1---|----|3---|1---|2---|1---|2---|1---' } },
      { on: 'drums', vol: 0.4, wet: 0.65, play: { X: 'v.......|......dd|D.......|s.......', AB: 's.......|........|v.....d.|........|s.......|....d.d.|D.......|........' } },
    ],
  },
  deep_kurogane: {
    name: '封じ炉', bpm: 82, key: 60, scale: 'yo', form: 'XABAX', bars: { X: 4 }, level: 0.86, parts: [
      { on: 'biwa', vol: 0.56, pan: 0.18, wet: 0.35, play: { A: '1--- 2-1-|5,--- ---.|1--- 2-3-|2--- ---.|4--- 3-2-|3--- 1---|5,-1- 2-5,-|1--- ---.' } },
      { on: 'shaku', vol: 0.42, pan: -0.12, wet: 0.5, play: { B: "4--- 5---|1'--- 5-4-|5--- 4-3-|4--- ---.|3--- 4-3-|2--- 1---|5,--- 2---|1--- ---." } },
      { on: 'shamisen', vol: 0.3, pan: -0.3, wet: 0.25, oct: -1, play: { XAB: '1.13 .14.|1.13 .52.' } },
      { on: 'bass', vol: 0.5, wet: 0.15, oct: -2, play: { XAB: "1--1 --1-|1--1 --5,-" } },
      { on: 'pad', vol: 0.2, wet: 0.6, step: 1, oct: -1, play: { AB: "1+4+1'---|----" } },
      { on: 'drums', vol: 0.36, pan: 0.2, wet: 0.45, step: 4, play: { XAB: 'D...a.....a.....|d...a..a..a...k.' } },
    ],
  },
  deep_mukuro: {
    name: '黄泉下り', bpm: 54, key: 57, scale: 'in', form: 'XAXB', bars: { X: 4 }, level: 1.08, parts: [
      { on: 'shaku', vol: 0.5, pan: 0.12, wet: 0.7, play: { A: '4--- --5-|4--- 3---|2--- ----|---- ....|3--- 2---|1--- 2-1-|5,--- ----|---- ....', B: "1'--- ----|4--- 5-4-|5-4- 2---|---- ....|3-2- 1---|5,--- ----|1--- ----|---- ...." } },
      { on: 'koto', vol: 0.34, pan: -0.32, wet: 0.55, play: { A: "1... ....|.... 4.5.|2... ....|.... 2'.5.|3... ....|.... 2.1.|5... ....|.... ....", B: "1... ....|.... 4.1'.|2... ....|.... 2'.5.|3... ....|.... 5.3.|1... ....|.... ...." } },
      { on: 'bass', vol: 0.42, wet: 0.3, oct: -1, step: 1, play: { X: '1---|----|2---|----', A: '1---|----|2---|----|3---|----|2---|----', B: '1---|----|2---|----|3---|----|1---|----' } },
      { on: 'pad', vol: 0.24, wet: 0.7, step: 1, oct: -1, play: { X: "1+4+1'---|----|1+2+5---|----", A: "1+4+1'---|----|2+3+5---|----|3+5+3'---|----|2+3+5---|----", B: "1+4+1'---|----|2+3+5---|----|3+5+1'---|----|1+4+1'---|----" } },
      { on: 'drums', vol: 0.32, wet: 0.5, play: { X: 'g.w.w.w.|w.w.w.w.|b.w.w.w.|w.w.w.w.', AB: 'w.w.w.w.|w.w.w.w.|b.w.w.w.|w.w.w.w.' } },
    ],
  },
  // ---------- meetings and endings ----------
  shop: {
    name: '旅商人', bpm: 112, key: 65, scale: 'ryo', form: 'XABaB', bars: { X: 2 }, level: 0.97, parts: [
      { on: 'shamisen', vol: 0.7, pan: 0.15, wet: 0.18, play: { A: "1-3- 5-3-|4-3- 2---|1-2- 3-1-|2--- ---.|1-3- 5-3-|4-5- 1'---|5-4- 3-2-|1--- ---.", B: "5-5- 4-5-|1'--- 5---|4-4- 3-4-|5--- ---.|5-5- 4-3-|2-3- 4---|3-2- 1-2-|1--- ---." } },
      { on: 'fue', vol: 0.48, pan: -0.1, wet: 0.35, oct: 1, play: { a: "1-3- 5-3-|4-3- 2---|1-2- 3-1-|2--- ---.|1-3- 5-3-|4-5- 1'---|5-4- 3-2-|1--- ---." } },
      { on: 'koto', vol: 0.34, pan: -0.3, wet: 0.25, play: { X: '1.3+4. 1.3+4.', Aa: "1.3+4. 1.3+4.|4,.2+4. 4,.2+4.|1.3+4. 5,.1+3.|4,.2+4. 4,.2+4.|1.3+4. 1.3+4.|4,.2+4. 1.3+4.|5,.1+3. 4,.2+4.|1.3+4. 1...", B: '5,.1+3. 5,.1+3.|1.3+4. 5,.1+3.|4,.2+4. 1.3+4.|5,.1+3. 5,.1+3.|5,.1+3. 1.3+4.|4,.2+4. 4,.2+4.|5,.1+3. 4,.2+4.|1.3+4. 1...' } },
      { on: 'bass', vol: 0.44, wet: 0.1, oct: -2, play: { X: '1-.. 4-..', Aa: "1-.. 4-..|4-.. 2'-..|1-.. 5-..|4-.. 2'-..|1-.. 4-..|4-.. 1'-..|5-.. 4-..|1-.. 1-..", B: "5-.. 3-..|1-.. 5-..|4-.. 1'-..|5-.. 3-..|5-.. 1'-..|4-.. 2'-..|5-.. 4-..|1-.. 1-.." } },
      { on: 'drums', vol: 0.3, pan: 0.1, wet: 0.2, step: 4, play: { XABa: 'w...t.w.w...t...|w...t.w.w.w.t.k.' } },
    ],
  },
  victory: {
    name: '天下統一', bpm: 90, key: 62, scale: 'ryo', form: 'XABaB', bars: { X: 2 }, level: 0.84, parts: [
      { on: 'fue', vol: 0.54, pan: 0.12, wet: 0.45, oct: 1, play: { A: "1--2 3-4-|5--- 4---|3-4- 5-1'-|4--- ---.|1'--- 5-4-|3--- 5-4-|3-2- 1-2-|1--- ---.", B: "5--- 1'-5-|4--- 3---|5-4- 3-4-|2--- ---.|3--- 4-5-|1'--- 5-4-|3-2- 1-2-|1--- ---." } },
      { on: 'koto', vol: 0.68, pan: 0.28, wet: 0.4, play: { a: "1--2 3-4-|5--- 4---|3-4- 5-1'-|4~--- ---.|1'--- 5-4-|3--- 5-4-|3-2- 1-2-|1--- ---.", B: "5--- 1'-5-|4--- 3---|5-4- 3-4-|2--- ---.|3--- 4-5-|1'--- 5-4-|3-2- 1-2-|1--- ---." } },
      { on: 'koto', vol: 0.36, pan: -0.3, wet: 0.35, oct: -1, play: { X: "1341' 3'4'1''4'", Aa: chords({ D: "1341' 3'1'43", B: "5,135 1'531", A: "4,242' 4'2'42" }, 'D B D A D D A D'), B: chords({ D: "1341' 3'1'43", B: "5,135 1'531", A: "4,242' 4'2'42" }, 'B D B A B D A D') } },
      { on: 'pad', vol: 0.24, wet: 0.5, step: 1, play: { AaB: "1+3+4---" } },
      { on: 'bass', vol: 0.48, wet: 0.15, oct: -2, play: { X: '1--- 4---', Aa: '1--- 4---|5--- 3---|1--- 4---|4--- 2---|1--- 4---|1--- 5---|4--- 4---|1--- 1---', B: '5--- 3---|1--- 4---|5--- 3---|4--- 2---|5--- 3---|1--- 4---|4--- 4---|1--- 1---' } },
      { on: 'drums', vol: 0.4, wet: 0.35, play: { X: 'D...D...|D.dDdDDD', AaB: 'D...d.d.|D...d.dd|D...d.d.|D.d.D...' } },
    ],
  },
  defeat: {
    name: '落日', bpm: 54, key: 60, scale: 'in', form: 'XA', bars: { X: 2 }, level: 1.00, parts: [
      { on: 'shaku', vol: 0.56, pan: 0.08, wet: 0.6, play: { A: '4--- --5-|4--- 3---|2--- ----|1--- ---.|3--- 2---|1--- 5,---|4,--- 5,-4,-|1--- ---.' } },
      { on: 'koto', vol: 0.36, pan: -0.25, wet: 0.5, oct: -1, play: { X: "1.4. 1'...|.... ....", A: "1.4. 1'...|1.4. 3...|2.5. 2'...|1.4. 1'...|3.1'. 3'...|1.4. 5...|2.5. 2'...|1.4. 1'..." } },
      { on: 'bass', vol: 0.4, wet: 0.25, oct: -2, step: 1, play: { X: '1---', A: '1---|1---|2---|1---|3---|1---|2---|1---' } },
      { on: 'drums', vol: 0.3, wet: 0.5, play: { X: 'g.......|........', A: 'b.......|........' } },
    ],
  },
});
export type PieceId = keyof typeof PIECES;

/** What is heard where. Windows that open over a screen do not change the music. */
export function pieceFor(s: GameState | null): PieceId {
  if (!s) return 'title';
  if (s.phase === 'victory') return 'victory';
  if (s.phase === 'gameover') return 'defeat';
  const b = s.phase === 'battle' ? s.battle : null;
  if (b?.kind === 'boss') return 'heaven';
  if (b) return s.dungeon?.stage === 'boss' || ((b.kind === 'offense' || b.kind === 'defense') && Object.values(FACTIONS).some((f) => f.capital === b.territory)) ? 'lord' : 'battle';
  if (s.dungeon) return `deep_${s.dungeon.site}` as PieceId;
  if (s.phase === 'shop') return 'shop';
  return `map_${s.player satisfies MajorId}`;
}
/** What will probably be heard next, to have it ready in time. */
export const pieceAfter = (id: PieceId): PieceId | null => (id.startsWith('map_') || id.startsWith('deep_') ? 'battle' : null);
