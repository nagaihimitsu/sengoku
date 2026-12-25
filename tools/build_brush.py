"""Cuts the brush lettering used for the logo, banners and seals out of Yuji Boku (SIL Open Font License 1.1).

Usage: python3 tools/build_brush.py <yuji-boku-japanese-400-normal.woff2>   (from the npm package @fontsource/yuji-boku)
Only the characters below exist in the result; everything else falls back to the title font.
"""
import sys
from fontTools import subset

TEXT = "天下布札泰平落城勝利敗北合戦自敵軍番第一二三四五六七八九十百0123456789制圧滅亡極捕縛賽目極意出陣昇格会心守備防衛攻略最終決失！の"
subset.main([sys.argv[1], f"--text={TEXT}", "--flavor=woff2", "--layout-features=", "--no-hinting", "--output-file=src/assets/brush.woff2"])
