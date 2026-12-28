/** Player preferences, kept apart from saved games. */
export interface Settings { sound: boolean; /** 0 to 100 */ volume: number; music: boolean; /** 0 to 100 */ musicVolume: number; haptics: boolean; /** less movement */ calm: boolean; /** how lists of warriors are ordered; see muster.tsx */ sort: string; sortBack: boolean; /** whether relics and items lie open on the map; until somebody says so, the size of the screen decides */ band?: boolean }
const KEY = 'sengoku.settings';
const read = (): Settings => {
  const s: Settings = { sound: true, volume: 70, music: true, musicVolume: 60, haptics: true, calm: false, sort: 'power', sortBack: false };
  try {
    if (localStorage.getItem('sengoku.sound') === 'off') s.sound = false; // the only preference older versions had
    Object.assign(s, JSON.parse(localStorage.getItem(KEY) ?? '{}'));
  } catch { /* storage unavailable */ }
  return s;
};
export const settings = read();
const system = matchMedia('(prefers-reduced-motion: reduce)');
/** Whether movement is kept to a minimum, by the player's wish or the device's. */
export const calm = () => settings.calm || system.matches;
/** Vibration exists on Android browsers only; iPhones give web pages no access to it. */
export const canVibrate = typeof navigator.vibrate === 'function' && matchMedia('(pointer: coarse)').matches;
const apply = () => { document.documentElement.classList.toggle('calm', calm()); };
system.addEventListener('change', apply); apply();
export function change(s: Partial<Settings>) {
  Object.assign(settings, s); apply();
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* ignore */ }
}
/** Whether the game runs inside a page of claude.ai, where files are handed over by that page and nothing can be downloaded for later. */
export const hosted = () => typeof (window as unknown as { claude?: { use?: unknown } }).claude?.use === 'function';
