import { Fragment } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { FACTIONS } from '../../data/factions';
import { pack, unpack } from '../../engine/archive';
import * as G from '../../engine/strategy';
import type { GameState } from '../../engine/types';
import { Btn, Crest, fmt, Head, Icon, Modal } from '../kit';
import { sfx } from '../sfx';
import { adopt, heard, lost, running } from '../store';

/** Where the game runs inside a page of claude.ai, files are handed over by that page; anywhere else the browser saves them itself. */
interface Saver { save(file: { filename: string; data: string }): Promise<unknown> }
type Host = { claude?: { use?: (name: string) => Promise<Saver | null> } };
const hosted = () => typeof (window as unknown as Host).claude?.use === 'function';
const fileName = (g: GameState) => `tenka-fusatsu-${g.player}-turn${g.turn}.txt`;
function saveHere(filename: string, data: string) {
  const url = URL.createObjectURL(new Blob([data], { type: 'text/plain' })), a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 20_000);
}
function Card({ g }: { g: GameState }) {
  return <p class="savecard" style={{ '--c': FACTIONS[g.player].color, '--d': FACTIONS[g.player].dark }}><Crest f={g.player} size={34} /><span><b>{FACTIONS[g.player].name}・第{g.turn}ターン</b><small>領地{G.territoriesOf(g, g.player).length}　武将{G.roster(g, g.player).length}人　札{g.deck.length}枚　金{fmt(g.money)}</small></span></p>;
}
/** Hands over a text: as a file, or to be copied. */
function Out({ text, name, saver, label }: { text: string; name: string; saver: Saver | 'browser' | null; label: string }) {
  const [note, setNote] = useState<{ text: string; good: boolean } | null>(null), out = useRef<HTMLTextAreaElement>(null);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setNote({ text: '写した。メモなどに貼り付けて残しておける。', good: true }); }
    catch { out.current?.focus(); out.current?.select(); setNote({ text: '自動では写せなかった。選ばれている文字を、長押しなどで写してほしい。', good: false }); }
  };
  const file = async () => {
    try { if (saver === 'browser') saveHere(name, text); else await saver!.save({ filename: name, data: text }); setNote({ text: `「${name}」に書き出した。`, good: true }); }
    catch (e) { setNote({ text: (e as { code?: string })?.code === 'declined' ? '書き出しをやめた。' : 'ここではファイルに書き出せない。文字で写してほしい。', good: false }); }
  };
  return <>
    <div class="menu">{saver && <Btn icon="deck" disabled={!text} onClick={() => void file()}>ファイルに残す</Btn>}<Btn icon="log" disabled={!text} onClick={() => void copy()}>文字で写す</Btn></div>
    {note && <p class={note.good ? 'note good' : 'note bad'} role="status">{note.text}</p>}
    <textarea class="savetext" ref={out} readOnly rows={2} aria-label={label} value={text} onFocus={(e) => e.currentTarget.select()} />
  </>;
}
/** Asks before another campaign takes the place of the one being played. */
export function Replace({ g, by, onBack, onGo, onArchive }: { g: GameState; by: string; onBack: () => void; onGo: () => void; onArchive: () => void }) {
  return (
    <Modal title="今の旅路を手放す？" ask onClose={onBack} foot={<><Btn onClick={onBack}>やめる</Btn><Btn kind="danger" snd="stamp" onClick={onGo}>{by}</Btn></>}>
      <Card g={g} />
      <p class="bad alarm"><Icon n="skull" /><span>この旅路は消え、続きから遊べなくなる。</span></p>
      <div class="menu"><Btn icon="log" snd="open" onClick={onArchive}>先に書き出す</Btn></div>
    </Modal>
  );
}
/** Told once, when the browser would not keep the campaign. */
export function Unsaved({ g }: { g: GameState }) {
  const [out, setOut] = useState(false);
  if (out) return <Archive g={g} onClose={heard} />;
  return (
    <Modal title="旅路を保存できない" ask onClose={heard} foot={<><Btn onClick={heard}>このまま続ける</Btn><Btn kind="primary" icon="log" snd="open" onClick={() => setOut(true)}>書き出す</Btn></>}>
      <p class="bad alarm"><Icon n="skull" /><span>ページを閉じると、この旅路は消える。</span></p>
      <p>ブラウザの保存領域が使えないか、いっぱいになっている。このまま遊べるが、進み具合は残らない。</p>
      <p class="note">「設定」の「書き出し・読み込み」から、いつでもファイルや文字に残せる。</p>
    </Modal>
  );
}
/**
 * Taking a campaign out of this browser and bringing one in: as a file, or as text to be copied, which works everywhere. `g` is the campaign
 * being played; on the title screen it is the one that would be continued.
 */
