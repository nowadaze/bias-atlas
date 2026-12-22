#!/usr/bin/env python3
"""화면에 쓰는 글자만 남긴 woff2 를 만든다.
사용: python3 tools/build-fonts.py <원본 글꼴 폴더> [만들 파일 이름 …]
  원본: PretendardVariable.ttf, HankenGrotesk.ttf, GowunBatang-Regular.ttf, NotoSerifKR.ttf (모두 SIL OFL 1.1)
  sans.woff2       화면 문구에 나오는 한글과 기본 라틴
  sans-more.woff2  나머지 상용 한글 2,350자. 이용자가 적은 이름처럼 화면 문구에 없는 글자가 나올 때만 받는다
"""
import glob, os, re, sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

SRC, ROOT = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'fonts')
read = lambda p: open(p, encoding='utf-8').read()
files = [f for p in ('*.html', '*.js') for f in glob.glob(os.path.join(ROOT, p)) if not f.endswith('calendar-data.js')] + [os.path.join(ROOT, 'server/app.js')]
text = ''.join(map(read, files))
LATIN = ''.join(map(chr, range(0x20, 0x7F))) + '·…‘’“”–—×÷±°←↑→↓↗↘✓%'
hangul = {c for c in text if '가' <= c <= '힣'}
ks = set()
for a in range(0xB0, 0xC9):
    for b in range(0xA1, 0xFF):
        try: ks.add(bytes([a, b]).decode('euc-kr'))
        except UnicodeDecodeError: pass
hanja = {c for c in text if '\u4e00' <= c <= '\u9fff'}
scene = set(''.join(re.findall(r"scene: '([^']*)'", read(os.path.join(ROOT, 'reading.js'))))) | set(''.join(re.findall(r'className="v3">([^<]*)<', read(os.path.join(ROOT, 'app.js')))))

def build(name, font, chars, features='*'):
    o = subset.Options(); o.flavor = 'woff2'; o.layout_features = features; o.name_IDs = [0, 1, 2, 13, 14]; o.hinting = False; o.notdef_outline = True
    s = subset.Subsetter(o); s.populate(unicodes=[ord(c) for c in chars]); s.subset(font)
    # 원래 이름은 예약된 이름일 수 있어 고친 판에는 쓰지 않는다 (OFL 3조)
    for r in font['name'].names:
        if r.nameID in (1, 2): r.string = 'BA ' + name.split('.')[0] if r.nameID == 1 else 'Regular'
    p = os.path.join(OUT, name); subset.save_font(font, p, o); print(f'{name:18} {len(set(chars)):5} chars {os.path.getsize(p)//1024:5} KB')

f = lambda n, **ax: instancer.instantiateVariableFont(TTFont(os.path.join(SRC, n)), ax) if ax else TTFont(os.path.join(SRC, n))
JOBS = {
    'sans.woff2': ('PretendardVariable.ttf', {'wght': (300, 800)}, hangul | set(LATIN), ['kern', 'calt', 'ccmp', 'locl', 'mark', 'mkmk', 'tnum', 'case']),
    'sans-more.woff2': ('PretendardVariable.ttf', {'wght': (300, 800)}, ks - hangul, ['kern', 'ccmp']),
    'num.woff2': ('HankenGrotesk.ttf', {}, set(LATIN), ['kern', 'tnum', 'lnum', 'ccmp']),
    'scene.woff2': ('GowunBatang-Regular.ttf', {}, scene | set(' .,?!'), ['kern']),
    'hanja.woff2': ('NotoSerifKR.ttf', {}, hanja, []),
}
def job(name):
    src, ax, chars, feat = JOBS[name]
    build(name, f(src, **ax), chars, feat)

def ranges(chars):
    n = sorted(map(ord, chars)); out = []; a = b = n[0]
    for x in n[1:] + [None]:
        if x == b + 1: b = x; continue
        out.append(f'U+{a:X}' + (f'-{b:X}' if b > a else '')); a = b = x
    return ','.join(out)
def main():
    from multiprocessing import Pool
    with Pool(3) as p: p.map(job, sys.argv[2:] or list(JOBS), chunksize=1)

css = f'''/* tools/build-fonts.py 가 만든 파일. 직접 고치지 않는다. */
@font-face{{font-family:"BA Sans";src:url(fonts/sans.woff2) format("woff2");font-weight:300 800;font-display:swap;unicode-range:U+20-7E,U+B0-B1,U+B7,U+D7,U+F7,U+2013-2014,U+2018-2019,U+201C-201D,U+2026,U+2190-2193,U+2197-2198,U+2713,{ranges(hangul)}}}
@font-face{{font-family:"BA Sans";src:url(fonts/sans-more.woff2) format("woff2");font-weight:300 800;font-display:swap;unicode-range:{ranges(ks - hangul)}}}
@font-face{{font-family:"BA Sans";src:url(fonts/hanja.woff2) format("woff2");font-weight:400 900;font-display:swap;unicode-range:{ranges(hanja)}}}
@font-face{{font-family:"BA Num";src:url(fonts/num.woff2) format("woff2");font-weight:200 700;font-display:swap}}
@font-face{{font-family:"BA Scene";src:url(fonts/scene.woff2) format("woff2");font-display:swap}}
'''
open(os.path.join(ROOT, 'fonts.css'), 'w', encoding='utf-8').write(css)
if __name__ == '__main__': main()
