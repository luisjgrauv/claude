// Pruebas unitarias del motor con casos calculados a mano: node tests/test_engine.js
const assert = require('assert');
const E = require('../src/engine.js');
const P = require('../src/parsers.js');
const ctx = (history = []) => ({ params: E.DEFAULT_PARAMS, history });
const base = { legajo: '1', fecha_ingreso: '2020-03-15', basico: 1000000, pct_antig_anual: 1, pct_presentismo: 8.33, afiliado_sindicato: 'S', pct_sindicato: 2, pct_aporte_cct: 0.5, pct_art: 3, art_fijo: 1000, seguro_vida: 500 };
let n = 0; const eq = (a, b, m) => { assert.strictEqual(E.r2(a), E.r2(b), m); n++; };

// Caso 1: mes normal con 10 HE50 (nov-2026)
let r = E.computeEmployee(E.normalizeEmployee(base), { lines: { HE50: { cantidad: 10, importe: 0 } } }, '2026-11', ctx()).concepts;
eq(r.ANTIG.calc, 60000, '6 años × 1% × 1.000.000');
eq(r.PRESENT.calc, 88298, '1.060.000 × 8,33%');
eq(r.HE50.calc, 86122.35, '1.148.298 / 200 × 1,5 × 10');
eq(r.JUB.calc, 135786.24, '11% de 1.234.420,35');
eq(r.CONT_SS.calc, 250393.00, '(1.234.420,35 − 7.003,68) × 20,40%');
eq(r.NETO.calc, r.TOT_REM.calc - r.TOT_DED.calc, 'neto = rem − ded');

// Caso 2: remuneración sobre el tope (dic-2026 tope 4.967.183,95)
r = E.computeEmployee(E.normalizeEmployee({ ...base, basico: 6000000, pct_antig_anual: 0, pct_presentismo: 0, fecha_ingreso: '2026-01-01' }), { lines: {} }, '2026-11', ctx()).concepts;
eq(r.JUB.calc, 4861685.38 * 0.11, 'aporte con tope de nov-2026');

// Caso 3: SAC dic con ingreso 15/09 y media jornada (prorrateo de días)
const e3 = E.normalizeEmployee({ ...base, fecha_ingreso: '2026-09-15', jornada_pct: 50, pct_antig_anual: 0, pct_presentismo: 0 });
r = E.computeEmployee(e3, { lines: {} }, '2026-09', ctx()).concepts;
eq(r.BASICO.calc, 500000 / 30 * 16, 'septiembre: 16 días de 30');
r = E.computeEmployee(e3, { lines: {} }, '2026-12', ctx([{ periodo: '2026-10', remHabitual: 500000 }, { periodo: '2026-11', remHabitual: 500000 }])).concepts;
eq(r.SAC.calc, 500000 * 0.5 * (108 / 184), 'SAC: 108 días trabajados de 184');

// Caso 4: inasistencias → descuento y pérdida de presentismo
r = E.computeEmployee(E.normalizeEmployee(base), { lines: { INASIST: { cantidad: 2, importe: 0 } } }, '2026-11', ctx()).concepts;
eq(r.INASIST.calc, -(1060000 / 30 * 2), 'descuento 2 días');
eq(r.PRESENT.calc, 0, 'pierde presentismo');

// Caso 5: RIFL
r = E.computeEmployee(E.normalizeEmployee({ ...base, regimen_contrib: 'RIFL' }), { lines: {} }, '2026-11', ctx()).concepts;
eq(r.CONT_SS.calc, (r.TOT_REM.calc - 7003.68) * 0.05, 'RIFL 5%');

// Caso 6: jerarquía — básico pactado inferior al CCT → se aplica el CCT (arts. 7, 12, 13 LCT)
let R6 = E.computeEmployee(E.normalizeEmployee({ ...base, basico: 900000, basico_cct: 950000 }), { lines: {} }, '2026-11', ctx());
eq(R6.concepts.BASICO.calc, 950000, 'básico sustituido por el mínimo CCT');
assert.ok(R6.meta.alertasLegales.some((a) => /inferior al mínimo/.test(a))); n++;
// Caso 7: acuerdo más favorable prevalece (presentismo 10% vs CCT 8,33%; recargo HE 60%)
R6 = E.computeEmployee(E.normalizeEmployee({ ...base, pct_presentismo: 10, pct_presentismo_cct: 8.33, recargo_he50: 60 }), { lines: { HE50: { cantidad: 10, importe: 0 } } }, '2026-11', ctx()).concepts;
eq(R6.PRESENT.calc, 106000, '10% pactado sobre 1.060.000');
eq(R6.HE50.calc, (1060000 + 106000) / 200 * 1.6 * 10, 'recargo pactado 60%');
assert.strictEqual(R6.PRESENT.jerarquia.fuente, 'ACUERDO'); n++;
// Caso 8: recargo pactado inferior al legal → se aplica 50% (art. 201 LCT)
R6 = E.computeEmployee(E.normalizeEmployee({ ...base, recargo_he50: 30 }), { lines: { HE50: { cantidad: 10, importe: 0 } } }, '2026-11', ctx()).concepts;
eq(R6.HE50.calc, 86122.35, 'recargo mínimo legal 50%');

// Parsers: importes y mapeo
eq(P.parseAmount('1.234.567,89'), 1234567.89, 'formato AR');
eq(P.parseAmount('1234567.89'), 1234567.89, 'formato internacional');
eq(P.parseAmount('(1.000,00)'), -1000, 'negativo con paréntesis');
assert.strictEqual(P.mapConcept('', 'Ley 19.032 3%', {}), 'PAMI'); n++;
assert.strictEqual(P.mapConcept('', 'Contribución obra social', {}), 'CONT_OS'); n++;
assert.strictEqual(P.mapConcept('', 'Obra social 3%', {}), 'OS'); n++;
assert.strictEqual(P.mapConcept('', 'Horas extras 100%', {}), 'HE100'); n++;
assert.strictEqual(P.mapConcept('77', 'Concepto raro', { 77: 'BASICO' }), 'BASICO'); n++;
console.log(`OK: ${n} aserciones`);
