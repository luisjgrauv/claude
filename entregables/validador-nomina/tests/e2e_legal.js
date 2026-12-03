// Prueba de la capa normativa y de la marca: HTML=... node tests/e2e_legal.js
const { chromium } = require('playwright');
const path = require('path');
const ROOT = path.join(__dirname, '..');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('file://' + path.join(ROOT, process.env.HTML || 'validador-nomina.html'));
  console.log('Marca:', (await page.textContent('#brand')).trim());
  console.log('Fuente IBM Plex cargada:', await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('600 18px "IBM Plex Sans Condensed"'); }));
  await page.click('#btn-sample');
  await page.waitForSelector('.emp');
  const R = await page.evaluate(() => {
    const D = window.__state.results['2026-12'];
    return Object.fromEntries(Object.values(D).map((x) => [x.legajo, {
      origen: x.rows.filter((r) => r.status === 'DIF' && !r.derived).map((r) => r.key),
      legales: x.res.meta.alertasLegales,
      fuentes: Object.fromEntries(x.rows.filter((r) => r.jerarquia).map((r) => [r.key, r.jerarquia.fuente + '/' + r.jerarquia.estado])),
    }]));
  });
  for (const [k, v] of Object.entries(R)) console.log(k, 'origen=' + v.origen.join(','), '| fuentes=' + JSON.stringify(v.fuentes), v.legales.length ? '\n   ⚖ ' + v.legales.join('\n   ⚖ ') : '');
  await page.click('[data-filter="DIF"]');
  await page.click('.emp[data-leg="1008"] .emp-head');
  await page.screenshot({ path: path.join(ROOT, 'tests/captura_validacion.png') });
  await page.click('.emp[data-leg="1008"] [data-proof="1008|BASICO"]');
  await page.waitForSelector('#modal.show');
  await page.screenshot({ path: path.join(ROOT, 'tests/captura_demostracion.png'), fullPage: true });
  await page.click('#modal-close');
  await page.click('.emp[data-leg="1003"] .emp-head');
  await page.click('.emp[data-leg="1003"] [data-proof="1003|JUB"]');
  await page.waitForSelector('#modal.show');
  console.log('MODAL 1003 JUB:', (await page.textContent('#modal-body')).replace(/\s+/g, ' ').match(/Efecto laboral.*?Fundamento normativo del cálculo/)[0]);
  await page.click('#modal-close');
  await page.click('#btn-report');
  await page.waitForSelector('#report.show');
  await page.screenshot({ path: path.join(ROOT, 'tests/captura_reporte.png') });
  await page.pdf({ path: path.join(ROOT, 'tests/reporte_ejemplo.pdf'), format: 'A4', landscape: true, printBackground: true });
  await page.click('#report-close');
  await page.click('.tab[data-tab="p-params"]');
  await page.screenshot({ path: path.join(ROOT, 'tests/captura_parametros.png') });
  console.log('Errores JS:', errors);
  await browser.close();
})();
