"""Cuts the brush lettering used for the logo, banners and seals out of Yuji Boku (SIL Open Font License 1.1).

Usage: python3 tools/build_brush.py <yuji-boku-japanese-400-normal.woff2>   (from the npm package @fontsource/yuji-boku)
Only the characters below exist in the result; everything else falls back to the title font.
"""
import sys
from fontTools import subset

TEXT = "天下布札泰平落城勝利敗北合戦自敵軍番第一二三四五六七八九十百0123456789制圧滅亡極捕縛賽目極意出陣昇格会心守備防衛攻略最終決失！の"
# the stages of the campaign and the forms of the great foes (data/campaign.ts, data/foes.ts)
TEXT += "壱弐参肆群雄割拠戦火拡大妖魔跳梁争乱" + "三段の備え九尾開眼二刀・烈火修羅の構え呪詛開帳大筒・国崩し天元・全砲門奥義・天下一刀式神の陣影分身の術無明の霧蒼龍・終の影金色の神域鬼神顕現"
# the scroll of a finished campaign (ui/screens/scroll.tsx)
TEXT += "常闇絵巻"
subset.main([sys.argv[1], f"--text={TEXT}", "--flavor=woff2", "--layout-features=", "--no-hinting", "--output-file=src/assets/brush.woff2"])
