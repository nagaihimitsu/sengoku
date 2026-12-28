import { useState } from 'preact/hooks';
import type { GameState } from '../../engine/types';
import { Btn, Head, Icon, Modal } from '../kit';
import { pieceName, retune } from '../bgm';
import type { IconName } from '../icons';
import { guide, GUIDED_TURNS, setGuide } from '../guide-state';
import { calm, canVibrate, change, settings } from '../settings';
import { sfx } from '../sfx';
import { keeping, load, peek, save, toTitle, written } from '../store';
import { Replace } from './archive';
import { OfflinePanel } from './offline';

function Switch({ icon, label, note, on, set, disabled }: { icon: IconName; label: string; note?: string; on: boolean; set: (v: boolean) => void; disabled?: boolean }) {
  return <button type="button" class="switch" role="switch" aria-checked={on} disabled={disabled} onClick={() => { set(!on); sfx('click'); }}><Icon n={icon} /><span><b>{label}</b>{note && <small>{note}</small>}</span><i aria-hidden="true" /></button>;
}
function Slider({ label, value, on, set, end }: { label: string; value: number; on: boolean; set: (v: number) => void; end?: () => void }) {
  return <label class={`slider ${on ? '' : 'off'}`}><span>音量</span><input type="range" min="0" max="100" step="5" value={value} disabled={!on} aria-label={label} onInput={(e) => set(Number(e.currentTarget.value))} onChange={end} /><b>{value}</b></label>;
}
/** iPhones keep web pages quiet while the ring switch is off, which looks like a fault to anyone who does not know it. */
const HUSH = /iPhone|iPad|Macintosh.*Mobile/.test(navigator.userAgent) ? '。消音モードの間は鳴らない' : '';
/** The switches for music and effects; on the map and the title as part of the preferences, in battle and below ground on their own. */
export function SoundSwitches() {
  const [, redraw] = useState(0), set = (s: Parameters<typeof change>[0]) => { change(s); retune(); redraw((n) => n + 1); };
  return <>
    <Switch icon="music" label="BGM" note={`この場の曲「${pieceName()}」${HUSH}`} on={settings.music} set={(music) => set({ music })} />
    <Slider label="BGMの音量" value={settings.musicVolume} on={settings.music} set={(musicVolume) => set({ musicVolume })} />
    <Switch icon={settings.sound ? 'sound' : 'mute'} label="効果音" on={settings.sound} set={(sound) => set({ sound })} />
    <Slider label="効果音の音量" value={settings.volume} on={settings.sound} set={(volume) => set({ volume })} end={() => sfx('hit')} />
  </>;
}
/** Preferences, and inside a campaign the saves and the way out. */
export function Settings({ g, page, onClose, onArchive, onHelp, onCodex, say }: { g?: GameState; page?: boolean; onClose: () => void; onArchive: () => void; onHelp?: () => void; onCodex?: () => void; say?: (t: string) => void }) {
  const [, redraw] = useState(0), set = (s: Parameters<typeof change>[0]) => { change(s); redraw((n) => n + 1); }, m = g ? peek('manual') : null, system = calm() && !settings.calm;
  const [ask, setAsk] = useState(false), back = () => { if (load('manual')) say!('記録を読み込んだ'); };
  if (ask) return <Replace g={g!} by={`第${m!.turn}ターンの記録を読む`} onBack={() => setAsk(false)} onGo={back} onArchive={() => { setAsk(false); onArchive(); }} />;
  return (
    <Modal title={g ? '設定と記録' : '設定'} page={page} onClose={onClose}>
      <Head icon="quill">記録</Head>
      {g && <><div class="menu">
          <Btn icon="quill" snd="stamp" onClick={() => say!(save('manual') ? '記録した' : '記録できなかった（ブラウザの保存領域が使えない）')}>記録する</Btn>
          <Btn icon="load" disabled={!m} onClick={() => (written(g) ? back() : setAsk(true))}>記録を読む{m && <small>第{m.turn}ターン</small>}</Btn>
        </div>{keeping.failing ? <p class="bad alarm" role="alert"><Icon n="skull" /><span>このブラウザに保存できていない。閉じると消えるので、書き出しておこう。</span></p> : <p class="note">進み具合はこのブラウザに自動で保存される（第{g.turn}ターン）。</p>}</>}
      <div class="menu"><Btn icon="log" snd="open" onClick={onArchive}>書き出し・読み込み</Btn></div>
      <Head icon="load">オフラインで遊ぶ</Head>
      <OfflinePanel />
      <Head icon="gear">音と動き</Head>
      <div class="switches">
        <SoundSwitches />
        <Switch icon="buzz" label="振動" note={canVibrate ? '打撃や昇格を手に伝える' : 'この端末のブラウザでは使えない'} on={canVibrate && settings.haptics} disabled={!canVibrate} set={(haptics) => set({ haptics })} />
        <Switch icon="motion" label="動きを控えめに" note={system ? '端末の設定に従い、控えめにしている' : '画面の揺れや飛ぶ札を省き、待ち時間も短くする'} on={calm()} disabled={system} set={(v) => set({ calm: v })} />
      </div>
      <Head icon="book">手引き</Head>
      <div class="switches"><Switch icon="bubble" label="最初の手引き" note={g && g.turn > GUIDED_TURNS ? `次に始める旅路の、最初の${GUIDED_TURNS}ターンを案内する` : `最初の${GUIDED_TURNS}ターンを、吹き出しで案内する`} on={guide.on} set={(on) => { setGuide(on); redraw((n) => n + 1); }} /></div>
      {g && <div class="menu"><Btn icon="help" onClick={onHelp!}>遊び方</Btn><Btn icon="book" onClick={onCodex!}>図鑑</Btn><Btn icon="exit" onClick={toTitle}>題字に戻る</Btn></div>}
      <p class="credits">図記号：game-icons.net（Lorc、Delapouite ほか、CC BY 3.0）　書体：しっぽり明朝、Yuji Boku（SIL OFL 1.1）</p>
    </Modal>
  );
}
