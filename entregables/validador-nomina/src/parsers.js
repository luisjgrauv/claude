/* =====================================================================
 * Lectura de archivos (Excel / CSV / PDF), anonimización y mapeo de conceptos
 * Requiere en navegador: XLSX (SheetJS) y pdfjsLib (PDF.js). Engine.
 * ===================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else root.Parsers = factory(root.Engine);
})(typeof self !== 'undefined' ? self : this, function (Engine) {
  'use strict';

  const strip = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '');
  const normText = (s) => strip(s).toUpperCase().replace(/[^A-Z0-9%]+/g, ' ').trim();
  const normHeader = (s) => strip(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

  /* Columnas con datos personales: se descartan al leer y nunca se muestran */
  const SENSITIVE = /(nombre|apellido|cuil|cuit|dni|documento|domicilio|direccion|email|mail|cbu|telefono|celular|nacimiento)/;

  const HEADER_ALIASES = {
    legajo: ['legajo', 'nro_legajo', 'n_legajo', 'numero_legajo', 'numero_empleado', 'nro_empleado', 'id_empleado', 'codigo_empleado', 'cod_empleado'],
    periodo: ['periodo', 'mes', 'periodo_liquidacion', 'mes_liquidacion'],
    codigo: ['codigo', 'cod', 'cod_concepto', 'codigo_concepto', 'concepto_codigo'],
    concepto: ['concepto', 'descripcion', 'detalle', 'concepto_descripcion', 'descripcion_concepto'],
    cantidad: ['cantidad', 'cant', 'unidades', 'dias_horas'],
    importe: ['importe', 'monto', 'valor', 'total'],
  };

  /* Sinónimos por concepto interno (texto normalizado) */
  const SYNONYMS = {
    BASICO: ['BASICO', 'SUELDO BASICO', 'SUELDO', 'SUELDO MENSUAL', 'HABER BASICO'],
    ANTIG: ['ANTIGUEDAD', 'ADICIONAL ANTIGUEDAD', 'ADIC ANTIGUEDAD'],
    ADIC_FIJO: ['ADICIONAL PACTADO', 'ADICIONAL FIJO', 'ADIC PACTADO', 'ADIC FIJO', 'ADICIONAL'],
    PRESENT: ['PRESENTISMO', 'ADICIONAL PRESENTISMO', 'ASISTENCIA', 'PREMIO ASISTENCIA'],
    HE50: ['HE50', 'HE 50', 'HORAS EXTRA 50', 'HORAS EXTRAS 50', 'HORAS EXTRA 50%', 'HORAS EXTRAS 50%', 'HS EXTRA 50', 'HS EXTRAS 50', 'HS EXTRAS 50%', 'HS EXTRA 50%'],
    HE100: ['HE100', 'HE 100', 'HORAS EXTRA 100', 'HORAS EXTRAS 100', 'HORAS EXTRA 100%', 'HORAS EXTRAS 100%', 'HS EXTRA 100', 'HS EXTRAS 100', 'HS EXTRAS 100%', 'HS EXTRA 100%'],
    PLUS_VAC: ['PLUS VAC', 'PLUS VACACIONAL', 'PLUS VACACIONES', 'VACACIONES'],
    INASIST: ['INASIST', 'INASISTENCIA', 'INASISTENCIAS', 'DESCUENTO INASISTENCIAS', 'DESC INASISTENCIAS', 'AUSENCIAS INJUSTIFICADAS', 'FALTAS INJUSTIFICADAS'],
    SAC: ['SAC', 'S A C', 'AGUINALDO', 'SAC 1ER SEMESTRE', 'SAC 2DO SEMESTRE', 'SAC PROPORCIONAL', 'SUELDO ANUAL COMPLEMENTARIO'],
    NOREM_FIJO: ['NOREM FIJO', 'NO REMUNERATIVO', 'SUMA NO REMUNERATIVA', 'ACUERDO NO REMUNERATIVO', 'ASIGNACION NO REMUNERATIVA', 'SUMA FIJA NO REMUNERATIVA'],
    TOT_REM: ['TOT REM', 'TOTAL REMUNERATIVO', 'TOTAL HABERES REMUNERATIVOS', 'TOTAL HABERES C DESC', 'HABERES CON DESCUENTO', 'TOTAL HABERES CON DESCUENTO'],
    TOT_NOREM: ['TOT NOREM', 'TOTAL NO REMUNERATIVO', 'TOTAL HABERES S DESC', 'HABERES SIN DESCUENTO', 'TOTAL HABERES SIN DESCUENTO'],
    JUB: ['JUB', 'JUBILACION', 'APORTE JUBILATORIO', 'SIPA', 'LEY 24241', 'JUBILACION 11%'],
    PAMI: ['PAMI', 'LEY 19032', 'INSSJP', 'LEY 19032 3%', 'LEY 19 032'],
    OS: ['OS', 'OBRA SOCIAL', 'APORTE OBRA SOCIAL', 'LEY 23660', 'OBRA SOCIAL 3%'],
    SIND: ['SIND', 'CUOTA SINDICAL', 'SINDICATO', 'APORTE SINDICAL', 'AFILIACION SINDICAL'],
    APORTE_CCT: ['APORTE CCT', 'FAECYS', 'APORTE SOLIDARIO', 'APORTE CONVENCIONAL', 'CUOTA SOLIDARIA'],
    GANANCIAS: ['GANANCIAS', 'IMPUESTO A LAS GANANCIAS', 'RET GANANCIAS', 'RETENCION GANANCIAS', 'IMP GANANCIAS'],
    OTRAS_DED: ['OTRAS DED', 'OTRAS DEDUCCIONES', 'EMBARGO', 'ANTICIPO', 'ANTICIPO DE SUELDO', 'PRESTAMO', 'CUOTA PRESTAMO'],
    TOT_DED: ['TOT DED', 'TOTAL DEDUCCIONES', 'TOTAL DESCUENTOS', 'TOTAL RETENCIONES'],
    NETO: ['NETO', 'NETO A COBRAR', 'NETO A PAGAR', 'TOTAL NETO', 'SUELDO NETO'],
    CONT_SS: ['CONT SS', 'CONTRIBUCIONES SS', 'CONTRIBUCIONES PATRONALES', 'CONTRIBUCIONES SEGURIDAD SOCIAL', 'CONTRIB SEG SOCIAL'],
    CONT_OS: ['CONT OS', 'CONTRIBUCION OBRA SOCIAL', 'OS PATRONAL', 'OBRA SOCIAL PATRONAL', 'CONTRIB OBRA SOCIAL'],
    ART: ['ART', 'ASEGURADORA DE RIESGOS', 'ASEGURADORA RIESGOS DEL TRABAJO', 'ART PATRONAL'],
    SVO: ['SVO', 'SEGURO DE VIDA', 'SEGURO DE VIDA OBLIGATORIO', 'SEGURO VIDA OBLIGATORIO'],
  };
  const SYN_INDEX = []; // [{syn, key}] ordenado por longitud desc
  for (const [k, list] of Object.entries(SYNONYMS)) for (const s of list) SYN_INDEX.push({ syn: normText(s), key: k });
  SYN_INDEX.sort((a, b) => b.syn.length - a.syn.length);

  /* Mapea código/descripción → concepto interno. codeMap: {codigo|texto: KEY|'IGNORAR'} */
  function mapConcept(codigo, concepto, codeMap) {
    const c = String(codigo ?? '').trim();
    const t = normText(concepto);
    if (c && codeMap[c]) return codeMap[c] === 'IGNORAR' ? null : codeMap[c];
    if (t && codeMap['T:' + t]) return codeMap['T:' + t] === 'IGNORAR' ? null : codeMap['T:' + t];
    if (c && Engine.CONCEPTS[c.toUpperCase()]) return c.toUpperCase();
    if (!t) return null;
    const exact = SYN_INDEX.find((x) => x.syn === t);
    if (exact) return exact.key;
    const contains = SYN_INDEX.find((x) => x.syn.length >= 3 && new RegExp(`(^| )${x.syn.replace(/%/g, '\\%')}( |$)`).test(t));
    return contains ? contains.key : null;
  }

  /* Importes en formato AR (1.234,56) o internacional (1234.56) */
  function parseAmount(v) {
    if (v == null || v === '') return 0;
    if (typeof v === 'number') return v;
    let s = String(v).trim().replace(/\$|\s/g, '');
    let neg = false;
    if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
    if (/-$/.test(s)) { neg = true; s = s.slice(0, -1); }
    if (/^-/.test(s)) { neg = true; s = s.slice(1); }
    const lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
    if (lc > -1 && ld > -1) s = lc > ld ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (lc > -1) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    const n = parseFloat(s);
    return isFinite(n) ? (neg ? -n : n) : 0;
  }

  /* Normaliza encabezados, descarta columnas sensibles */
  function cleanRows(rows, dropped) {
    if (!rows.length) return [];
    const map = {};
    for (const h of Object.keys(rows[0])) {
      const n = normHeader(h);
      if (SENSITIVE.test(n)) { dropped.add(h); continue; }
      let canon = n;
      for (const [k, al] of Object.entries(HEADER_ALIASES)) if (al.includes(n)) canon = k;
      map[h] = canon;
    }
    return rows.map((r) => { const o = {}; for (const [h, c] of Object.entries(map)) o[c] = r[h]; return o; })
      .filter((r) => r.legajo != null && String(r.legajo).trim() !== '');
  }

  function periodFromName(name) {
    const s = String(name);
    let m = s.match(/(20\d{2})[-_ .]?(0[1-9]|1[0-2])(?!\d)/); if (m) return `${m[1]}-${m[2]}`;
    m = s.match(/(0[1-9]|1[0-2])[-_ .](20\d{2})/); if (m) return `${m[2]}-${m[1]}`;
    return null;
  }

  const MESES = { ENERO: 1, FEBRERO: 2, MARZO: 3, ABRIL: 4, MAYO: 5, JUNIO: 6, JULIO: 7, AGOSTO: 8, SEPTIEMBRE: 9, SETIEMBRE: 9, OCTUBRE: 10, NOVIEMBRE: 11, DICIEMBRE: 12 };

  /* ---------- Clasifica e interpreta filas tabulares ---------- */
  function detectKind(rows) {
    const cols = new Set(Object.keys(rows[0] || {}));
    if (cols.has('basico') && (cols.has('fecha_ingreso') || cols.has('pct_presentismo'))) return 'MAESTRO';
    if (cols.has('importe') && (cols.has('concepto') || cols.has('codigo'))) return 'NOMINA_LARGA';
    return 'NOMINA_ANCHA';
  }

  /* Devuelve [{periodo, legajo, codigo, concepto, cantidad, importe}] */
  function longFromRows(rows, kind, fileName, fallbackPeriod) {
    const per0 = periodFromName(fileName) || fallbackPeriod;
    const out = [];
    if (kind === 'NOMINA_LARGA') {
      for (const r of rows) out.push({ periodo: Engine.normPeriodo(r.periodo) || per0, legajo: String(r.legajo).trim(), codigo: r.codigo != null ? String(r.codigo).trim() : '', concepto: r.concepto ?? '', cantidad: parseAmount(r.cantidad), importe: parseAmount(r.importe) });
    } else {
      for (const r of rows) {
        const periodo = Engine.normPeriodo(r.periodo) || per0;
        const cants = {};
        for (const [col, v] of Object.entries(r)) { const m = col.match(/^(.*?)_?(cant|cantidad)$/); if (m) cants[m[1].replace(/_$/, '')] = parseAmount(v); }
        for (const [col, v] of Object.entries(r)) {
          if (['legajo', 'periodo'].includes(col) || /_?(cant|cantidad)$/.test(col)) continue;
          if (v == null || v === '') continue;
          out.push({ periodo, legajo: String(r.legajo).trim(), codigo: '', concepto: col.replace(/_/g, ' '), cantidad: cants[col] ?? 0, importe: parseAmount(v) });
        }
      }
    }
    return out;
  }

  /* ---------- PDF (experimental): recibos con "Legajo" y líneas de concepto ---------- */
  async function pdfToLines(arrayBuffer) {
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const pages = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const tc = await page.getTextContent();
      const rows = [];
      for (const it of tc.items) {
        if (!it.str || !it.str.trim()) continue;
        const y = Math.round(it.transform[5]), x = it.transform[4];
        let row = rows.find((r) => Math.abs(r.y - y) <= 2);
        if (!row) { row = { y, items: [] }; rows.push(row); }
        row.items.push({ x, s: it.str });
      }
      rows.sort((a, b) => b.y - a.y);
      pages.push(rows.map((r) => r.items.sort((a, b) => a.x - b.x).map((i) => i.s).join(' ').replace(/\s+/g, ' ').trim()));
    }
    return pages;
  }

  function longFromPdfLines(pages, fileName, fallbackPeriod) {
    const out = [];
    let periodo = periodFromName(fileName) || fallbackPeriod, legajo = null;
    const amountRe = /-?\(?\d{1,3}(?:\.\d{3})*,\d{2}\)?-?|-?\d+\.\d{2}(?!\d)/g;
    for (const lines of pages) {
      for (const line of lines) {
        const L = normText(line);
        const lg = line.match(/legajo\D{0,6}(\d{1,10})/i);
        if (lg) legajo = lg[1];
        const pm = line.match(/per[ií]odo\D{0,15}(\d{1,2})[\/-](20\d{2})/i);
        if (pm) periodo = `${pm[2]}-${pm[1].padStart(2, '0')}`;
        const mm = L.match(/\b(ENERO|FEBRERO|MARZO|ABRIL|MAYO|JUNIO|JULIO|AGOSTO|SEPTIEMBRE|SETIEMBRE|OCTUBRE|NOVIEMBRE|DICIEMBRE)\b\s*(?:DE\s*)?(20\d{2})/);
        if (mm) periodo = `${mm[2]}-${String(MESES[mm[1]]).padStart(2, '0')}`;
        if (!legajo) continue;
        const amounts = line.match(amountRe);
        if (!amounts) continue;
        const firstAmt = line.search(amountRe);
        let head = line.slice(0, firstAmt).trim();
        const cm = head.match(/^(\d{1,6})\s+(.*)$/);
        const codigo = cm ? cm[1] : '';
        let concepto = cm ? cm[2] : head;
        let cantidad = 0;
        const qm = concepto.match(/^(.*?)\s+(\d+(?:[.,]\d+)?)$/);
        if (qm && !/%$/.test(concepto)) { concepto = qm[1]; cantidad = parseAmount(qm[2]); }
        if (!concepto || /legajo|per[ií]odo|cuil|fecha/i.test(concepto)) continue;
        const vals = amounts.map(parseAmount);
        let rest = vals;
        if (!cantidad && vals.length >= 2) { cantidad = vals[0]; rest = vals.slice(1); }
        const importe = [...rest].reverse().find((v) => v !== 0) ?? 0;
        out.push({ periodo, legajo, codigo, concepto, cantidad, importe });
      }
    }
    return out;
  }

  /* ---------- Lectura principal de un File ---------- */
  async function readFile(file, opts) {
    const name = file.name;
    const ext = name.split('.').pop().toLowerCase();
    const dropped = new Set();
    const buf = await file.arrayBuffer();
    if (ext === 'pdf') {
      const pages = await pdfToLines(buf);
      const lines = longFromPdfLines(pages, name, opts.fallbackPeriod);
      return { name, kind: 'NOMINA_PDF', long: lines, dropped: [], rowsCount: lines.length };
    }
    const wb = XLSX.read(buf, { type: 'array', cellDates: true, raw: false, codepage: 65001 });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const raw = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: true });
    const rows = cleanRows(raw, dropped);
    const kind = detectKind(rows);
    if (kind === 'MAESTRO') return { name, kind, employees: rows.map(Engine.normalizeEmployee), dropped: [...dropped], rowsCount: rows.length };
    const long = longFromRows(rows, kind, name, opts.fallbackPeriod);
    return { name, kind, long, dropped: [...dropped], rowsCount: rows.length };
  }

  /* Agrupa líneas en {periodo: {legajo: {lines:{KEY:{...}}, unmapped:[...]}}} */
  function buildPayrolls(longLines, codeMap) {
    const P = {};
    for (const l of longLines) {
      if (!l.periodo) continue;
      const per = (P[l.periodo] ||= {});
      const emp = (per[l.legajo] ||= { lines: {}, unmapped: [], raw: [] });
      const key = mapConcept(l.codigo, l.concepto, codeMap);
      emp.raw.push({ ...l, key });
      if (!key) { emp.unmapped.push(l); continue; }
      const cur = emp.lines[key];
      if (cur) { cur.importe += l.importe; cur.cantidad += l.cantidad; cur.codigo += ', ' + l.codigo; }
      else emp.lines[key] = { importe: l.importe, cantidad: l.cantidad, codigo: l.codigo, concepto: l.concepto };
    }
    return P;
  }

  return { readFile, buildPayrolls, mapConcept, parseAmount, longFromRows, longFromPdfLines, cleanRows, detectKind, normText, SYNONYMS, periodFromName };
});
