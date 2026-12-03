/* Genera archivos de ejemplo SINTÉTICOS (jul-dic 2026) con errores sembrados.
 * Uso: node scripts/gen_samples.js   (requiere el paquete xlsx en NODE_PATH para el .xlsx)
 */
const fs = require('fs');
const path = require('path');
const E = require('../src/engine.js');
const OUT = path.join(__dirname, '..', 'ejemplos');

const maestroRows = [
  // apellido_nombre y cuil son FICTICIOS: están para demostrar que la app los descarta al leer
  { legajo: 1001, apellido_nombre: 'EJEMPLO, PERSONA UNO', cuil: '20-00000001-0', convenio: 'CCT 130/75', categoria: 'Administrativo B', fecha_ingreso: '2019-05-10', basico: 1250000, jornada_pct: 100, pct_antig_anual: 1, base_antig: 'BASICO', pct_presentismo: 8.33, adicional_fijo: 0, no_rem_fijo: 40000, divisor_hora: 200, afiliado_sindicato: 'S', pct_sindicato: 2, pct_aporte_cct: 0.5, regimen_contrib: 'GENERAL_20_40', pct_art: 2.8, art_fijo: 900, seguro_vida: 350 },
  { legajo: 1002, apellido_nombre: 'EJEMPLO, PERSONA DOS', cuil: '20-00000002-0', convenio: 'CCT 130/75', categoria: 'Vendedor B', fecha_ingreso: '2018-02-01', basico: 1100000, jornada_pct: 100, pct_antig_anual: 1, base_antig: 'BASICO', pct_presentismo: 8.33, adicional_fijo: 0, no_rem_fijo: 40000, divisor_hora: 200, afiliado_sindicato: 'S', pct_sindicato: 2, pct_aporte_cct: 0.5, regimen_contrib: 'GENERAL_20_40', pct_art: 2.8, art_fijo: 900, seguro_vida: 350 },
  { legajo: 1003, apellido_nombre: 'EJEMPLO, PERSONA TRES', cuil: '27-00000003-0', convenio: 'Fuera de convenio', categoria: 'Gerente', fecha_ingreso: '2015-09-01', basico: 6500000, jornada_pct: 100, pct_antig_anual: 0, base_antig: 'BASICO', pct_presentismo: 0, adicional_fijo: 500000, no_rem_fijo: 0, divisor_hora: 200, afiliado_sindicato: 'N', pct_sindicato: 0, pct_aporte_cct: 0, regimen_contrib: 'GENERAL_20_40', pct_art: 2.8, art_fijo: 900, seguro_vida: 350 },
  { legajo: 1004, apellido_nombre: 'EJEMPLO, PERSONA CUATRO', cuil: '27-00000004-0', convenio: 'CCT 130/75', categoria: 'Cajero A', fecha_ingreso: '2023-08-20', basico: 1150000, jornada_pct: 100, pct_antig_anual: 1, base_antig: 'BASICO', pct_presentismo: 8.33, adicional_fijo: 0, no_rem_fijo: 40000, divisor_hora: 200, afiliado_sindicato: 'S', pct_sindicato: 2, pct_aporte_cct: 0.5, regimen_contrib: 'GENERAL_20_40', pct_art: 2.8, art_fijo: 900, seguro_vida: 350 },
  { legajo: 1005, apellido_nombre: 'EJEMPLO, PERSONA CINCO', cuil: '20-00000005-0', convenio: 'CCT 130/75', categoria: 'Maestranza C', fecha_ingreso: '2021-11-03', basico: 1180000, jornada_pct: 100, pct_antig_anual: 1, base_antig: 'BASICO', pct_presentismo: 8.33, adicional_fijo: 0, no_rem_fijo: 40000, divisor_hora: 200, afiliado_sindicato: 'N', pct_sindicato: 0, pct_aporte_cct: 0.5, regimen_contrib: 'GENERAL_20_40', pct_art: 2.8, art_fijo: 900, seguro_vida: 350 },
  { legajo: 1006, apellido_nombre: 'EJEMPLO, PERSONA SEIS', cuil: '27-00000006-0', convenio: 'CCT 130/75', categoria: 'Vendedor A (media jornada)', fecha_ingreso: '2026-09-15', basico: 1120000, jornada_pct: 50, pct_antig_anual: 1, base_antig: 'BASICO', pct_presentismo: 8.33, adicional_fijo: 0, no_rem_fijo: 40000, divisor_hora: 100, afiliado_sindicato: 'S', pct_sindicato: 2, pct_aporte_cct: 0.5, regimen_contrib: 'GENERAL_20_40', pct_art: 2.8, art_fijo: 900, seguro_vida: 350 },
  { legajo: 1007, apellido_nombre: 'EJEMPLO, PERSONA SIETE', cuil: '20-00000007-0', convenio: 'CCT 130/75', categoria: 'Administrativo A', fecha_ingreso: '2026-06-01', basico: 1080000, jornada_pct: 100, pct_antig_anual: 1, base_antig: 'BASICO', pct_presentismo: 8.33, adicional_fijo: 0, no_rem_fijo: 40000, divisor_hora: 200, afiliado_sindicato: 'S', pct_sindicato: 2, pct_aporte_cct: 0.5, regimen_contrib: 'RIFL', pct_art: 2.8, art_fijo: 900, seguro_vida: 350 },
  { legajo: 1008, apellido_nombre: 'EJEMPLO, PERSONA OCHO', cuil: '20-00000008-0', convenio: 'CCT 130/75', categoria: 'Vendedor C', fecha_ingreso: '2025-03-01', basico: 1050000, jornada_pct: 100, pct_antig_anual: 1, base_antig: 'BASICO', pct_presentismo: 8.33, adicional_fijo: 0, no_rem_fijo: 40000, divisor_hora: 200, afiliado_sindicato: 'N', pct_sindicato: 0, pct_aporte_cct: 0.5, regimen_contrib: 'GENERAL_20_40', pct_art: 2.8, art_fijo: 900, seguro_vida: 350 },
];
// Pisos de convenio (escala SINTÉTICA, no es la escala real del CCT) y mejoras pactadas
const PISOS = { 'Administrativo B': 1180000, 'Vendedor B': 1100000, 'Cajero A': 1150000, 'Maestranza C': 1120000, 'Vendedor A (media jornada)': 1120000, 'Administrativo A': 1080000, 'Vendedor C': 1100000 };
for (const r of maestroRows) {
  if (r.convenio === 'Fuera de convenio') { Object.assign(r, { basico_cct: '', pct_antig_cct: '', pct_presentismo_cct: '', recargo_he50: '', recargo_he100: '', dias_vac_pactados: '' }); continue; }
  Object.assign(r, { basico_cct: PISOS[r.categoria], pct_antig_cct: 1, pct_presentismo_cct: 8.33, recargo_he50: r.legajo === 1001 ? 60 : '', recargo_he100: '', dias_vac_pactados: r.legajo === 1001 ? 21 : '' });
}

