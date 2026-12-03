#!/usr/bin/env python3
"""Ensambla validador-nomina.html (archivo único, sin dependencias externas)."""
import json, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
S = ROOT / 'src'
def js(p):  # evita cerrar el <script> contenedor
    return (S / p).read_text(encoding='utf-8').replace('</script', '<\\/script').replace('<!--', '<\\!--')
samples = {p.name: p.read_text(encoding='utf-8') for p in sorted((ROOT / 'ejemplos').glob('*.csv'))}
html = (S / 'index.html').read_text(encoding='utf-8')
parts = {
    '/*__CSS__*/': (S / 'styles.css').read_text(encoding='utf-8'),
    '/*__PDFJS_WORKER__*/': js('vendor/pdf.worker.min.js'),
    '/*__XLSX__*/': js('vendor/xlsx.full.min.js'),
    '/*__PDFJS__*/': js('vendor/pdf.min.js'),
    '/*__ENGINE__*/': js('engine.js'),
    '/*__PARSERS__*/': js('parsers.js'),
    '/*__SAMPLES__*/': json.dumps(samples, ensure_ascii=False).replace('</', '<\\/'),
    '/*__APP__*/': js('app.js'),
}
for k, v in parts.items():
    assert html.count(k) == 1, k
    html = html.replace(k, v)
out = ROOT / 'validador-nomina.html'
out.write_text(html, encoding='utf-8')
print(out, round(out.stat().st_size / 1e6, 2), 'MB')
