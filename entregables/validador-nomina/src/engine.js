/* =====================================================================
 * Motor de recálculo de nómina — Argentina (v0.1, esquema inicial)
 * Módulo puro: sin DOM. Se usa en el navegador (window.Engine) y en Node.
 * Todos los parámetros normativos son editables (DEFAULT_PARAMS).
 * ===================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Engine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const r2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;

  /* ---------------------------------------------------------------
   * Parámetros por defecto. Fuente y fecha de cada valor indicada.
   * Deben validarse antes de usar en producción.
   * ------------------------------------------------------------- */
  const DEFAULT_PARAMS = {
    tolerancia: 1.0, // $ de diferencia admitida por redondeo
    topes: {
      '2026-07': { min: 138757.90, max: 4509567.41, fuente: 'Res. ANSES 186/2026' },
      '2026-08': { min: 141380.42, max: 4594798.23, fuente: 'Res. ANSES 232/2026' },
      '2026-09': { min: null, max: 4691748.47, fuente: 'Fuente secundaria — verificar en BO' },
      '2026-10': { min: null, max: 4769631.49, fuente: 'Res. ANSES 284/2026' },
      '2026-11': { min: 149592.45, max: 4861685.38, fuente: 'Res. ANSES 304/2026' },
      '2026-12': { min: 152838.61, max: 4967183.95, fuente: 'Res. ANSES 327/2026 (BO 01/12/2026)' },
    },
    aportes: { jubilacion: 11, pami: 3, obraSocial: 3 },
    contribuciones: {
      regimenes: {
        GENERAL_20_40: { pct: 20.40, label: 'Grandes empleadores servicios/comercio (20,40%)', ref: 'Dec. 814/01 art. 2 inc. a), texto Ley 27.541 art. 19' },
        GENERAL_18: { pct: 18.00, label: 'Resto de empleadores (18%)', ref: 'Dec. 814/01 art. 2 inc. b), texto Ley 27.541 art. 19' },
        RIFL: { pct: 5.00, label: 'RIFL — nuevas relaciones (2% SIPA/FNE/AAFF + 3% INSSJP)', ref: 'Ley 27.802 (RIFL) y Dec. 315/2026 — VERIFICAR alícuotas' },
      },
      obraSocial: 6,
      detraccion: 7003.68, // Ley 27.541 art. 22 — verificar vigencia tras Ley 27.802
      aplicarTopeMax: false,
    },
    criterios: {
      presentismoEnBaseHoras: true, // presentismo integra valor hora y base vacaciones
      sindicatoSobreNoRem: true, // cuota sindical sobre rem + no rem
      osSobreNoRem: false, // aporte OS sobre sumas no remunerativas (según acuerdo)
      heEnBaseSac: true, // horas extra integran la mejor remuneración (si son habituales)
      sacTopeSeparado: true, // SAC con tope propio = 50% del tope máximo
      perdidaPresentismoPorInasistencia: true,
      inasistenciasToleradas: 0, // inasistencias injustificadas que el CCT tolera sin perder presentismo
    },
  };

  const CONCEPTS = {
    BASICO:     { label: 'Sueldo básico', section: 'REM', ref: 'Art. 103 LCT; CCT aplicable; condiciones pactadas' },
    ANTIG:      { label: 'Antigüedad', section: 'REM', ref: 'CCT aplicable (p. ej. Comercio CCT 130/75: % por año sobre básico)' },
    ADIC_FIJO:  { label: 'Adicional pactado', section: 'REM', ref: 'Acuerdo individual / CCT' },
    PRESENT:    { label: 'Presentismo', section: 'REM', ref: 'CCT aplicable (p. ej. Comercio CCT 130/75: 8,33%)' },
    HE50:       { label: 'Horas extra 50%', section: 'REM', ref: 'Art. 201 LCT (recargo 50% días comunes)' },
    HE100:      { label: 'Horas extra 100%', section: 'REM', ref: 'Art. 201 LCT (recargo 100% sábados desde 13 h, domingos y feriados)' },
    PLUS_VAC:   { label: 'Plus vacacional', section: 'REM', ref: 'Art. 155 LCT (divisor 25 para mensualizados)' },
    INASIST:    { label: 'Descuento inasistencias', section: 'REM', ref: 'Art. 103 LCT; divisor 30' },
    SAC:        { label: 'SAC (aguinaldo)', section: 'REM', ref: 'Arts. 121-123 LCT; Ley 23.041; Dec. 1078/84' },
    TOT_REM:    { label: 'Total remunerativo', section: 'TOT', ref: 'Art. 103 LCT' },
    NOREM_FIJO: { label: 'Suma no remunerativa', section: 'NOREM', ref: 'Acuerdo paritario / art. 103 bis LCT' },
    TOT_NOREM:  { label: 'Total no remunerativo', section: 'TOT', ref: '' },
    JUB:        { label: 'Jubilación SIPA', section: 'DED', ref: 'Ley 24.241 art. 11; tope art. 9 (Res. ANSES del período)' },
    PAMI:       { label: 'Ley 19.032 (INSSJP)', section: 'DED', ref: 'Ley 19.032 art. 8' },
    OS:         { label: 'Obra social', section: 'DED', ref: 'Ley 23.660 art. 16' },
    SIND:       { label: 'Cuota sindical', section: 'DED', ref: 'Ley 23.551; CCT / estatuto sindical' },
    APORTE_CCT: { label: 'Aporte convencional', section: 'DED', ref: 'CCT aplicable (p. ej. FAECYS / solidario)' },
    GANANCIAS:  { label: 'Impuesto a las ganancias 4ª cat.', section: 'DED', ref: 'Ley 20.628 (t.o. 2019); RG 4003 — no recalculado en v0.1' },
    OTRAS_DED:  { label: 'Otras deducciones', section: 'DED', ref: 'No recalculado (embargos, anticipos, préstamos)' },
    TOT_DED:    { label: 'Total deducciones', section: 'TOT', ref: '' },
    NETO:       { label: 'Neto a cobrar', section: 'TOT', ref: '' },
    CONT_SS:    { label: 'Contribuciones SS (Dec. 814/01)', section: 'EMP', ref: 'Dec. 814/01; Ley 27.541 arts. 19 y 22' },
    CONT_OS:    { label: 'Contribución obra social', section: 'EMP', ref: 'Ley 23.660 art. 16' },
    ART:        { label: 'ART', section: 'EMP', ref: 'Ley 24.557; alícuota del contrato' },
    SVO:        { label: 'Seguro de vida obligatorio', section: 'EMP', ref: 'Dec. 1567/74' },
  };
  const NOT_RECALC = new Set(['GANANCIAS', 'OTRAS_DED']);
  const DEDUCTION_KEYS = new Set(['JUB', 'PAMI', 'OS', 'SIND', 'APORTE_CCT', 'GANANCIAS', 'OTRAS_DED']);

  /* ---------------- utilidades de fechas ---------------- */
  function parseDate(v) {
    if (v == null || v === '') return null;
    if (v instanceof Date) return isNaN(v) ? null : new Date(v.getFullYear(), v.getMonth(), v.getDate());
    if (typeof v === 'number') { // serial Excel
      const d = new Date(Math.round((v - 25569) * 86400 * 1000));
      return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    }
    const s = String(v).trim();
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
    if (m) { let y = +m[3]; if (y < 100) y += 2000; return new Date(y, +m[2] - 1, +m[1]); }
    return null;
  }
  const fmtDate = (d) => d ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}` : '—';
  function periodBounds(periodo) {
    const [y, m] = periodo.split('-').map(Number);
    return { start: new Date(y, m - 1, 1), end: new Date(y, m, 0), y, m };
  }
  function fullYears(from, to) {
    if (!from) return 0;
    let y = to.getFullYear() - from.getFullYear();
    if (to.getMonth() < from.getMonth() || (to.getMonth() === from.getMonth() && to.getDate() < from.getDate())) y--;
    return Math.max(0, y);
  }
  const dayDiff = (a, b) => Math.round((b - a) / 86400000) + 1; // inclusivo

  function normPeriodo(v) {
    if (v == null) return null;
    if (v instanceof Date) return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}`;
    const s = String(v).trim();
    let m = s.match(/^(\d{4})[-\/]?(\d{1,2})$/); if (m) return `${m[1]}-${m[2].padStart(2, '0')}`;
    m = s.match(/^(\d{1,2})[-\/](\d{4})$/); if (m) return `${m[2]}-${m[1].padStart(2, '0')}`;
    m = s.match(/^(\d{4})-(\d{2})-\d{2}/); if (m) return `${m[1]}-${m[2]}`;
    return null;
  }

  function topeFor(params, periodo) {
    if (params.topes[periodo]) return { ...params.topes[periodo], periodo, exacto: true };
    const keys = Object.keys(params.topes).sort();
    const prev = keys.filter((k) => k <= periodo).pop() || keys[0];
    return { ...params.topes[prev], periodo: prev, exacto: false };
  }

  const yes = (v) => /^(s|si|sí|y|yes|true|1|x)$/i.test(String(v ?? '').trim());
  const num = (v, d = 0) => { const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : d; };

  /* Normaliza una fila del maestro de empleados */
  function normalizeEmployee(row) {
    return {
      legajo: String(row.legajo).trim(),
      periodo_desde: normPeriodo(row.periodo_desde || row.periodo) || null,
      convenio: row.convenio || '—',
      categoria: row.categoria || '—',
      fecha_ingreso: parseDate(row.fecha_ingreso),
      fecha_egreso: parseDate(row.fecha_egreso),
      basico: num(row.basico),
      jornada_pct: num(row.jornada_pct, 100),
      pct_antig_anual: num(row.pct_antig_anual),
      base_antig: String(row.base_antig || 'BASICO').toUpperCase(),
      pct_presentismo: num(row.pct_presentismo),
      adicional_fijo: num(row.adicional_fijo),
      no_rem_fijo: num(row.no_rem_fijo),
      divisor_hora: num(row.divisor_hora, 200),
      afiliado_sindicato: yes(row.afiliado_sindicato),
      pct_sindicato: num(row.pct_sindicato),
      pct_aporte_cct: num(row.pct_aporte_cct),
      regimen_contrib: String(row.regimen_contrib || 'GENERAL_20_40').toUpperCase(),
      pct_art: num(row.pct_art),
      art_fijo: num(row.art_fijo),
      seguro_vida: num(row.seguro_vida),
      // Pisos de convenio (opcionales: vacío = Dato faltante, no se controla el piso)
      basico_cct: numOrNull(row.basico_cct),
      pct_antig_cct: numOrNull(row.pct_antig_cct),
      pct_presentismo_cct: numOrNull(row.pct_presentismo_cct),
      // Mejoras pactadas sobre la ley (vacío = mínimo legal)
      recargo_he50: num(row.recargo_he50, 50),
      recargo_he100: num(row.recargo_he100, 100),
      dias_vac_pactados: num(row.dias_vac_pactados, 0),
    };
  }
  function numOrNull(v) { if (v == null || String(v).trim() === '') return null; const n = num(v, NaN); return isFinite(n) ? n : null; }

  /* ---------------------------------------------------------------
   * Jerarquía: acuerdo individual vs. piso legal / convencional.
   * Prevalece lo pactado si es igual o más favorable (arts. 8 y 9 LCT;
   * art. 959 CCyC). Si es inferior, la cláusula es nula y se sustituye
   * por el mínimo (arts. 7, 12 y 13 LCT).
   * ------------------------------------------------------------- */
  function jerarquia(concepto, pactado, minimo, fuenteMin, fmt) {
    if (minimo == null) {
      return { aplicado: pactado, fuente: 'ACUERDO', estado: 'SIN_PISO',
        texto: `Se aplica lo pactado (${fmt(pactado)}). Dato faltante: no se cargó el mínimo de ${fuenteMin}; no se puede verificar el piso.` };
    }
    if (pactado >= minimo - 1e-9) {
      return { aplicado: pactado, fuente: pactado > minimo + 1e-9 ? 'ACUERDO' : 'ACUERDO=' + fuenteMin, estado: 'OK',
        texto: pactado > minimo + 1e-9
          ? `Pactado ${fmt(pactado)} ≥ mínimo ${fuenteMin} ${fmt(minimo)}: prevalece el acuerdo individual por ser más favorable (arts. 8 y 9 LCT; art. 959 CCyC).`
          : `Pactado ${fmt(pactado)} = mínimo ${fuenteMin}: se aplica ese valor.` };
    }
    return { aplicado: minimo, fuente: fuenteMin, estado: 'INFERIOR',
      texto: `Pactado ${fmt(pactado)} < mínimo ${fuenteMin} ${fmt(minimo)}: la cláusula es nula y se sustituye por el mínimo (arts. 7, 12 y 13 LCT).`,
      alerta: `${concepto}: el acuerdo individual (${fmt(pactado)}) es inferior al mínimo de ${fuenteMin} (${fmt(minimo)}); se recalculó con el mínimo (arts. 7, 12 y 13 LCT).` };
  }
  function diasVacLegales(anios) { return anios < 5 ? 14 : anios < 10 ? 21 : anios < 20 ? 28 : 35; }

  /* Elige la versión del maestro vigente para el período (columna periodo_desde opcional) */
  function pickEmployeeVersion(versions, periodo) {
    const sorted = [...versions].sort((a, b) => (a.periodo_desde || '0000-00').localeCompare(b.periodo_desde || '0000-00'));
    const ok = sorted.filter((v) => !v.periodo_desde || v.periodo_desde <= periodo);
    return ok.pop() || null;
  }

  const money = (x) => (x < 0 ? '-' : '') + '$ ' + Math.abs(x).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pct = (x) => x.toLocaleString('es-AR', { maximumFractionDigits: 4 }) + '%';

  /* ---------------------------------------------------------------
   * Recalcula un empleado en un período.
   *  emp:      empleado normalizado
   *  payroll:  { lines: { KEY: {cantidad, importe} } } del archivo de nómina
   *  ctx:      { params, history: [{periodo, remSac}] (mismo semestre, previos) }
   * Devuelve { concepts: {KEY: {calc, steps, notes, input}}, meta }
   * ------------------------------------------------------------- */
  function computeEmployee(emp, payroll, periodo, ctx) {
    const P = ctx.params;
    const C = P.criterios;
    const L = (payroll && payroll.lines) || {};
    const q = (k) => num(L[k] && L[k].cantidad);
    const has = (k) => !!L[k];
    const out = {};
    const meta = { supuestos: [], alertas: [], alertasLegales: [] };
    const { start, end, m } = periodBounds(periodo);
    const J = emp.jornada_pct / 100;

    const add = (key, calc, steps, extra = {}) => { out[key] = { key, calc: r2(calc), steps, ...extra }; return r2(calc); };

    // Días trabajados del mes (ingreso / egreso en el período) — base 30
    let diasMes = 30;
    const ini = emp.fecha_ingreso && emp.fecha_ingreso > start ? emp.fecha_ingreso : start;
    const fin = emp.fecha_egreso && emp.fecha_egreso < end ? emp.fecha_egreso : end;
    const prorrateado = ini > start || fin < end;
    if (prorrateado) diasMes = Math.min(30, Math.max(0, dayDiff(ini, fin)));
    const fDias = diasMes / 30;

    const jer = (j) => { if (j.alerta) meta.alertasLegales.push(j.alerta); return j; };
    const jStep = (j) => ({ label: 'Jerarquía normativa', formula: j.texto, value: j.fuente.startsWith('ACUERDO') ? 'Acuerdo' : j.fuente });

    // ---- BÁSICO (acuerdo vs. básico de convenio de la categoría)
    const jB = jer(jerarquia('Básico', emp.basico, emp.basico_cct, 'CCT', money));
    const basicoMensual = jB.aplicado * J;
    const steps_b = [
      { label: 'Básico pactado (jornada completa)', formula: 'Maestro de condiciones pactadas', value: money(emp.basico) },
      { label: 'Básico de convenio de la categoría', formula: emp.basico_cct == null ? 'No cargado (Dato faltante)' : 'Escala CCT', value: emp.basico_cct == null ? '—' : money(emp.basico_cct) },
      jStep(jB),
      { label: 'Jornada', formula: `${money(jB.aplicado)} × ${pct(emp.jornada_pct)}`, value: money(basicoMensual) },
    ];
    if (prorrateado) steps_b.push({ label: 'Días trabajados en el mes', formula: `${money(basicoMensual)} / 30 × ${diasMes} días (${fmtDate(ini)} a ${fmtDate(fin)})`, value: money(basicoMensual * fDias) });
    const BASICO = add('BASICO', basicoMensual * fDias, steps_b, { jerarquia: jB });

    // ---- ANTIGÜEDAD (% pactado vs. % del CCT)
    const anios = fullYears(emp.fecha_ingreso, end);
    const adicMensual = emp.adicional_fijo * J;
    const jA = jer(jerarquia('Antigüedad', emp.pct_antig_anual, emp.pct_antig_cct, 'CCT', pct));
    const pctA = jA.aplicado;
    const baseAntigMensual = emp.base_antig === 'BASICO_ADIC' ? basicoMensual + adicMensual : basicoMensual;
    const antigMensual = baseAntigMensual * pctA / 100 * anios;
    const ANTIG = add('ANTIG', antigMensual * fDias, [
      { label: 'Fecha de ingreso', formula: fmtDate(emp.fecha_ingreso), value: '' },
      { label: 'Años completos al cierre del período', formula: `al ${fmtDate(end)}`, value: `${anios} años` },
      jStep(jA),
      { label: 'Base de cálculo', formula: emp.base_antig === 'BASICO_ADIC' ? 'Básico + adicional pactado' : 'Básico mensual', value: money(baseAntigMensual) },
      { label: 'Antigüedad', formula: `${money(baseAntigMensual)} × ${pct(pctA)} × ${anios} años${prorrateado ? ` × ${diasMes}/30` : ''}`, value: money(antigMensual * fDias) },
    ], { hintData: { baseAntig: baseAntigMensual * fDias, pctA, anios }, jerarquia: jA });

    // ---- ADICIONAL PACTADO (mejora individual: obliga mientras no se modifique — art. 959 CCyC)
    const ADIC = add('ADIC_FIJO', adicMensual * fDias, [
      { label: 'Adicional pactado × jornada', formula: `${money(emp.adicional_fijo)} × ${pct(emp.jornada_pct)}${prorrateado ? ` × ${diasMes}/30` : ''}`, value: money(adicMensual * fDias) },
      { label: 'Jerarquía normativa', formula: 'Mejora individual sobre el CCT: rige mientras no se modifique por acuerdo válido (art. 959 CCyC; art. 12 LCT según Ley 27.802).', value: 'Acuerdo' },
    ], { jerarquia: { fuente: 'ACUERDO', estado: 'OK' } });

    // ---- INASISTENCIAS (cantidad de días informada en la nómina)
    const diasInas = q('INASIST');
    const baseDia = (basicoMensual + antigMensual + adicMensual) / 30;
    const INASIST = add('INASIST', -baseDia * diasInas, [
      { label: 'Días de inasistencia injustificada', formula: 'Cantidad informada en la nómina', value: `${diasInas} días` },
      { label: 'Valor día', formula: `(Básico ${money(basicoMensual)} + Antig. ${money(antigMensual)} + Adic. ${money(adicMensual)}) / 30`, value: money(baseDia) },
      { label: 'Descuento', formula: `-${money(baseDia)} × ${diasInas}`, value: money(-baseDia * diasInas) },
    ]);

    // ---- PRESENTISMO (% pactado vs. % del CCT; pérdida según inasistencias toleradas)
    const jP = jer(jerarquia('Presentismo', emp.pct_presentismo, emp.pct_presentismo_cct, 'CCT', pct));
    const pctP = jP.aplicado;
    const toleradas = num(C.inasistenciasToleradas, 0);
    const basePres = BASICO + ANTIG + ADIC;
    const pierde = C.perdidaPresentismoPorInasistencia && diasInas > toleradas;
    const PRESENT = add('PRESENT', pierde ? 0 : basePres * pctP / 100, [
      { label: 'Base', formula: `Básico ${money(BASICO)} + Antig. ${money(ANTIG)} + Adic. ${money(ADIC)}`, value: money(basePres) },
      jStep(jP),
      pierde
        ? { label: 'Inasistencias injustificadas en el mes', formula: `${diasInas} día(s) > ${toleradas} tolerada(s) por el CCT → se pierde el presentismo`, value: money(0) }
        : { label: 'Presentismo', formula: `${money(basePres)} × ${pct(pctP)}`, value: money(basePres * pctP / 100) },
    ], { jerarquia: jP });

    // ---- VALOR HORA y HORAS EXTRA (recargo pactado vs. mínimo art. 201 LCT)
    const presMensual = pierde ? 0 : (basicoMensual + antigMensual + adicMensual) * pctP / 100;
    const baseHora = basicoMensual + antigMensual + adicMensual + (C.presentismoEnBaseHoras ? presMensual : 0);
    const vh = baseHora / emp.divisor_hora;
    const stepsVH = [
      { label: 'Remuneración mensual base', formula: `Básico + Antig. + Adic.${C.presentismoEnBaseHoras ? ' + Presentismo' : ''} (mes completo)`, value: money(baseHora) },
      { label: 'Valor hora', formula: `${money(baseHora)} / ${emp.divisor_hora} hs (divisor de la jornada pactada)`, value: money(vh) },
    ];
    const h50 = q('HE50'), h100 = q('HE100');
    const j50 = jer(jerarquia('Recargo horas extra 50%', emp.recargo_he50, 50, 'LEY (art. 201 LCT)', pct));
    const j100 = jer(jerarquia('Recargo horas extra 100%', emp.recargo_he100, 100, 'LEY (art. 201 LCT)', pct));
    const f50 = 1 + j50.aplicado / 100, f100 = 1 + j100.aplicado / 100;
    const fx = (f) => f.toLocaleString('es-AR', { maximumFractionDigits: 4 });
    const HE50 = add('HE50', vh * f50 * h50, [...stepsVH, jStep(j50), { label: 'Horas extra al 50%', formula: `${money(vh)} × ${fx(f50)} × ${h50} hs`, value: money(vh * f50 * h50) }], { hintData: { baseHora, factor: f50, horas: h50 }, jerarquia: j50 });
    const HE100 = add('HE100', vh * f100 * h100, [...stepsVH, jStep(j100), { label: 'Horas extra al 100%', formula: `${money(vh)} × ${fx(f100)} × ${h100} hs`, value: money(vh * f100 * h100) }], { hintData: { baseHora, factor: f100, horas: h100 }, jerarquia: j100 });
    if (h50 + h100 > 30) meta.alertasLegales.push(`Horas extra: ${h50 + h100} h en el mes superan el límite de 30 h mensuales (Dec. 484/2000), salvo autorización. Verificar si existe banco de horas pactado por escrito (art. 197 bis LCT, Ley 27.802).`);

    // ---- PLUS VACACIONAL (días informados; control contra art. 150 LCT o lo pactado)
    const diasVac = q('PLUS_VAC');
    const plusDia = baseHora / 25 - baseHora / 30;
    const aniosVac = fullYears(emp.fecha_ingreso, new Date(end.getFullYear(), 11, 31));
    const diasLey = diasVacLegales(aniosVac);
    const jV = jerarquia('Días de vacaciones', emp.dias_vac_pactados || diasLey, diasLey, 'LEY (art. 150 LCT)', (x) => `${x} días`);
    if (emp.dias_vac_pactados && emp.dias_vac_pactados < diasLey) meta.alertasLegales.push(jV.alerta);
    if (diasVac > jV.aplicado) meta.alertasLegales.push(`Vacaciones: se informaron ${diasVac} días en el mes y corresponden ${jV.aplicado} en el año (art. 150 LCT / acuerdo). Verificar saldo o días no gozados.`);
    const PLUS_VAC = add('PLUS_VAC', plusDia * diasVac, [
      { label: 'Vacaciones anuales que corresponden', formula: `${aniosVac} años de antigüedad al 31/12 → ${diasLey} días corridos (art. 150 LCT)${emp.dias_vac_pactados ? `; pactados ${emp.dias_vac_pactados}` : ''}`, value: `${jV.aplicado} días` },
      { label: 'Días de vacaciones gozados en el mes', formula: 'Cantidad informada en la nómina', value: `${diasVac} días` },
      { label: 'Plus por día', formula: `${money(baseHora)} / 25 − ${money(baseHora)} / 30 (art. 155 LCT)`, value: money(plusDia) },
      { label: 'Plus vacacional', formula: `${money(plusDia)} × ${diasVac}`, value: money(plusDia * diasVac) },
    ], { jerarquia: jV });

    const remSinSac = BASICO + ANTIG + ADIC + PRESENT + HE50 + HE100 + PLUS_VAC + INASIST;
    const remHabitual = BASICO + ANTIG + ADIC + PRESENT + INASIST + (C.heEnBaseSac ? HE50 + HE100 : 0);

    // ---- SAC (junio/diciembre o si la nómina lo informa)
    let SAC = 0;
    if (m === 6 || m === 12 || has('SAC')) {
      const semStart = new Date(end.getFullYear(), m <= 6 ? 0 : 6, 1);
      const semEnd = new Date(end.getFullYear(), m <= 6 ? 5 : 11, m <= 6 ? 30 : 31);
      const cierre = emp.fecha_egreso && emp.fecha_egreso < end ? emp.fecha_egreso : end;
      const desde = emp.fecha_ingreso && emp.fecha_ingreso > semStart ? emp.fecha_ingreso : semStart;
      const diasSem = dayDiff(semStart, semEnd);
      const diasTrab = Math.max(0, dayDiff(desde, cierre));
      const prop = Math.min(1, diasTrab / diasSem);
      const hist = (ctx.history || []).filter((h) => h.periodo >= normPeriodo(semStart) && h.periodo < periodo);
      const candidatos = [...hist.map((h) => ({ periodo: h.periodo, rem: h.remHabitual })), { periodo, rem: remHabitual }];
      const mejor = candidatos.reduce((a, b) => (b.rem > a.rem ? b : a));
      const mesesSem = m <= 6 ? m : m - 6;
      if (candidatos.length < mesesSem) meta.supuestos.push(`SAC: solo se cargaron ${candidatos.length} de ${mesesSem} períodos del semestre; la mejor remuneración se determina sobre los períodos disponibles.`);
      SAC = add('SAC', mejor.rem * 0.5 * prop, [
        { label: 'Remuneraciones normales y habituales del semestre', formula: candidatos.map((c) => `${c.periodo}: ${money(c.rem)}`).join(' · '), value: '' },
        { label: 'Mejor remuneración mensual', formula: `Período ${mejor.periodo}`, value: money(mejor.rem) },
        { label: 'Proporción trabajada', formula: `${diasTrab} / ${diasSem} días del semestre`, value: (prop * 100).toFixed(2) + '%' },
        { label: 'SAC', formula: `${money(mejor.rem)} × 50% × ${(prop * 100).toFixed(2)}%`, value: money(mejor.rem * 0.5 * prop) },
      ], { hintData: { candidatos, prop } });
    }

    const TOT_REM = add('TOT_REM', remSinSac + SAC, [
      { label: 'Suma de conceptos remunerativos recalculados', formula: `Básico ${money(BASICO)} + Antig. ${money(ANTIG)} + Adic. ${money(ADIC)} + Present. ${money(PRESENT)} + HE ${money(HE50 + HE100)} + Plus vac. ${money(PLUS_VAC)} + Inasist. ${money(INASIST)} + SAC ${money(SAC)}`, value: money(remSinSac + SAC) },
    ]);

    // ---- NO REMUNERATIVO
    const NOREM = add('NOREM_FIJO', emp.no_rem_fijo * J * fDias, [
      { label: 'Suma no remunerativa pactada × jornada', formula: `${money(emp.no_rem_fijo)} × ${pct(emp.jornada_pct)}${prorrateado ? ` × ${diasMes}/30` : ''}`, value: money(emp.no_rem_fijo * J * fDias) },
    ]);
    if (NOREM) out.NOREM_FIJO.obs = ['Riesgo de recalificación: la CSJN reconoció carácter remuneratorio a sumas pactadas o dispuestas como no remunerativas ("Pérez c/ Disco", 2009; "González c/ Polimat", 2010; "Díaz c/ Cervecería y Maltería Quilmes", 2013). Contingencia: aportes, contribuciones e incidencia en SAC, vacaciones e indemnizaciones.'];
    const TOT_NOREM = add('TOT_NOREM', NOREM, [{ label: 'Suma de conceptos no remunerativos', formula: '', value: money(NOREM) }]);

    // ---- BASES IMPONIBLES
    const tope = topeFor(P, periodo);
    if (!tope.exacto) meta.alertas.push(`Dato faltante: no hay tope cargado para ${periodo}; se usó el de ${tope.periodo}.`);
    const topeMes = tope.max;
    const topeSac = C.sacTopeSeparado ? tope.max * 0.5 : 0;
    let baseAportes, stepsBase;
    if (C.sacTopeSeparado && SAC) {
      const b1 = Math.min(remSinSac, topeMes), b2 = Math.min(SAC, topeSac);
      baseAportes = b1 + b2;
      stepsBase = [
        { label: 'Tope máximo del período', formula: `${tope.fuente} (${tope.periodo})`, value: money(topeMes) },
        { label: 'Base mensual', formula: `mín(Rem. sin SAC ${money(remSinSac)}; tope ${money(topeMes)})`, value: money(b1) },
        { label: 'Base SAC', formula: `mín(SAC ${money(SAC)}; 50% del tope ${money(topeSac)})`, value: money(b2) },
        { label: 'Base imponible para aportes', formula: '', value: money(baseAportes) },
      ];
    } else {
      baseAportes = Math.min(TOT_REM, topeMes);
      stepsBase = [
        { label: 'Tope máximo del período', formula: `${tope.fuente} (${tope.periodo})`, value: money(topeMes) },
        { label: 'Base imponible para aportes', formula: `mín(Total rem. ${money(TOT_REM)}; tope ${money(topeMes)})`, value: money(baseAportes) },
      ];
    }
    const topeAplicado = TOT_REM > baseAportes + 0.005;

    const A = P.aportes;
    const JUB = add('JUB', baseAportes * A.jubilacion / 100, [...stepsBase, { label: 'Jubilación', formula: `${money(baseAportes)} × ${pct(A.jubilacion)}`, value: money(baseAportes * A.jubilacion / 100) }], { hintData: { rem: TOT_REM, base: baseAportes, rate: A.jubilacion, topeAplicado } });
    const PAMI = add('PAMI', baseAportes * A.pami / 100, [...stepsBase, { label: 'INSSJP', formula: `${money(baseAportes)} × ${pct(A.pami)}`, value: money(baseAportes * A.pami / 100) }], { hintData: { rem: TOT_REM, base: baseAportes, rate: A.pami, topeAplicado } });
    const baseOS = baseAportes + (C.osSobreNoRem ? NOREM : 0);
    const OS = add('OS', baseOS * A.obraSocial / 100, [...stepsBase,
      ...(C.osSobreNoRem ? [{ label: 'Más no remunerativo (criterio: OS sobre no rem.)', formula: `${money(baseAportes)} + ${money(NOREM)}`, value: money(baseOS) }] : []),
      { label: 'Obra social', formula: `${money(baseOS)} × ${pct(A.obraSocial)}`, value: money(baseOS * A.obraSocial / 100) }], { hintData: { rem: TOT_REM, base: baseOS, rate: A.obraSocial, topeAplicado } });

    const baseSind = TOT_REM + (C.sindicatoSobreNoRem ? NOREM : 0);
    const SIND = add('SIND', emp.afiliado_sindicato ? baseSind * emp.pct_sindicato / 100 : 0, emp.afiliado_sindicato
      ? [{ label: 'Base (sin tope)', formula: `Rem. ${money(TOT_REM)}${C.sindicatoSobreNoRem ? ` + No rem. ${money(NOREM)}` : ''}`, value: money(baseSind) },
         { label: 'Cuota sindical', formula: `${money(baseSind)} × ${pct(emp.pct_sindicato)}`, value: money(baseSind * emp.pct_sindicato / 100) }]
      : [{ label: 'Empleado no afiliado', formula: 'Maestro: afiliado_sindicato = N', value: money(0) }]);
    if (emp.pct_aporte_cct > 2) meta.alertasLegales.push(`Aporte convencional ${emp.pct_aporte_cct}% supera el tope del 2% de las contribuciones solidarias (Ley 14.250 art. 9, texto Ley 27.802 — verificar). La cuota de afiliación no integra el tope.`);
    const APORTE_CCT = add('APORTE_CCT', baseSind * emp.pct_aporte_cct / 100, [
      { label: 'Base', formula: `Rem. ${money(TOT_REM)}${C.sindicatoSobreNoRem ? ` + No rem. ${money(NOREM)}` : ''}`, value: money(baseSind) },
      { label: 'Aporte convencional', formula: `${money(baseSind)} × ${pct(emp.pct_aporte_cct)}`, value: money(baseSind * emp.pct_aporte_cct / 100) },
    ]);

    // No recalculados: se toman de la nómina
    const GAN = num(L.GANANCIAS && L.GANANCIAS.importe);
    add('GANANCIAS', Math.abs(GAN), [{ label: 'No recalculado en v0.1', formula: 'Requiere F.572 web (SIRADIG), acumulados y escala vigente. Se toma el importe de la nómina.', value: money(Math.abs(GAN)) }], { informativo: true });
    const OTR = num(L.OTRAS_DED && L.OTRAS_DED.importe);
    add('OTRAS_DED', Math.abs(OTR), [{ label: 'No recalculado', formula: 'Se toma el importe de la nómina (embargos, préstamos, anticipos).', value: money(Math.abs(OTR)) }], { informativo: true });

    const TOT_DED = add('TOT_DED', JUB + PAMI + OS + SIND + APORTE_CCT + Math.abs(GAN) + Math.abs(OTR), [
      { label: 'Suma de deducciones', formula: `Jub. ${money(JUB)} + INSSJP ${money(PAMI)} + OS ${money(OS)} + Sind. ${money(SIND)} + CCT ${money(APORTE_CCT)} + Ganancias ${money(Math.abs(GAN))} + Otras ${money(Math.abs(OTR))}`, value: money(JUB + PAMI + OS + SIND + APORTE_CCT + Math.abs(GAN) + Math.abs(OTR)) },
    ]);
    add('NETO', TOT_REM + TOT_NOREM - TOT_DED, [
      { label: 'Neto', formula: `Rem. ${money(TOT_REM)} + No rem. ${money(TOT_NOREM)} − Deducciones ${money(TOT_DED)}`, value: money(TOT_REM + TOT_NOREM - TOT_DED) },
    ]);

    // ---- CONTRIBUCIONES PATRONALES
    const reg = P.contribuciones.regimenes[emp.regimen_contrib] || P.contribuciones.regimenes.GENERAL_20_40;
    if (!P.contribuciones.regimenes[emp.regimen_contrib]) meta.alertas.push(`Régimen de contribuciones "${emp.regimen_contrib}" no reconocido; se usó GENERAL_20_40.`);
    const detr = P.contribuciones.detraccion * J * (SAC ? 1.5 : 1);
    const baseCont = P.contribuciones.aplicarTopeMax ? Math.min(TOT_REM, topeMes + (SAC ? topeSac : 0)) : TOT_REM;
    const baseSS = Math.max(0, baseCont - detr);
    add('CONT_SS', baseSS * reg.pct / 100, [
      { label: 'Régimen', formula: `${reg.label} — ${reg.ref}`, value: pct(reg.pct) },
      { label: 'Remuneración imponible', formula: P.contribuciones.aplicarTopeMax ? 'Con tope máximo' : 'Sin tope máximo', value: money(baseCont) },
      { label: 'Detracción', formula: `${money(P.contribuciones.detraccion)} × jornada ${pct(emp.jornada_pct)}${SAC ? ' × 1,5 (incluye 50% por SAC)' : ''}`, value: money(-detr) },
      { label: 'Contribuciones', formula: `${money(baseSS)} × ${pct(reg.pct)}`, value: money(baseSS * reg.pct / 100) },
    ], { hintData: { regs: P.contribuciones.regimenes, pct: reg.pct, reg: emp.regimen_contrib, baseSS, baseCont } });
    add('CONT_OS', baseCont * P.contribuciones.obraSocial / 100, [
      { label: 'Contribución obra social', formula: `${money(baseCont)} × ${pct(P.contribuciones.obraSocial)}`, value: money(baseCont * P.contribuciones.obraSocial / 100) },
    ]);
    add('ART', TOT_REM * emp.pct_art / 100 + emp.art_fijo, [
      { label: 'ART', formula: `${money(TOT_REM)} × ${pct(emp.pct_art)} + fijo ${money(emp.art_fijo)}`, value: money(TOT_REM * emp.pct_art / 100 + emp.art_fijo) },
    ]);
    add('SVO', emp.seguro_vida, [{ label: 'Prima fija por empleado', formula: 'Maestro de empleados', value: money(emp.seguro_vida) }]);

    meta.remSinSac = remSinSac;
    meta.remHabitual = remHabitual;
    meta.tope = tope;
    meta.anios = anios;
    meta.diasMes = diasMes;
    return { concepts: out, meta };
  }

  /* ---------------------------------------------------------------
   * Pistas: hipótesis sobre la causa de la diferencia
   * ------------------------------------------------------------- */
  function hints(key, c, nomina, params) {
    const H = c.hintData || {};
    const out = [];
    const near = (a, b) => Math.abs(a - b) <= Math.max(params.tolerancia, 1);
    if (key === 'ANTIG' && H.baseAntig > 0 && H.pctA > 0) {
      const implied = nomina / (H.baseAntig * H.pctA / 100);
      if (Math.abs(implied - Math.round(implied)) < 0.02 && Math.round(implied) !== H.anios) out.push(`La nómina equivale a ${Math.round(implied)} años de antigüedad; corresponden ${H.anios} años al cierre del período.`);
    }
    if (['JUB', 'PAMI', 'OS'].includes(key) && H.topeAplicado && near(nomina, H.rem * H.rate / 100)) out.push('La nómina calculó el aporte sobre la remuneración total sin aplicar el tope máximo de la base imponible.');
    if ((key === 'HE50' || key === 'HE100') && nomina > 0 && H.horas > 0) {
      const div = H.baseHora * H.factor * H.horas / nomina;
      if (Math.abs(div - Math.round(div)) < 0.5) out.push(`La nómina equivale a un divisor de ≈${Math.round(div)} horas (pactado: ver maestro).`);
    }
    if (key === 'PRESENT' && c.calc === 0 && nomina > 0) out.push('Se liquidó presentismo pese a registrarse inasistencias injustificadas en el período.');
    if (key === 'SAC' && H.candidatos && nomina > 0) {
      const base = nomina / 0.5 / (H.prop || 1);
      const match = H.candidatos.find((x) => near(x.rem, base));
      if (H.prop < 1 && near(nomina, c.calc / H.prop)) out.push(`La nómina no proporcionó el SAC al tiempo trabajado en el semestre (corresponde ${(H.prop * 100).toFixed(2)}%).`);
      else if (match) out.push(`La nómina tomó como base la remuneración de ${match.periodo} (${money(match.rem)}), que no es la mejor del semestre.`);
      else out.push(`La nómina implica una base de ${money(base)}; verificar conceptos incluidos en la remuneración normal y habitual.`);
    }
    if (key === 'CONT_SS' && H.regs) {
      for (const [k, v] of Object.entries(H.regs)) if (v.pct !== H.pct && near(nomina, H.baseSS * v.pct / 100)) out.push(`La nómina aplicó la alícuota ${v.pct}% (${k}) en lugar de ${H.pct}% (${H.reg}).`);
      if (!out.length && near(nomina, H.baseCont * H.pct / 100)) out.push('La nómina no aplicó la detracción sobre la base de contribuciones.');
    }
    if (c.jerarquia && c.jerarquia.estado === 'INFERIOR') out.push('El acuerdo individual está por debajo del mínimo legal o convencional. Si la nómina aplicó lo pactado, la cláusula es nula y corresponde el mínimo (arts. 7, 12 y 13 LCT).');
    if (nomina === 0 && c.calc !== 0) out.push('El concepto no figura en la nómina, pero según las condiciones pactadas corresponde liquidarlo.');
    return out;
  }

  /* ---------------------------------------------------------------
   * Compara recálculo vs nómina
   * ------------------------------------------------------------- */
  function compare(result, payroll, params) {
    const L = (payroll && payroll.lines) || {};
    const rows = [];
    for (const key of Object.keys(CONCEPTS)) {
      const c = result.concepts[key];
      if (!c) continue;
      const def = CONCEPTS[key];
      const inPayroll = !!L[key];
      let nom = inPayroll ? num(L[key].importe) : 0;
      if (DEDUCTION_KEYS.has(key)) nom = Math.abs(nom);
      if (key === 'INASIST') nom = -Math.abs(nom);
      nom = r2(nom);
      const dif = r2(nom - c.calc);
      let status;
      if (NOT_RECALC.has(key)) status = inPayroll ? 'INFO' : 'NA';
      else if (!inPayroll && Math.abs(c.calc) < 0.005) status = 'NA';
      else if (!inPayroll && (def.section === 'EMP' || def.section === 'TOT')) status = 'NO_INF';
      else if (Math.abs(dif) <= params.tolerancia) status = 'OK';
      else status = 'DIF';
      if (status === 'NA') continue;
      rows.push({
        key, label: def.label, section: def.section, ref: def.ref,
        cantidad: inPayroll ? L[key].cantidad : null,
        codigo: inPayroll ? L[key].codigo : null,
        nomina: inPayroll ? nom : null, calc: c.calc, dif: inPayroll ? dif : r2(-c.calc), status,
        steps: c.steps, hints: status === 'DIF' ? hints(key, c, nom, params) : [],
        jerarquia: c.jerarquia || null, obs: c.obs || [],
      });
    }
    addCascadeHints(rows, params);
    return rows;
  }

  /* Diferencias derivadas: un concepto que se calcula sobre otro con diferencia */
  const REM_KEYS = ['BASICO', 'ANTIG', 'ADIC_FIJO', 'PRESENT', 'HE50', 'HE100', 'PLUS_VAC', 'INASIST', 'SAC'];
  const DEPS = {
    ANTIG: ['BASICO', 'ADIC_FIJO'],
    PRESENT: ['BASICO', 'ANTIG', 'ADIC_FIJO'],
    HE50: ['BASICO', 'ANTIG', 'ADIC_FIJO', 'PRESENT'], HE100: ['BASICO', 'ANTIG', 'ADIC_FIJO', 'PRESENT'], PLUS_VAC: ['BASICO', 'ANTIG', 'ADIC_FIJO', 'PRESENT'],
    INASIST: ['BASICO', 'ANTIG', 'ADIC_FIJO'], SAC: ['BASICO', 'ANTIG', 'ADIC_FIJO', 'PRESENT', 'HE50', 'HE100'],
    JUB: ['TOT_REM'], PAMI: ['TOT_REM'], OS: ['TOT_REM'], SIND: ['TOT_REM', 'TOT_NOREM'], APORTE_CCT: ['TOT_REM', 'TOT_NOREM'],
    CONT_SS: ['TOT_REM'], CONT_OS: ['TOT_REM'], ART: ['TOT_REM'],
  };
  const SUMS = { TOT_REM: REM_KEYS, TOT_NOREM: ['NOREM_FIJO'], TOT_DED: [...DEDUCTION_KEYS], NETO: ['TOT_REM', 'TOT_NOREM', 'TOT_DED'] };
  function addCascadeHints(rows, params) {
    const by = Object.fromEntries(rows.map((r) => [r.key, r]));
    const isDif = (k) => by[k] && by[k].status === 'DIF';
    for (const r of rows) {
      if (r.status !== 'DIF') continue;
      if (SUMS[r.key]) {
        const comps = SUMS[r.key].filter(isDif);
        if (!comps.length) { r.hints.push('Los conceptos que lo componen coinciden: revisar la suma del sistema o conceptos no mapeados.'); continue; }
        const sign = (k) => (r.key === 'NETO' && k === 'TOT_DED' ? -1 : 1);
        const explained = r2(comps.reduce((a, k) => a + sign(k) * by[k].dif, 0));
        const names = comps.map((k) => by[k].label).join(', ');
        const full = Math.abs(explained - r.dif) <= params.tolerancia;
        r.derived = full;
        r.hints.push(full
          ? `Diferencia arrastrada: se explica íntegramente por ${names}.`
          : `Diferencia parcialmente explicada por ${names} (${money(explained)}); el resto (${money(r2(r.dif - explained))}) requiere revisión.`);
      } else if (DEPS[r.key]) {
        const src = DEPS[r.key].filter(isDif);
        if (src.length) r.derived = true;
        if (src.length) r.hints.unshift(`Diferencia derivada: el concepto se calcula sobre ${src.map((k) => by[k].label).join(', ')}, que tiene diferencia. Corregido el origen, debería ajustarse.`);
      }
    }
  }

  return { DEFAULT_PARAMS, CONCEPTS, computeEmployee, compare, normalizeEmployee, pickEmployeeVersion, normPeriodo, parseDate, money, r2, topeFor };
});