const CODES = {
  BASICO: [100, 'Sueldo básico'], ANTIG: [110, 'Antigüedad'], ADIC_FIJO: [120, 'Adicional pactado'], PRESENT: [130, 'Presentismo'],
  HE50: [140, 'Horas extras 50%'], HE100: [141, 'Horas extras 100%'], PLUS_VAC: [150, 'Plus vacacional'], INASIST: [160, 'Inasistencias'],
  SAC: [170, 'SAC 2do semestre'], NOREM_FIJO: [200, 'Suma no remunerativa'], TOT_REM: [900, 'Total remunerativo'], TOT_NOREM: [901, 'Total no remunerativo'],
  JUB: [500, 'Jubilación 11%'], PAMI: [510, 'Ley 19.032 3%'], OS: [520, 'Obra social 3%'], SIND: [530, 'Cuota sindical'], APORTE_CCT: [540, 'FAECYS 0,5%'],
  GANANCIAS: [550, 'Impuesto a las ganancias'], OTRAS_DED: [560, 'Anticipo de sueldo'], TOT_DED: [902, 'Total deducciones'], NETO: [999, 'Neto a cobrar'],
  CONT_SS: [800, 'Contribuciones SS'], CONT_OS: [810, 'Contribución obra social'], ART: [820, 'ART'], SVO: [830, 'Seguro de vida obligatorio'],
};
const REM = ['BASICO', 'ANTIG', 'ADIC_FIJO', 'PRESENT', 'HE50', 'HE100', 'PLUS_VAC', 'INASIST', 'SAC'];
const DED = ['JUB', 'PAMI', 'OS', 'SIND', 'APORTE_CCT', 'GANANCIAS', 'OTRAS_DED'];

