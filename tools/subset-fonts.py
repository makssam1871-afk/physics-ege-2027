#!/usr/bin/env python3
"""Subset the embedded web fonts to the characters the app actually shows.

Input : assets-src/fonts/inter.full.css, assets-src/fonts/katex.full.css
        (original stylesheets with base64 WOFF2 fonts, kept as the source)
        qa/glyphs.json produced by `node tools/collect-glyphs.mjs`
Output: web/vendor/inter.css, web/vendor/katex.css (same @font-face rules,
        subset WOFF2 data; non-font CSS is preserved byte for byte)

--check : verify that every collected character that a full font covers is
          also covered by the shipped subset (fails with exit code 1 otherwise).
Requires: pip install fonttools brotli
"""
import base64, io, json, re, sys, os
from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets-src', 'fonts')
DST = os.path.join(ROOT, 'web', 'vendor')
PAIRS = [('inter.full.css', 'inter.css'), ('katex.full.css', 'katex.css')]
FACE = re.compile(r'@font-face\s*{[^}]*}')
DATA = re.compile(r'url\((["\']?)data:(font/woff2|application/font-woff2|font/woff|application/font-woff|font/ttf|font/truetype|application/x-font-ttf)[^;,]*;base64,([A-Za-z0-9+/=]+)\1\)\s*format\((["\'])([a-z0-9-]+)\4\)')


def cmap_of(b64):
    f = TTFont(io.BytesIO(base64.b64decode(b64)))
    return set(f.getBestCmap() or {})


def subset_b64(b64, codepoints, flavor):
    font = TTFont(io.BytesIO(base64.b64decode(b64)))
    opts = subset.Options()
    opts.flavor = flavor
    opts.layout_features = ['*']
    opts.name_IDs = ['*']
    opts.notdef_outline = True
    opts.glyph_names = False
    opts.hinting = False
    opts.desubroutinize = True
    s = subset.Subsetter(opts)
    s.populate(unicodes=codepoints)
    s.subset(font)
    out = io.BytesIO()
    font.flavor = flavor
    font.save(out)
    return base64.b64encode(out.getvalue()).decode()


def process(css, codepoints, check_against=None):
    report = []

    def face(m):
        block = m.group(0)
        fam = re.search(r'font-family:\s*([^;]+)', block).group(1).strip()

        has_woff2 = any(x.group(5) == 'woff2' for x in DATA.finditer(block))

        def repl(d):
            fmt = d.group(5)
            if fmt != 'woff2' and has_woff2:
                return ''  # drop ttf/woff fallbacks: WebView (Chrome 80+) reads woff2
            fmt = 'woff2'  # a ttf-only face is re-encoded as woff2
            flavor = 'woff2'
            before = len(d.group(3))
            new = subset_b64(d.group(3), codepoints & cmap_of(d.group(3)), flavor)
            report.append((fam, fmt, before, len(new)))
            return f'url(data:font/{fmt};base64,{new}) format("{fmt}")'
        block = DATA.sub(repl, block)
        block = re.sub(r',\s*(?=[;}])', '', block)  # tidy "src: a, ;" after dropping
        return block
    return FACE.sub(face, css), report


def main():
    glyphs = json.load(open(os.path.join(ROOT, 'qa', 'glyphs.json')))['chars']
    cps = {ord(c) for c in glyphs}
    if '--check' in sys.argv:
        bad = []
        for src, dst in PAIRS:
            full = open(os.path.join(SRC, src)).read()
            ship = open(os.path.join(DST, dst)).read()
            fam_full, fam_ship = {}, {}
            for blk in FACE.findall(full):
                key = re.sub(r'\s+', ' ', re.search(r'font-family:[^;]+;', blk).group(0) + (re.search(r'font-weight:[^;]+;', blk) or re.search('', '')).group(0) + (re.search(r'font-style:[^;]+;', blk) or re.search('', '')).group(0))
                for d in DATA.finditer(blk):
                    fam_full[key] = fam_full.get(key, set()) | cmap_of(d.group(3))
            for blk in FACE.findall(ship):
                key = re.sub(r'\s+', ' ', re.search(r'font-family:[^;]+;', blk).group(0) + (re.search(r'font-weight:[^;]+;', blk) or re.search('', '')).group(0) + (re.search(r'font-style:[^;]+;', blk) or re.search('', '')).group(0))
                for d in DATA.finditer(blk):
                    if d.group(5) == 'woff2':
                        fam_ship[key] = cmap_of(d.group(3))
            for key, cm in fam_full.items():
                need = cps & cm
                missing = need - fam_ship.get(key, set())
                if missing:
                    bad.append((dst, key, ''.join(chr(c) for c in sorted(missing))[:80]))
        if bad:
            for b in bad:
                print('MISSING GLYPHS', *b)
            print('Run: node tools/collect-glyphs.mjs && python3 tools/subset-fonts.py')
            sys.exit(1)
        print(f'fonts check: PASS ({len(cps)} characters covered)')
        return
    total_before = total_after = 0
    for src, dst in PAIRS:
        css = open(os.path.join(SRC, src)).read()
        out, rep = process(css, cps)
        open(os.path.join(DST, dst), 'w').write(out)
        b, a = os.path.getsize(os.path.join(SRC, src)), os.path.getsize(os.path.join(DST, dst))
        total_before += b; total_after += a
        print(f'{dst}: {b/1024:.0f} KB -> {a/1024:.0f} KB')
    print(f'total: {total_before/1024/1024:.2f} MB -> {total_after/1024/1024:.2f} MB')


if __name__ == '__main__':
    main()
