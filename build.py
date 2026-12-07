#!/usr/bin/env python3
"""Builds index.html from src/ (styles, fonts, body, parameter registry, engine, app).
Refuses to build if a live span in body.html holds a literal number: every
displayed number must come from the engine at run time."""
import pathlib, re, sys
HERE = pathlib.Path(__file__).parent
src = HERE / 'src'
body = (src / 'body.html').read_text()
bad = [m.group(0) for m in re.finditer(r'<(?:span|tspan)[^>]*class="live"[^>]*>([^<]*)</(?:span|tspan)>', body) if re.search(r'\d', m.group(1))]
if bad:
    sys.exit('build refused: literal numbers in live spans:\n' + '\n'.join(bad))
fonts = (src / 'fonts.css').read_text() if (src / 'fonts.css').exists() else '/* no embedded fonts */'
page = ('<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n'
        '<title>Neonatal ECMO Simulator</title>\n<meta name="description" content="Heat, recirculation and prime in a 3 kg neonate on venovenous ECMO: an educational mathematical model.">\n'
        '<style>\n' + fonts + '\n' + (src / 'styles.css').read_text() + '</style>\n</head>\n<body>\n' + body +
        '\n<script>\n' + (src / 'params.js').read_text() + '</script>\n<script>\n' + (HERE / 'model.js').read_text() +
        '</script>\n<script>\n' + (src / 'app.js').read_text() + '</script>\n</body>\n</html>\n')
(HERE / 'index.html').write_text(page)
print('index.html: %d bytes' % len(page.encode()))
