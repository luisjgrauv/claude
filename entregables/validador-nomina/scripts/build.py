#!/usr/bin/env python3
"""Ensambla la aplicación en un archivo HTML único, sin dependencias externas.

Uso:
  python3 scripts/build.py            -> validador-nomina.html (marca genérica de src/brand.json)
  python3 scripts/build.py --local    -> validador-nomina-corporativo.html con src/brand.local.json
                                         (archivo local, excluido del repositorio público)
"""
import base64, json, pathlib, sys, mimetypes

ROOT = pathlib.Path(__file__).resolve().parent.parent
S = ROOT / 'src'
local = '--local' in sys.argv

def js(p):  # evita cerrar el <script> contenedor
    return (S / p).read_text(encoding='utf-8').replace('</script', '<\\/script').replace('<!--', '<\\!--')

def fonts_css():
    faces = [('IBM Plex Sans', 'ibm-plex-sans-latin-{w}-normal.woff2', (400, 500, 600, 700)),
             ('IBM Plex Sans Condensed', 'ibm-plex-sans-condensed-latin-{w}-normal.woff2', (500, 600)),
             ('IBM Plex Mono', 'ibm-plex-mono-latin-{w}-normal.woff2', (400, 500))]
    css = []
    for fam, pat, weights in faces:
        for w in weights:
            b64 = base64.b64encode((S / 'vendor/fonts' / pat.format(w=w)).read_bytes()).decode()
            css.append(f"@font-face{{font-family:'{fam}';font-style:normal;font-weight:{w};font-display:swap;src:url(data:font/woff2;base64,{b64}) format('woff2')}}")
    return '\n'.join(css)

def brand():
    path = S / ('brand.local.json' if local else 'brand.json')
    b = json.loads(path.read_text(encoding='utf-8'))
    logo = b.pop('logoFile', '')
    if logo and (S / logo).exists():
        mime = mimetypes.guess_type(logo)[0] or 'image/png'
        b['logo'] = f"data:{mime};base64,{base64.b64encode((S / logo).read_bytes()).decode()}"
    return json.dumps(b, ensure_ascii=False).replace('</', '<\\/')

samples = {p.name: p.read_text(encoding='utf-8') for p in sorted((ROOT / 'ejemplos').glob('*.csv'))}
html = (S / 'index.html').read_text(encoding='utf-8')
parts = {
    '/*__FONTS__*/': fonts_css(),
    '/*__CSS__*/': (S / 'styles.css').read_text(encoding='utf-8'),
    '/*__PDFJS_WORKER__*/': js('vendor/pdf.worker.min.js'),
    '/*__XLSX__*/': js('vendor/xlsx.full.min.js'),
    '/*__PDFJS__*/': js('vendor/pdf.min.js'),
    '/*__ENGINE__*/': js('engine.js'),
    '/*__LEGAL__*/': js('legal.js'),
    '/*__PARSERS__*/': js('parsers.js'),
    '/*__SAMPLES__*/': json.dumps(samples, ensure_ascii=False).replace('</', '<\\/'),
    '/*__BRAND__*/': brand(),
    '/*__APP__*/': js('app.js'),
}
for k, v in parts.items():
    assert html.count(k) == 1, k
    html = html.replace(k, v)
out = ROOT / ('validador-nomina-corporativo.html' if local else 'validador-nomina.html')
out.write_text(html, encoding='utf-8')
print(out, round(out.stat().st_size / 1e6, 2), 'MB')
