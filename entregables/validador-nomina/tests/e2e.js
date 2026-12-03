// Prueba end-to-end con Playwright: node tests/e2e.js
const { chromium } = require('playwright');
const path = require('path');
const ROOT = path.join(__dirname, '..');
(async () => {
  const browser = await chromium.launch();
  // 1) PDF de recibos sintéticos para probar el lector PDF
  const p0 = await browser.newPage();
  await p0.goto('file://' + path.join(ROOT, 'tests/recibos_2026-12.html'));
  await p0.pdf({ path: path.join(ROOT, 'ejemplos/recibos_2026-12.pdf'), format: 'A4' });
  await p0.close();

  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('file://' + path.join(ROOT, process.env.HTML || 'validador-nomina.html'));
  await page.click('#btn-sample');
  await page.waitForSelector('.emp');
  const summary = await page.evaluate(() => {
    const s = window.__state, out = {};
    for (const [per, R] of Object.entries(s.results)) out[per] = Object.fromEntries(Object.values(R).map((x) => [x.legajo, x.rows.filter((r) => r.status === 'DIF').map((r) => `${r.key}:${r.dif}`)]));
    return { out, log: s.log.map((l) => l.msg) };
  });
  console.log(JSON.stringify(summary.out["2026-12"], null, 1));
  console.log((await page.evaluate(() => Object.values(window.__state.results["2026-12"]).flatMap((x) => x.rows.filter((r) => r.status === "DIF").map((r) => x.legajo + " " + r.key + ": " + r.hints.join(" / "))))).join("\n"));
  console.log('Nov:', JSON.stringify(summary.out['2026-11']));
  console.log('LOG:', summary.log.filter((m) => /descartadas/.test(m))[0]);
  // Ningún nombre ni CUIL debe aparecer en la página
  const body = await page.content();
  console.log('Fuga de datos personales:', /EJEMPLO, PERSONA|20-00000001-0/.test(body.replace(/window\.SAMPLES = .*?;<\/script>/s, '')));
  await page.click('[data-filter="DIF"]');
  await page.click('.emp[data-leg="1002"] .emp-head');
  await page.screenshot({ path: path.join(ROOT, 'tests/captura_validacion.png'), fullPage: false });
  await page.click('.emp[data-leg="1002"] [data-proof="1002|ANTIG"]');
  await page.waitForSelector('#modal.show');
  console.log('MODAL:', (await page.textContent('#modal-body')).slice(0, 400).replace(/\s+/g, ' '));
  await page.screenshot({ path: path.join(ROOT, 'tests/captura_demostracion.png') });
  await page.click('#modal-close');
  await page.click('#btn-report');
  await page.waitForSelector('#report.show');
  await page.screenshot({ path: path.join(ROOT, 'tests/captura_reporte.png') });
  await page.pdf({ path: path.join(ROOT, 'tests/reporte_ejemplo.pdf'), format: 'A4', landscape: true });
  await page.click('#report-close');
  // Excel export
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btn-xlsx')]);
  console.log('Excel exportado:', dl.suggestedFilename());

  // 2) Excel formato ancho y PDF reemplazan diciembre
  for (const f of ['ejemplos/nomina_2026-12_formato_ancho.xlsx', 'ejemplos/recibos_2026-12.pdf']) {
    await page.click('.tab[data-tab="p-load"]');
    await page.setInputFiles('#file-input', path.join(ROOT, f));
    await page.waitForTimeout(1500);
    const r = await page.evaluate(() => { const R = window.__state.results['2026-12']; return Object.fromEntries(Object.values(R).map((x) => [x.legajo, x.rows.filter((r) => r.status === 'DIF').map((r) => r.key).join(',') + (x.pay.unmapped.length ? ' | sin mapear: ' + x.pay.unmapped.map((u) => u.concepto).join(';') : '')])); });
    console.log(f, JSON.stringify(r));
  }
  console.log('Errores JS:', errors);
  await browser.close();
})();