const periods = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
// Novedades (cantidades) por período/legajo
const NOV = {
  '2026-10': { 1005: { HE50: 20 } },
  '2026-12': { 1001: { PLUS_VAC: 10, HE50: 6 }, 1004: { INASIST: 2 }, 1005: { HE50: 12, HE100: 4 } },
};
const INFORMADOS = { 1003: { GANANCIAS: 450000 }, 1002: { OTRAS_DED: 100000 } };

const params = E.DEFAULT_PARAMS;
const emps = maestroRows.map(E.normalizeEmployee);
const history = {}, historySys = {};
const lines = {}; // periodo -> [rows]
const r2 = E.r2;

for (const per of periods) {
  lines[per] = [];
  for (const emp of emps) {
    if (emp.fecha_ingreso > E.parseDate(per + '-28')) continue; // aún no ingresó
    const nov = (NOV[per] || {})[emp.legajo] || {};
    const L = {};
    for (const [k, c] of Object.entries(nov)) L[k] = { cantidad: c, importe: 0 };
    for (const [k, v] of Object.entries(INFORMADOS[emp.legajo] || {})) L[k] = { cantidad: 0, importe: v };
    const res = E.computeEmployee(emp, { lines: L }, per, { params, history: history[emp.legajo] || [] });
    (history[emp.legajo] ||= []).push({ periodo: per, remHabitual: res.meta.remHabitual });
    // 1008: el "sistema" liquida el básico pactado e ignora el piso del CCT (error de jerarquía)
    const sysEmp = emp.legajo === '1008' ? { ...emp, basico_cct: null } : emp;
    const resSys = E.computeEmployee(sysEmp, { lines: L }, per, { params, history: historySys[emp.legajo] || [] });
    (historySys[emp.legajo] ||= []).push({ periodo: per, remHabitual: resSys.meta.remHabitual });
    const v = {}; for (const k in resSys.concepts) v[k] = resSys.concepts[k].calc;

    // ---------- ERRORES SEMBRADOS (lo que haría mal el liquidador) ----------
    if (emp.legajo === '1002' && per >= '2026-11') { v.ANTIG = r2(emp.basico * 0.01 * 7); v.PRESENT = r2((v.BASICO + v.ANTIG) * 0.0833); } // 7 años en vez de 8 (arrastra presentismo)
    if (emp.legajo === '1004' && per === '2026-12') v.PRESENT = r2((v.BASICO + v.ANTIG) * 0.0833); // pese a 2 inasistencias
    if (emp.legajo === '1005' && per === '2026-12') { // divisor 180 en vez de 200
      const base = (emp.basico + emp.basico * 0.05) * 1.0833;
      v.HE50 = r2(base / 180 * 1.5 * 12); v.HE100 = r2(base / 180 * 2 * 4);
    }
    if (emp.legajo === '1006' && per === '2026-12') v.SAC = r2(v.SAC / res.concepts.SAC.hintData.prop); // sin proporcionar

    // El "sistema" recalcula totales, aportes y contribuciones sobre sus propios haberes (con o sin error)
    v.TOT_REM = r2(REM.reduce((a, k) => a + (v[k] || 0), 0));
    const tope = E.topeFor(params, per).max, sac = v.SAC || 0;
    const base = Math.min(v.TOT_REM - sac, tope) + Math.min(sac, tope * 0.5);
    const baseS = v.TOT_REM + (v.TOT_NOREM || 0);
    v.JUB = r2(base * 0.11); v.PAMI = r2(base * 0.03); v.OS = r2(base * 0.03);
    v.SIND = emp.afiliado_sindicato ? r2(baseS * emp.pct_sindicato / 100) : 0;
    v.APORTE_CCT = r2(baseS * emp.pct_aporte_cct / 100);
    const regPct = params.contribuciones.regimenes[emp.regimen_contrib].pct;
    v.CONT_SS = r2(Math.max(0, v.TOT_REM - 7003.68 * emp.jornada_pct / 100 * (sac ? 1.5 : 1)) * regPct / 100);
    v.CONT_OS = r2(v.TOT_REM * 0.06); v.ART = r2(v.TOT_REM * emp.pct_art / 100 + emp.art_fijo);

    if (emp.legajo === '1003') { // sin tope de base imponible
      v.JUB = r2(v.TOT_REM * 0.11); v.PAMI = r2(v.TOT_REM * 0.03); v.OS = r2(v.TOT_REM * 0.03);
    }
    if (emp.legajo === '1007' && per === '2026-12') v.CONT_SS = r2(Math.max(0, v.TOT_REM - 7003.68 * 1.5) * 0.204); // alícuota general en vez de RIFL

    // Totales coherentes con las líneas (como los emitiría el sistema de liquidación)
    v.TOT_DED = r2(DED.reduce((a, k) => a + (v[k] || 0), 0));
    v.NETO = r2(v.TOT_REM + (v.TOT_NOREM || 0) - v.TOT_DED);

    for (const [k, [cod, desc]] of Object.entries(CODES)) {
      const imp = v[k] || 0;
      if (!imp && !nov[k]) continue;
      lines[per].push({ periodo: per, legajo: emp.legajo, codigo: cod, concepto: desc, cantidad: nov[k] || '', importe: k === 'INASIST' ? Math.abs(imp) : imp });
    }
  }
}