export function Archive({ g, onClose, say }: { g: GameState | null; onClose: () => void; say?: (t: string) => void }) {
  const [text, setText] = useState(''), [saver, setSaver] = useState<Saver | 'browser' | null>(hosted() ? null : 'browser'), [old] = useState(lost);
  const [typed, setTyped] = useState(''), [found, setFound] = useState<GameState | null>(null), [wrong, setWrong] = useState(false);
  // Ready before anything is pressed: browsers let a page copy or save only while they are handling the press.
  useEffect(() => { let live = true; if (g) void pack(g).then((t) => { if (live) setText(t); }); return () => { live = false; }; }, []);
  useEffect(() => { let live = true; if (hosted()) void (window as unknown as Host).claude!.use!('downloads').then((x) => { if (live) setSaver(x); }, () => {}); return () => { live = false; }; }, []);
  const read = async (t: string) => { const s = t.trim() ? await unpack(t) : null; setFound(s); setWrong(!!t.trim() && !s); if (s) sfx('open'); };
  const pickFile = async (f?: File) => { if (f) { const t = f.size < 8_000_000 ? await f.text() : '?'; setTyped(''); await read(t); } };
  const now = running()?.g;
  return (
    <Modal title="記録の受け渡し" onClose={onClose} foot={found ? <><Btn onClick={() => { setFound(null); setTyped(''); }}>やめる</Btn><Btn kind="primary" icon="load" snd="stamp" onClick={() => { adopt(found); onClose(); say?.('記録を読み込んだ'); }}>この記録で続ける</Btn></> : <Btn onClick={onClose}>閉じる</Btn>}>
      {found ? <>
        <Head icon="load">読み込む記録</Head><Card g={found} />
        {now && <p class="bad alarm"><Icon n="skull" /><span>今の進み具合（{FACTIONS[now.player].name}・第{now.turn}ターン）は、この記録に置き換わる。残したければ、先に書き出しておこう。</span></p>}
      </> : <>
        {g && <><Head icon="quill">書き出す</Head><Card g={g} />
          <p class="note">この記録は、このブラウザの中にだけある。書き出しておけば、消えても、別の端末でも続けられる。</p>
          <Out text={text} name={fileName(g)} saver={saver} label="書き出した記録の文字" /></>}
        {old.length > 0 && <Head icon="skull" note={old.length > 1 ? `${old.length}つ` : undefined}>読み取れなかった記録</Head>}
        {old.length > 0 && <p class="note">この版では読めないが、消さずに取ってある。新しい版の記録なら、遊びが更新された後に読めることがある。</p>}
        {old.map((x, i) => <Fragment key={i}>
          <Out text={x} name={`tenka-fusatsu-unread${i ? i + 1 : ''}.txt`} saver={saver} label="読み取れなかった記録の文字" />
          <div class="menu"><Btn icon="load" onClick={() => void read(x)}>もう一度読んでみる</Btn></div></Fragment>)}
        <Head icon="load">読み込む</Head>
        <label class="btn filebtn"><Icon n="deck" />ファイルを選ぶ<input type="file" accept=".txt,.json,text/plain,application/json" onChange={(e) => { const x = e.currentTarget; void pickFile(x.files?.[0]); x.value = ''; }} /></label>
        <textarea class="savetext" rows={3} aria-label="写しておいた文字" placeholder="または、写しておいた文字をここに貼り付ける" value={typed} onInput={(e) => { const t = e.currentTarget.value; setTyped(t); void read(t); }} />
        {wrong && <p class="note bad" role="alert">読み取れなかった。文字が途中で切れていないか確かめてほしい。</p>}
      </>}
    </Modal>
  );
}
