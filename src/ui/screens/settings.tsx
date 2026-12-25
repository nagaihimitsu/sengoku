import { useState } from 'preact/hooks';
import type { GameState } from '../../engine/types';
import { Btn, Head, Icon, Modal } from '../kit';
import type { IconName } from '../icons';
import { calm, canVibrate, change, settings } from '../settings';
import { sfx } from '../sfx';
import { load, peek, save, toTitle } from '../store';

function Switch({ icon, label, note, on, set, disabled }: { icon: IconName; label: string; note?: string; on: boolean; set: (v: boolean) => void; disabled?: boolean }) {
  return <button type="button" class="switch" role="switch" aria-checked={on} disabled={disabled} onClick={() => { set(!on); sfx('click'); }}><Icon n={icon} /><span><b>{label}</b>{note && <small>{note}</small>}</span><i aria-hidden="true" /></button>;
}
/** Preferences, and inside a campaign the saves and the way out. */
export function Settings({ g, page, onClose, onHelp, onCodex, say }: { g?: GameState; page?: boolean; onClose: () => void; onHelp?: () => void; onCodex?: () => void; say?: (t: string) => void }) {
  const [, redraw] = useState(0), set = (s: Parameters<typeof change>[0]) => { change(s); redraw((n) => n + 1); }, m = g ? peek('manual') : null, system = calm() && !settings.calm;
  return (
    <Modal title={g ? '設定と記録' : '設定'} page={page} onClose={onClose}>
      {g && <><Head icon="quill">記録</Head>
        <div class="menu">
          <Btn icon="quill" snd="stamp" onClick={() => say!(save('manual') ? '記録した' : '記録できなかった（ブラウザの保存領域が使えない）')}>記録する</Btn>
          <Btn icon="load" disabled={!m} onClick={() => { if (load('manual')) say!('記録を読み込んだ'); }}>記録を読む{m && <small>第{m.turn}ターン</small>}</Btn>
        </div><p class="note">進み具合はこのブラウザに自動で保存される（第{g.turn}ターン）。</p></>}
      <Head icon="gear">音と動き</Head>
      <div class="switches">
        <Switch icon={settings.sound ? 'sound' : 'mute'} label="効果音" on={settings.sound} set={(sound) => set({ sound })} />
        <label class={`slider ${settings.sound ? '' : 'off'}`}><span>音量</span><input type="range" min="0" max="100" step="5" value={settings.volume} disabled={!settings.sound} aria-label="音量" onInput={(e) => set({ volume: Number(e.currentTarget.value) })} onChange={() => sfx('hit')} /><b>{settings.volume}</b></label>
        <Switch icon="buzz" label="振動" note={canVibrate ? '打撃や昇格を手に伝える' : 'この端末のブラウザでは使えない'} on={canVibrate && settings.haptics} disabled={!canVibrate} set={(haptics) => set({ haptics })} />
        <Switch icon="motion" label="動きを控えめに" note={system ? '端末の設定に従い、控えめにしている' : '画面の揺れや飛ぶ札を省き、待ち時間も短くする'} on={calm()} disabled={system} set={(v) => set({ calm: v })} />
      </div>
      {g && <><Head icon="book">手引き</Head><div class="menu"><Btn icon="help" onClick={onHelp!}>遊び方</Btn><Btn icon="book" onClick={onCodex!}>図鑑</Btn><Btn kind="danger" icon="exit" onClick={toTitle}>題字に戻る</Btn></div></>}
      <p class="credits">図記号：game-icons.net（Lorc、Delapouite ほか、CC BY 3.0）　書体：しっぽり明朝、Yuji Boku（SIL OFL 1.1）</p>
    </Modal>
  );
}