const csvEsc = (x) => { const s = String(x ?? ''); return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const toCsv = (rows) => [Object.keys(rows[0]).join(','), ...rows.map((r) => Object.values(r).map(csvEsc).join(','))].join('\n') + '\n';

fs.writeFileSync(path.join(OUT, 'maestro_empleados.csv'), toCsv(maestroRows));
for (const per of periods) fs.writeFileSync(path.join(OUT, `nomina_${per}.csv`), toCsv(lines[per]));

// Formato ancho (una fila por empleado) en Excel — alternativa al CSV de diciembre
try {
  const XLSX = require('xlsx');
  const wide = {};
  for (const l of lines['2026-12']) {
    const w = (wide[l.legajo] ||= { legajo: l.legajo, periodo: '2026-12' });
    w[l.concepto] = l.importe;
    if (l.cantidad !== '') w[l.concepto + ' cant'] = l.cantidad;
  }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(Object.values(wide)), 'Nomina');
  XLSX.writeFile(wb, path.join(OUT, 'nomina_2026-12_formato_ancho.xlsx'));
  const wbm = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wbm, XLSX.utils.json_to_sheet(maestroRows), 'Maestro');
  XLSX.writeFile(wbm, path.join(OUT, 'maestro_empleados.xlsx'));
} catch (e) { console.warn('xlsx no disponible: se omiten los .xlsx', e.message); }

// HTML de recibos para convertir a PDF (scripts/make_pdf.js)
const fmt = (n) => n === '' ? '' : Number(n).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
let html = '<html><head><meta charset="utf-8"><style>body{font-family:Arial;font-size:11px} .r{page-break-after:always} td{padding:2px 8px} .n{text-align:right}</style></head><body>';
const byEmp = {};
for (const l of lines['2026-12']) (byEmp[l.legajo] ||= []).push(l);
for (const [leg, ls] of Object.entries(byEmp)) {
  html += `<div class="r"><h3>RECIBO DE HABERES (ejemplo sintético)</h3><p>Legajo: ${leg}</p><p>Período: 12/2026</p><table><tr><td>Cód.</td><td>Concepto</td><td>Cant.</td><td>Importe</td></tr>`;
  for (const l of ls) html += `<tr><td>${l.codigo}</td><td>${l.concepto}</td><td class="n">${l.cantidad === '' ? '' : fmt(l.cantidad)}</td><td class="n">${fmt(l.importe)}</td></tr>`;
  html += '</table></div>';
}
html += '</body></html>';
fs.writeFileSync(path.join(__dirname, '..', 'tests', 'recibos_2026-12.html'), html);
console.log('OK', Object.fromEntries(periods.map((p) => [p, lines[p].length])));
