import { useEffect } from 'preact/hooks';
import { Btn, Icon, Modal } from '../kit';
import { cancel, download, measure, remove, useOffline, type Trouble } from '../offline';
import { hosted } from '../settings';

const PUBLIC = 'https://nagaihimitsu.github.io/sengoku/';
const mb = (n: number) => `${(n / 1e6).toFixed(1)}MB`;
const WHY: Record<Trouble, string> = {
  network: 'ダウンロードできなかった。通信を確かめて、もう一度試してほしい。途中までの分は残っている。',
  space: '端末の空きが足りず、ダウンロードできなかった。',
  other: 'このブラウザには保存できなかった。プライベートモードなら、通常の画面で開き直してほしい。',
};
/** iPhones keep a page on the home screen apart from the same page in Safari: what one has stored, the other does not see. */
const inSafari = (navigator as { standalone?: boolean }).standalone === false;
const installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

/** Downloading the game to play without a connection; part of the preferences, and a window of its own on the title. */
export function OfflinePanel() {
  const o = useOffline(), pct = o.total ? Math.floor((o.done / o.total) * 100) : 0;
  useEffect(() => { void measure(); }, [o.phase]);
  if (o.phase === 'unsupported') return <p class="note">{hosted() ? <>ここではダウンロードできない。<a href={PUBLIC} target="_blank" rel="noopener">公開ページ</a>を開くと使える。</> : 'このブラウザでは使えない。'}</p>;
  if (o.phase === 'loading') return <>
    <span class="bar exp" role="progressbar" aria-label="ダウンロード" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><i style={{ width: `${pct}%` }} /><b>{o.total ? `${mb(o.done)} / ${mb(o.total)}` : '準備中'}</b></span>
    <p class="note">ダウンロードしている。終わるまで、このページを閉じないでほしい。遊びながらでも進む。</p>
    <div class="menu"><Btn onClick={cancel}>中断する</Btn></div>
  </>;
  if (o.phase === 'ready') return <>
    <p class="good" role="status"><Icon n="check" /> ダウンロード済み（{mb(o.total)}）</p>
    <p class="note">通信がなくても、いつもと同じようにこのページを開けば遊べる。{!installed && 'ホーム画面に追加しておくと、アプリのように開ける。'}更新があれば、通信のあるときに開くと自動で取り込む。</p>
    <div class="menu"><Btn icon="cut" onClick={() => void remove()}>ダウンロードを消す<small>旅路の記録は残る</small></Btn></div>
  </>;
  return <>
    <p class="note">ゲームのデータ{o.total > 0 && `（${mb(o.total)}）`}をこの端末に入れておくと、通信のない場所でも遊べる。</p>
    {inSafari && <p class="note">iPhoneやiPadでは、先に共有ボタンから「ホーム画面に追加」し、そこから開いてダウンロードしよう。Safariに置いたデータは、しばらく開かないと消されることがある。旅路の記録はホーム画面側に引き継がれないので、「書き出し・読み込み」で移してほしい。</p>}
    {o.trouble && <p class="note bad" role="alert">{WHY[o.trouble]}</p>}
    <div class="menu"><Btn icon="load" disabled={o.phase === 'unknown'} onClick={() => void download()}>ダウンロードする</Btn></div>
  </>;
}
export function OfflineWindow({ onClose }: { onClose: () => void }) {
  return <Modal title="オフラインで遊ぶ" onClose={onClose} foot={<Btn onClick={onClose}>閉じる</Btn>}><OfflinePanel /></Modal>;
}
