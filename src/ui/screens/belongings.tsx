import { useState } from 'preact/hooks';
import * as G from '../../engine/strategy';
import type { GameState } from '../../engine/types';
import { DeckView, Glossary } from '../cards';
import { ItemList } from '../items';
import { Btn, Modal, NARROW, Tabs, useMedia } from '../kit';
import { useMuster } from '../muster';
import { RelicList } from '../relics';
import { sfx } from '../sfx';
import { WarriorDetail, WarriorRow } from '../warriors';

type Tab = 'deck' | 'relics' | 'items' | 'people';
/** What the player owns, laid over whatever is open. The screen underneath stays as it was: nothing chosen there is lost. */
function Belongings({ g, tab: first, onClose }: { g: GameState; tab: Tab; onClose: () => void }) {
  const [tab, setTab] = useState(first), [who, setWho] = useState<string | null>(null), narrow = useMedia(NARROW), { shown, bar } = useMuster(g, G.roster(g, g.player));
  const w = shown.find((x) => x.id === who) ?? (narrow ? undefined : shown[0]), alone = narrow && !!w;
  return (
    <Modal title="持ち物" wide kind="bag" onClose={onClose} sub={alone && tab === 'people' ? <button type="button" class="btn sm" onClick={() => { sfx('close'); setWho(null); }}>一覧へ</button> : undefined} foot={<Btn kind="primary" onClick={onClose}>元の画面へ</Btn>}>
      <Tabs items={[['deck', `札 ${g.deck.length}`], ['relics', `家宝 ${g.relics.length}`], ['items', `道具 ${g.items.length}`], ['people', `武将 ${G.roster(g, g.player).length}`]]} value={tab} onPick={(t) => { setTab(t); setWho(null); }} />
      {tab === 'deck' && <><DeckView ids={g.deck} /><Glossary ids={g.deck} /></>}
      {tab === 'relics' && <RelicList g={g} />}
      {tab === 'items' && <ItemList g={g} />}
      {tab === 'people' && <>{!alone && bar}<div class="split roster">{!alone && <div class="wlist one">{shown.map((x) => <WarriorRow key={x.id} w={x} on={x.id === w?.id} onClick={() => setWho(x.id)} />)}</div>}{w && <div class="onestage" key={w.id}><WarriorDetail w={w} /></div>}</div></>}
    </Modal>
  );
}
/** Buttons for the screens where something is chosen for the deck: they open the deck, the relics, the items or the warriors on the spot. */
export function useBelongings(g: GameState) {
  const [open, setOpen] = useState<Tab | null>(null), show = (t: Tab) => () => setOpen(t);
  return {
    buttons: <div class="bagbar"><span>持ち物を見る</span><Btn kind="sm" icon="deck" snd="open" onClick={show('deck')}>札<b>{g.deck.length}</b></Btn><Btn kind="sm" icon="star" snd="open" onClick={show('relics')}>家宝<b>{g.relics.length}</b></Btn><Btn kind="sm" icon="bag" snd="open" onClick={show('items')}>道具<b>{g.items.length}</b></Btn><Btn kind="sm" icon="warriors" snd="open" onClick={show('people')}>武将<b>{G.roster(g, g.player).length}</b></Btn></div>,
    open: show('items'),
    sheet: open && <Belongings g={g} tab={open} onClose={() => setOpen(null)} />,
  };
}
