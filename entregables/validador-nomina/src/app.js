/* =====================================================================
 * Interfaz del Validador de Nómina
 * Procesa todo localmente en el navegador: ningún dato sale del equipo.
 * ===================================================================== */
(function () {
  'use strict';
  const E = window.Engine, PZ = window.Parsers;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = E.money;
  const LS_PARAMS = 'vn_params_v1', LS_MAP = 'vn_codemap_v1';
  const SECTION_LABEL = { REM: 'Haberes remunerativos', NOREM: 'Haberes no remunerativos', DED: 'Deducciones (aportes y retenciones)', TOT: 'Totales', EMP: 'Contribuciones patronales (costo empleador)' };
  const SECTION_ORDER = ['REM', 'NOREM', 'DED', 'TOT', 'EMP'];
  const STATUS = {
    OK: { icon: '✔', cls: 'ok', txt: 'Correcto' },
    DIF: { icon: '✖', cls: 'dif', txt: 'Diferencia' },
    INFO: { icon: 'ⓘ', cls: 'info', txt: 'No recalculado' },
    NO_INF: { icon: '—', cls: 'noinf', txt: 'No informado en nómina' },
  };

  const loadJSON = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const clone = (o) => JSON.parse(JSON.stringify(o));
  function loadParams() {
    const saved = loadJSON(LS_PARAMS, null);
    const base = clone(E.DEFAULT_PARAMS);
    if (!saved) return base;
    return { ...base, ...saved, aportes: { ...base.aportes, ...saved.aportes }, criterios: { ...base.criterios, ...saved.criterios }, contribuciones: { ...base.contribuciones, ...saved.contribuciones, regimenes: { ...base.contribuciones.regimenes, ...(saved.contribuciones || {}).regimenes } }, topes: { ...base.topes, ...saved.topes } };
  }

  const state = {
    files: [], // {id, name, kind, long, employees, periods, dropped, rowsCount}
    employees: {}, // legajo -> [versiones]
    params: loadParams(),
    codeMap: loadJSON(LS_MAP, {}),
    payrolls: {}, results: {}, periodo: null, filter: 'ALL', search: '', open: new Set(), log: [],
  };

  /* ---------------- PDF.js worker embebido ---------------- */
  if (window.pdfjsLib) {
    const w = document.getElementById('pdfjs-worker');
    if (w) pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([w.textContent], { type: 'text/javascript' }));
  }

  /* ---------------- Pestañas ---------------- */
  function showTab(id) {
    $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === id));
    $$('.panel').forEach((p) => p.classList.toggle('active', p.id === id));
    if (id === 'p-params') renderParams();
    if (id === 'p-map') renderMap();
  }
  $$('.tab').forEach((t) => t.addEventListener('click', () => showTab(t.dataset.tab)));

  /* ---------------- Carga de archivos ---------------- */
  function log(msg, type = 'info') { state.log.unshift({ msg, type, t: new Date() }); renderLog(); }
  function renderLog() {
    $('#log').innerHTML = state.log.slice(0, 30).map((l) => `<div class="log-${l.type}">${esc(l.t.toLocaleTimeString('es-AR'))} · ${esc(l.msg)}</div>`).join('');
  }

  async function handleFiles(list) {
    const fallbackPeriod = $('#fallback-period').value ? $('#fallback-period').value : null;
    for (const f of list) {
      try {
        const r = await PZ.readFile(f, { fallbackPeriod });
        ingest(r);
      } catch (e) {
        console.error(e);
        log(`${f.name}: no se pudo leer (${e.message}).`, 'err');
      }
    }
    recompute();
  }

  function ingest(r) {
    const id = Date.now() + Math.random();
    if (r.dropped.length) log(`${r.name}: columnas con datos personales descartadas y no almacenadas → ${r.dropped.join(', ')}.`, 'warn');
    if (r.kind === 'MAESTRO') {
      for (const e of r.employees) {
        const arr = (state.employees[e.legajo] ||= []);
        const i = arr.findIndex((x) => (x.periodo_desde || '') === (e.periodo_desde || ''));
        if (i >= 0) arr[i] = e; else arr.push(e);
      }
      state.files.push({ id, name: r.name, kind: r.kind, rowsCount: r.rowsCount, periods: [], dropped: r.dropped });
      log(`${r.name}: maestro de empleados con ${r.employees.length} registros.`, 'ok');
      return;
    }
    const sinPeriodo = r.long.filter((l) => !l.periodo).length;
    if (sinPeriodo) log(`${r.name}: ${sinPeriodo} líneas sin período identificable. Indique el "período por defecto" y vuelva a cargar el archivo.`, 'err');
    const periods = [...new Set(r.long.filter((l) => l.periodo).map((l) => l.periodo))].sort();
    // Un período pertenece a un solo archivo: el último cargado reemplaza al anterior
    for (const f of state.files) {
      if (!f.long) continue;
      const overlap = f.periods.filter((p) => periods.includes(p));
      if (overlap.length) {
        f.long = f.long.filter((l) => !periods.includes(l.periodo));
        f.periods = f.periods.filter((p) => !periods.includes(p));
        log(`${r.name} reemplaza a ${f.name} para el/los período(s) ${overlap.join(', ')}.`, 'warn');
      }
    }
    state.files.push({ id, name: r.name, kind: r.kind, long: r.long, periods, rowsCount: r.rowsCount, dropped: r.dropped });
    const legs = new Set(r.long.map((l) => l.legajo)).size;
    log(`${r.name}: ${kindLabel(r.kind)} · ${periods.join(', ') || 'sin período'} · ${legs} legajos · ${r.long.length} líneas.`, r.kind === 'NOMINA_PDF' ? 'warn' : 'ok');
    if (r.kind === 'NOMINA_PDF') log(`${r.name}: lectura de PDF experimental. Revise el mapeo de conceptos antes de concluir.`, 'warn');
  }
  const kindLabel = (k) => ({ MAESTRO: 'Maestro de empleados', NOMINA_LARGA: 'Nómina (formato largo)', NOMINA_ANCHA: 'Nómina (formato ancho)', NOMINA_PDF: 'Nómina (PDF)' }[k] || k);

  function renderFiles() {
    const nEmp = Object.keys(state.employees).length;
    $('#files').innerHTML = state.files.length ? `<table class="tbl"><thead><tr><th>Archivo</th><th>Tipo</th><th>Períodos</th><th>Filas</th><th>Columnas sensibles descartadas</th><th></th></tr></thead><tbody>${state.files.map((f) => `
      <tr><td>${esc(f.name)}</td><td>${kindLabel(f.kind)}</td><td>${esc(f.periods.join(', ') || (f.kind === 'MAESTRO' ? '—' : 'reemplazado'))}</td><td class="n">${f.rowsCount}</td><td>${esc(f.dropped.join(', ') || '—')}</td><td><button class="btn-x" data-rm="${f.id}" title="Quitar">✕</button></td></tr>`).join('')}</tbody></table>
      <p class="muted">Empleados en maestro: <b>${nEmp}</b>. Períodos de nómina: <b>${Object.keys(state.payrolls).sort().join(', ') || '—'}</b>.</p>` : '<p class="muted">Todavía no se cargaron archivos.</p>';
    $$('[data-rm]').forEach((b) => b.addEventListener('click', () => removeFile(+b.dataset.rm)));
  }
  function removeFile(id) {
    const f = state.files.find((x) => x.id === id);
    state.files = state.files.filter((x) => x.id !== id);
    if (f && f.kind === 'MAESTRO') { // reconstruye maestro con los restantes no es posible sin filas: se vacía y se avisa
      state.employees = {};
      log(`Se quitó ${f.name}. Vuelva a cargar el maestro de empleados.`, 'warn');
    }
    recompute();
  }

  const dz = $('#dropzone');
  dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('over'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('over'));
  dz.addEventListener('drop', (e) => { e.preventDefault(); dz.classList.remove('over'); handleFiles(e.dataTransfer.files); });
  $('#file-input').addEventListener('change', (e) => { handleFiles(e.target.files); e.target.value = ''; });
  $('#btn-sample').addEventListener('click', () => {
    const files = Object.entries(window.SAMPLES).map(([n, txt]) => new File([txt], n, { type: 'text/csv' }));
    handleFiles(files).then(() => { showTab('p-results'); });
  });
  $('#btn-clear').addEventListener('click', () => { state.files = []; state.employees = {}; state.open.clear(); log('Se borraron todos los datos cargados de la memoria del navegador.', 'ok'); recompute(); });
  $$('[data-tpl]').forEach((b) => b.addEventListener('click', () => downloadTemplate(b.dataset.tpl)));

  function downloadTemplate(which) {
    const T = {
      maestro: 'legajo,periodo_desde,convenio,categoria,fecha_ingreso,fecha_egreso,basico,jornada_pct,pct_antig_anual,base_antig,pct_presentismo,adicional_fijo,no_rem_fijo,divisor_hora,afiliado_sindicato,pct_sindicato,pct_aporte_cct,regimen_contrib,pct_art,art_fijo,seguro_vida\n1001,2026-12,CCT 130/75,Administrativo B,2019-05-10,,1250000,100,1,BASICO,8.33,0,40000,200,S,2,0.5,GENERAL_20_40,2.8,900,350\n',
      larga: 'periodo,legajo,codigo,concepto,cantidad,importe\n2026-12,1001,100,Sueldo básico,,1250000\n2026-12,1001,140,Horas extras 50%,10,0\n2026-12,1001,500,Jubilación 11%,,137500\n',
      ancha: 'legajo,periodo,Sueldo básico,Antigüedad,Presentismo,Horas extras 50%,Horas extras 50% cant,Jubilación 11%,Neto a cobrar\n1001,2026-12,1250000,87500,111413.75,0,0,149705.51,1200000\n',
    };
    download(`plantilla_${which}.csv`, T[which], 'text/csv');
  }
  function download(name, content, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
    a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  /* ---------------- Recálculo ---------------- */
  function recompute() {
    const allLong = state.files.flatMap((f) => f.long || []);
    state.payrolls = PZ.buildPayrolls(allLong, state.codeMap);
    state.results = {};
    const hist = {};
    const periods = Object.keys(state.payrolls).sort();
    for (const per of periods) {
      const R = (state.results[per] = {});
      for (const [leg, pay] of Object.entries(state.payrolls[per])) {
        const versions = state.employees[leg];
        const emp = versions && E.pickEmployeeVersion(versions, per);
        if (!emp) { R[leg] = { legajo: leg, missing: true, pay, rows: [], nDif: 0 }; continue; }
        const res = E.computeEmployee(emp, pay, per, { params: state.params, history: hist[leg] || [] });
        (hist[leg] ||= []).push({ periodo: per, remHabitual: res.meta.remHabitual });
        const rows = E.compare(res, pay, state.params);
        R[leg] = { legajo: leg, emp, res, pay, rows, nDif: rows.filter((r) => r.status === 'DIF').length, nOrig: rows.filter((r) => r.status === 'DIF' && !r.derived).length, nOk: rows.filter((r) => r.status === 'OK').length };
      }
    }
    if (!state.periodo || !state.results[state.periodo]) state.periodo = periods[periods.length - 1] || null;
    renderFiles();
    renderResults();
  }

  /* ---------------- Resultados ---------------- */
  function sortLeg(a, b) { return (+a || 0) - (+b || 0) || String(a).localeCompare(String(b)); }

  function renderResults() {
    const per = state.periodo;
    const sel = $('#sel-period');
    const periods = Object.keys(state.results).sort();
    sel.innerHTML = periods.map((p) => `<option ${p === per ? 'selected' : ''}>${p}</option>`).join('');
    const box = $('#results');
    if (!per) { box.innerHTML = '<div class="empty">Cargue el maestro de empleados y al menos un archivo de nómina (o use “Cargar datos de ejemplo”).</div>'; $('#kpis').innerHTML = ''; return; }
    const R = state.results[per];
    const all = Object.values(R).sort((a, b) => sortLeg(a.legajo, b.legajo));
    const nDifEmp = all.filter((x) => x.nDif > 0).length;
    const nMissing = all.filter((x) => x.missing).length;
    const nConc = all.reduce((a, x) => a + x.rows.filter((r) => r.status === 'OK' || r.status === 'DIF').length, 0);
    const nDifConc = all.reduce((a, x) => a + x.nDif, 0);
    const nOrigConc = all.reduce((a, x) => a + (x.nOrig || 0), 0);
    const difNeto = all.reduce((a, x) => { const n = x.rows.find((r) => r.key === 'NETO'); return a + (n && n.status === 'DIF' ? n.dif : 0); }, 0);
    $('#kpis').innerHTML = `
      <div class="kpi"><div class="kv">${all.length - nMissing}</div><div class="kl">Empleados validados</div></div>
      <div class="kpi ${nDifEmp ? 'bad' : 'good'}"><div class="kv">${nDifEmp}</div><div class="kl">Con diferencias</div></div>
      <div class="kpi"><div class="kv">${nConc}</div><div class="kl">Conceptos comparados</div></div>
      <div class="kpi ${nDifConc ? 'bad' : 'good'}"><div class="kv">${nOrigConc} <small>/ ${nDifConc}</small></div><div class="kl">Diferencias de origen / total (incl. derivadas)</div></div>
      <div class="kpi ${Math.abs(difNeto) > 0.005 ? 'bad' : 'good'}"><div class="kv sm">${money(difNeto)}</div><div class="kl">Diferencia neta total (nómina − recálculo)</div></div>
      ${nMissing ? `<div class="kpi warn"><div class="kv">${nMissing}</div><div class="kl">Legajos sin maestro</div></div>` : ''}`;

    let list = all;
    if (state.filter === 'DIF') list = list.filter((x) => x.nDif > 0 || x.missing);
    if (state.filter === 'OK') list = list.filter((x) => !x.missing && x.nDif === 0);
    if (state.search) list = list.filter((x) => String(x.legajo).includes(state.search));
    box.innerHTML = list.length ? list.map((x) => empCard(per, x)).join('') : '<div class="empty">Sin resultados para el filtro aplicado.</div>';
    $$('.emp-head', box).forEach((h) => h.addEventListener('click', () => {
      const leg = h.parentElement.dataset.leg;
      if (state.open.has(leg)) state.open.delete(leg); else state.open.add(leg);
      h.parentElement.classList.toggle('open');
    }));
    $$('[data-proof]', box).forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); const [leg, key] = b.dataset.proof.split('|'); openProof(per, leg, key); }));
  }

  function empCard(per, x) {
    const open = state.open.has(x.legajo) ? 'open' : '';
    if (x.missing) {
      return `<div class="emp missing ${open}" data-leg="${esc(x.legajo)}"><div class="emp-head"><span class="leg">Legajo ${esc(x.legajo)}</span><span class="badge warn">Sin condiciones pactadas en el maestro — no se puede recalcular</span></div>
        <div class="emp-body"><p>Dato faltante: el legajo figura en la nómina de ${per} pero no en el maestro de empleados (o su vigencia “periodo_desde” es posterior).</p></div></div>`;
    }
    const e = x.emp, m = x.res.meta;
    const badge = x.nDif ? `<span class="badge dif">✖ ${x.nOrig} de origen${x.nDif > x.nOrig ? ` · ${x.nDif - x.nOrig} derivada${x.nDif - x.nOrig > 1 ? 's' : ''}` : ''}</span>` : '<span class="badge ok">✔ Todos los conceptos correctos</span>';
    const groups = SECTION_ORDER.map((s) => {
      const rows = x.rows.filter((r) => r.section === s);
      if (!rows.length) return '';
      return `<tr class="sec"><td colspan="8">${SECTION_LABEL[s]}</td></tr>` + rows.map((r) => {
        const st = STATUS[r.status];
        const btn = r.status === 'DIF'
          ? `<button class="btn-proof" data-proof="${esc(x.legajo)}|${r.key}">Ver demostración ›</button>`
          : `<button class="btn-link" data-proof="${esc(x.legajo)}|${r.key}">detalle</button>`;
        return `<tr class="r-${st.cls}${r.derived ? ' derived' : ''}">
          <td>${esc(r.label)}${r.status === 'DIF' ? (r.derived ? ' <span class="tag der">derivada</span>' : ' <span class="tag org">origen</span>') : ''}</td><td class="c muted">${esc(r.codigo ?? '')}</td><td class="n">${r.cantidad ? esc(r.cantidad.toLocaleString('es-AR')) : ''}</td>
          <td class="n">${r.nomina == null ? '<span class="muted">—</span>' : money(r.nomina)}</td>
          <td class="n">${money(r.calc)}</td>
          <td class="n ${r.status === 'DIF' ? 'difv' : ''}">${r.status === 'DIF' || r.status === 'NO_INF' ? money(r.dif) : r.status === 'OK' ? '<span class="muted">0,00</span>' : ''}</td>
          <td class="c"><span class="st st-${st.cls}" title="${st.txt}">${st.icon}</span></td>
          <td class="c">${btn}</td></tr>`;
      }).join('');
    }).join('');
    const unm = x.pay.unmapped.length ? `<div class="note warn">Conceptos de la nómina sin mapear (no validados): ${x.pay.unmapped.map((u) => `${esc(u.codigo)} ${esc(u.concepto)} ${money(u.importe)}`).join(' · ')}. Asígnelos en “Mapeo de conceptos”.</div>` : '';
    const notes = [...m.supuestos.map((s) => `<div class="note">Supuesto: ${esc(s)}</div>`), ...m.alertas.map((s) => `<div class="note warn">${esc(s)}</div>`)].join('');
    return `<div class="emp ${x.nDif ? 'has-dif' : 'all-ok'} ${open}" data-leg="${esc(x.legajo)}">
      <div class="emp-head"><span class="caret">▸</span><span class="leg">Legajo ${esc(x.legajo)}</span>
        <span class="meta">${esc(e.convenio)} · ${esc(e.categoria)} · Ingreso ${esc(fmtD(e.fecha_ingreso))} · ${m.anios} años · Jornada ${e.jornada_pct}%</span>${badge}</div>
      <div class="emp-body">
        <table class="tbl cmp"><thead><tr><th>Concepto</th><th>Cód.</th><th>Cant.</th><th>Nómina</th><th>Recálculo</th><th>Diferencia</th><th>Estado</th><th></th></tr></thead><tbody>${groups}</tbody></table>
        ${unm}${notes}
      </div></div>`;
  }
  const fmtD = (d) => d ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}` : '—';

  $('#sel-period').addEventListener('change', (e) => { state.periodo = e.target.value; renderResults(); });
  $('#search').addEventListener('input', (e) => { state.search = e.target.value.trim(); renderResults(); });
  $$('[data-filter]').forEach((b) => b.addEventListener('click', () => { state.filter = b.dataset.filter; $$('[data-filter]').forEach((x) => x.classList.toggle('active', x === b)); renderResults(); }));
  $('#btn-expand').addEventListener('click', () => { const R = state.results[state.periodo] || {}; const allOpen = Object.keys(R).every((l) => state.open.has(l)); Object.keys(R).forEach((l) => allOpen ? state.open.delete(l) : state.open.add(l)); renderResults(); });

  /* ---------------- Demostración del cálculo ---------------- */
  function openProof(per, leg, key) {
    const x = state.results[per][leg];
    const r = x.rows.find((y) => y.key === key);
    const st = STATUS[r.status];
    const e = x.emp;
    $('#modal-body').innerHTML = `
      <div class="mh"><div><div class="mt">${esc(r.label)}</div><div class="muted">Legajo ${esc(leg)} · Período ${per} · Base normativa: ${esc(r.ref || '—')}</div></div><span class="badge ${st.cls}">${st.icon} ${st.txt}</span></div>
      <div class="cmpbox">
        <div><div class="kl">Liquidado en nómina</div><div class="kv">${r.nomina == null ? '—' : money(r.nomina)}</div></div>
        <div><div class="kl">Cálculo correcto</div><div class="kv good">${money(r.calc)}</div></div>
        <div><div class="kl">Diferencia (nómina − correcto)</div><div class="kv ${r.status === 'DIF' ? 'bad' : ''}">${money(r.dif)}</div></div>
      </div>
      <h4>Cómo se llega al importe correcto</h4>
      <table class="tbl steps"><thead><tr><th>#</th><th>Paso</th><th>Fórmula / dato</th><th>Valor</th></tr></thead><tbody>
        ${r.steps.map((s, i) => `<tr><td class="c">${i + 1}</td><td>${esc(s.label)}</td><td>${esc(s.formula)}</td><td class="n"><b>${esc(s.value)}</b></td></tr>`).join('')}
      </tbody></table>
      ${r.hints.length ? `<h4>Posible causa de la diferencia</h4><ul class="hints">${r.hints.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
      ${r.status === 'DIF' && !r.hints.length ? '<p class="muted">Sin hipótesis automática. Compare paso a paso con el cálculo del sistema de liquidación.</p>' : ''}
      <h4>Condiciones pactadas utilizadas (maestro${e.periodo_desde ? `, vigente desde ${e.periodo_desde}` : ''})</h4>
      <div class="kvgrid">${[
        ['Convenio', e.convenio], ['Categoría', e.categoria], ['Ingreso', fmtD(e.fecha_ingreso)], ['Egreso', fmtD(e.fecha_egreso)], ['Básico', money(e.basico)], ['Jornada', e.jornada_pct + '%'],
        ['Antigüedad anual', e.pct_antig_anual + '% s/ ' + e.base_antig], ['Presentismo', e.pct_presentismo + '%'], ['Adicional pactado', money(e.adicional_fijo)], ['No remunerativo', money(e.no_rem_fijo)],
        ['Divisor hora', e.divisor_hora], ['Afiliado sindicato', e.afiliado_sindicato ? 'Sí (' + e.pct_sindicato + '%)' : 'No'], ['Aporte CCT', e.pct_aporte_cct + '%'], ['Régimen contrib.', e.regimen_contrib], ['ART', e.pct_art + '% + ' + money(e.art_fijo)],
      ].map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join('')}</div>
      ${x.res.meta.supuestos.length ? `<div class="note">${x.res.meta.supuestos.map(esc).join('<br>')}</div>` : ''}`;
    $('#modal').classList.add('show');
  }
  $('#modal-close').addEventListener('click', () => $('#modal').classList.remove('show'));
  $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') $('#modal').classList.remove('show'); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { $('#modal').classList.remove('show'); closeReport(); } });

  /* ---------------- Reporte resumen ---------------- */
  function buildReport(per, includeOk) {
    const R = state.results[per];
    const all = Object.values(R).sort((a, b) => sortLeg(a.legajo, b.legajo));
    const P = state.params;
    const tope = E.topeFor(P, per);
    const withDif = all.filter((x) => x.nDif > 0);
    const missing = all.filter((x) => x.missing);
    const list = includeOk ? all.filter((x) => !x.missing) : withDif;
    const resumen = all.filter((x) => !x.missing).map((x) => {
      const n = x.rows.find((r) => r.key === 'NETO');
      return `<tr><td>${esc(x.legajo)}</td><td>${esc(x.emp.convenio)} · ${esc(x.emp.categoria)}</td><td class="c">${x.nDif ? '<span class="st st-dif">✖</span>' : '<span class="st st-ok">✔</span>'}</td><td class="c">${x.nOrig} / ${x.nDif}</td><td>${x.rows.filter((r) => r.status === 'DIF' && !r.derived).map((r) => '<b>' + esc(r.label) + '</b>').join(', ') || '—'}${x.nDif > x.nOrig ? ` <span class="muted">(+${x.nDif - x.nOrig} derivadas)</span>` : ''}</td><td class="n">${n && n.status === 'DIF' ? money(n.dif) : '—'}</td></tr>`;
    }).join('');
    const detail = list.map((x) => {
      const rows = x.rows.filter((r) => includeOk ? r.status !== 'INFO' : r.status === 'DIF');
      return `<section class="rep-emp"><h3>Legajo ${esc(x.legajo)} <small>${esc(x.emp.convenio)} · ${esc(x.emp.categoria)} · ${x.res.meta.anios} años de antigüedad · jornada ${x.emp.jornada_pct}%</small></h3>
        <table class="tbl"><thead><tr><th>Concepto</th><th>Nómina</th><th>Correcto</th><th>Diferencia</th><th>Cálculo correcto</th><th>Observación</th></tr></thead><tbody>
        ${rows.map((r) => {
          const last = r.steps.filter((s) => s.formula && s.value).slice(-2).map((s) => `${esc(s.label)}: ${esc(s.formula)} = ${esc(s.value)}`).join('<br>');
          return `<tr class="r-${STATUS[r.status].cls}"><td>${esc(r.label)}${r.status === 'DIF' ? (r.derived ? ' <span class="tag der">derivada</span>' : ' <span class="tag org">origen</span>') : ''}<div class="muted xs">${esc(r.ref)}</div></td><td class="n">${r.nomina == null ? '—' : money(r.nomina)}</td><td class="n">${money(r.calc)}</td><td class="n ${r.status === 'DIF' ? 'difv' : ''}">${r.status === 'OK' ? '0,00' : money(r.dif)}</td><td class="xs">${last}</td><td class="xs">${r.hints.map(esc).join('<br>') || (r.status === 'DIF' ? 'Revisar cálculo del sistema.' : '')}</td></tr>`;
        }).join('')}</tbody></table>
        ${x.res.meta.supuestos.map((s) => `<div class="note xs">Supuesto: ${esc(s)}</div>`).join('')}</section>`;
    }).join('');
    return `<div class="rep">
      <div class="rep-h"><div><h2>Reporte de validación de nómina — Período ${per}</h2>
      <div class="muted">Emitido el ${new Date().toLocaleString('es-AR')} · Información anonimizada por número de legajo · Tolerancia ${money(P.tolerancia)} · Tope base imponible ${money(tope.max)} (${esc(tope.fuente)})</div></div></div>
      <div class="rep-kpis"><div><b>${all.length - missing.length}</b> empleados validados</div><div><b>${withDif.length}</b> con diferencias</div><div><b>${withDif.reduce((a, x) => a + x.nOrig, 0)}</b> diferencias de origen a revisar</div><div><b>${withDif.reduce((a, x) => a + x.nDif - x.nOrig, 0)}</b> derivadas (se corrigen al corregir el origen)</div>${missing.length ? `<div><b>${missing.length}</b> legajos sin maestro: ${missing.map((m) => esc(m.legajo)).join(', ')}</div>` : ''}</div>
      <h3>Resumen por empleado</h3>
      <table class="tbl"><thead><tr><th>Legajo</th><th>Convenio · categoría</th><th>Estado</th><th>Origen / total</th><th>Conceptos de origen a revisar</th><th>Dif. en neto</th></tr></thead><tbody>${resumen}</tbody></table>
      <h3>${includeOk ? 'Detalle por empleado' : 'Detalle de conceptos con diferencias'}</h3>
      ${detail || '<p>No se detectaron diferencias.</p>'}
      <p class="muted xs">Alcance: recálculo según condiciones pactadas del maestro y parámetros normativos configurados. Impuesto a las ganancias y otras deducciones no se recalculan en esta versión. Los resultados requieren validación profesional antes de rectificar liquidaciones o presentaciones (F.931).</p>
    </div>`;
  }
  function openReport() {
    if (!state.periodo) return alert('No hay resultados para reportar.');
    const includeOk = $('#rep-all').checked;
    $('#report-body').innerHTML = buildReport(state.periodo, includeOk);
    $('#report').classList.add('show');
    document.body.classList.add('has-report');
  }
  function closeReport() { $('#report').classList.remove('show'); document.body.classList.remove('has-report'); }
  $('#btn-report').addEventListener('click', openReport);
  $('#report-close').addEventListener('click', closeReport);
  $('#report-print').addEventListener('click', () => window.print());
  $('#report-html').addEventListener('click', () => {
    const css = document.getElementById('app-css').textContent;
    download(`reporte_validacion_${state.periodo}.html`, `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Reporte ${state.periodo}</title><style>${css}</style></head><body class="standalone">${$('#report-body').innerHTML}</body></html>`, 'text/html');
  });

  /* ---------------- Exportar Excel ---------------- */
  $('#btn-xlsx').addEventListener('click', () => {
    if (!state.periodo) return alert('No hay resultados para exportar.');
    const wb = XLSX.utils.book_new();
    const rows = [];
    for (const per of Object.keys(state.results).sort()) for (const x of Object.values(state.results[per])) {
      if (x.missing) { rows.push({ Periodo: per, Legajo: x.legajo, Concepto: 'SIN MAESTRO', Estado: 'Dato faltante' }); continue; }
      for (const r of x.rows) rows.push({ Periodo: per, Legajo: x.legajo, Seccion: SECTION_LABEL[r.section], Concepto: r.label, Codigo: r.codigo ?? '', Cantidad: r.cantidad ?? '', Nomina: r.nomina, Recalculo: r.calc, Diferencia: r.dif, Estado: STATUS[r.status].txt, Calculo: r.steps.map((s) => `${s.label}: ${s.formula} = ${s.value}`).join(' | '), Posible_causa: r.hints.join(' | '), Norma: r.ref });
    }
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Comparacion');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows.filter((r) => r.Estado === 'Diferencia' || r.Estado === 'Dato faltante')), 'Diferencias');
    const P = state.params;
    const prow = [{ Parametro: 'Tolerancia', Valor: P.tolerancia }, ...Object.entries(P.aportes).map(([k, v]) => ({ Parametro: 'Aporte ' + k + ' %', Valor: v })), ...Object.entries(P.contribuciones.regimenes).map(([k, v]) => ({ Parametro: 'Contrib. ' + k + ' %', Valor: v.pct, Fuente: v.ref })), { Parametro: 'Contrib. obra social %', Valor: P.contribuciones.obraSocial }, { Parametro: 'Detracción', Valor: P.contribuciones.detraccion }, ...Object.entries(P.topes).map(([k, v]) => ({ Parametro: 'Tope máx. ' + k, Valor: v.max, Fuente: v.fuente })), ...Object.entries(P.criterios).map(([k, v]) => ({ Parametro: 'Criterio ' + k, Valor: v ? 'Sí' : 'No' }))];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(prow), 'Parametros');
    XLSX.writeFile(wb, `validacion_nomina_${state.periodo}.xlsx`);
  });

  /* ---------------- Parámetros ---------------- */
  const CRIT_LABEL = {
    presentismoEnBaseHoras: 'El presentismo integra el valor hora y la base de vacaciones',
    sindicatoSobreNoRem: 'Cuota sindical y aporte CCT sobre remunerativo + no remunerativo',
    osSobreNoRem: 'Aporte de obra social también sobre sumas no remunerativas',
    heEnBaseSac: 'Las horas extra integran la mejor remuneración para el SAC (si son habituales)',
    sacTopeSeparado: 'SAC con tope propio (50% del tope máximo mensual)',
    perdidaPresentismoPorInasistencia: 'Se pierde el presentismo con al menos una inasistencia injustificada',
  };
  function renderParams() {
    const P = state.params;
    const topes = Object.entries(P.topes).sort(([a], [b]) => a.localeCompare(b));
    $('#params').innerHTML = `
      <div class="grid2">
        <fieldset><legend>General</legend>
          <label>Tolerancia por redondeo ($)<input type="number" step="0.01" data-p="tolerancia" value="${P.tolerancia}"></label>
        </fieldset>
        <fieldset><legend>Aportes del trabajador (%)</legend>
          <label>Jubilación SIPA — Ley 24.241 art. 11<input type="number" step="0.01" data-p="aportes.jubilacion" value="${P.aportes.jubilacion}"></label>
          <label>INSSJP — Ley 19.032<input type="number" step="0.01" data-p="aportes.pami" value="${P.aportes.pami}"></label>
          <label>Obra social — Ley 23.660<input type="number" step="0.01" data-p="aportes.obraSocial" value="${P.aportes.obraSocial}"></label>
        </fieldset>
        <fieldset><legend>Contribuciones patronales</legend>
          ${Object.entries(P.contribuciones.regimenes).map(([k, v]) => `<label>${esc(k)} — ${esc(v.label)}<input type="number" step="0.01" data-p="contribuciones.regimenes.${k}.pct" value="${v.pct}"><small>${esc(v.ref)}</small></label>`).join('')}
          <label>Obra social patronal (%)<input type="number" step="0.01" data-p="contribuciones.obraSocial" value="${P.contribuciones.obraSocial}"></label>
          <label>Detracción mensual por trabajador ($) — Ley 27.541 art. 22<input type="number" step="0.01" data-p="contribuciones.detraccion" value="${P.contribuciones.detraccion}"><small>Verificar vigencia y monto tras Ley 27.802.</small></label>
          <label class="chk"><input type="checkbox" data-p="contribuciones.aplicarTopeMax" ${P.contribuciones.aplicarTopeMax ? 'checked' : ''}> Aplicar tope máximo a contribuciones</label>
        </fieldset>
        <fieldset><legend>Criterios de cálculo</legend>
          ${Object.entries(P.criterios).map(([k, v]) => `<label class="chk"><input type="checkbox" data-p="criterios.${k}" ${v ? 'checked' : ''}> ${esc(CRIT_LABEL[k] || k)}</label>`).join('')}
        </fieldset>
      </div>
      <fieldset><legend>Topes de base imponible (Ley 24.241 art. 9 — resoluciones ANSES)</legend>
        <table class="tbl"><thead><tr><th>Período</th><th>Base mínima</th><th>Base máxima</th><th>Fuente</th><th></th></tr></thead><tbody>
        ${topes.map(([k, v]) => `<tr><td>${k}</td><td><input type="number" step="0.01" data-tope="${k}.min" value="${v.min ?? ''}" placeholder="Dato faltante"></td><td><input type="number" step="0.01" data-tope="${k}.max" value="${v.max}"></td><td><input type="text" data-tope="${k}.fuente" value="${esc(v.fuente)}"></td><td><button class="btn-x" data-deltope="${k}">✕</button></td></tr>`).join('')}
        <tr><td><input type="month" id="new-tope-per"></td><td><input type="number" id="new-tope-min" step="0.01"></td><td><input type="number" id="new-tope-max" step="0.01"></td><td><input type="text" id="new-tope-src" placeholder="Res. ANSES n.º/año"></td><td><button class="btn" id="add-tope">Agregar</button></td></tr>
        </tbody></table>
        <small>Si un período no tiene tope cargado se usa el del período anterior más cercano y se marca como “Dato faltante”.</small>
      </fieldset>`;
    $$('[data-p]').forEach((inp) => inp.addEventListener('change', () => {
      const path = inp.dataset.p.split('.');
      let o = state.params; for (let i = 0; i < path.length - 1; i++) o = o[path[i]];
      o[path[path.length - 1]] = inp.type === 'checkbox' ? inp.checked : parseFloat(inp.value);
      saveParams();
    }));
    $$('[data-tope]').forEach((inp) => inp.addEventListener('change', () => {
      const [per, f] = inp.dataset.tope.split('.');
      state.params.topes[per][f] = f === 'fuente' ? inp.value : (inp.value === '' ? null : parseFloat(inp.value));
      saveParams();
    }));
    $$('[data-deltope]').forEach((b) => b.addEventListener('click', () => { delete state.params.topes[b.dataset.deltope]; saveParams(); renderParams(); }));
    $('#add-tope').addEventListener('click', () => {
      const per = $('#new-tope-per').value, max = parseFloat($('#new-tope-max').value);
      if (!per || !isFinite(max)) return alert('Indique período y base máxima.');
      state.params.topes[per] = { min: parseFloat($('#new-tope-min').value) || null, max, fuente: $('#new-tope-src').value || 'Ingresado por el usuario' };
      saveParams(); renderParams();
    });
  }
  function saveParams() { localStorage.setItem(LS_PARAMS, JSON.stringify(state.params)); recompute(); }
  $('#btn-params-reset').addEventListener('click', () => { if (!confirm('¿Restaurar los parámetros por defecto?')) return; state.params = clone(E.DEFAULT_PARAMS); localStorage.removeItem(LS_PARAMS); renderParams(); recompute(); });
  $('#btn-params-export').addEventListener('click', () => download('parametros_validador.json', JSON.stringify(state.params, null, 2), 'application/json'));
  $('#params-import').addEventListener('change', async (e) => {
    try { state.params = { ...clone(E.DEFAULT_PARAMS), ...JSON.parse(await e.target.files[0].text()) }; saveParams(); renderParams(); log('Parámetros importados.', 'ok'); } catch (err) { log('Archivo de parámetros inválido: ' + err.message, 'err'); }
    e.target.value = '';
  });

  /* ---------------- Mapeo de conceptos ---------------- */
  function renderMap() {
    const seen = new Map();
    for (const per of Object.values(state.payrolls)) for (const emp of Object.values(per)) for (const l of emp.raw) {
      const id = l.codigo ? l.codigo : 'T:' + PZ.normText(l.concepto);
      if (!seen.has(id)) seen.set(id, { id, codigo: l.codigo, concepto: l.concepto, key: l.key, n: 0 });
      seen.get(id).n++;
    }
    const opts = (sel) => `<option value="">— Sin mapear (no se valida) —</option><option value="IGNORAR" ${sel === 'IGNORAR' ? 'selected' : ''}>Ignorar</option>` + Object.entries(E.CONCEPTS).map(([k, v]) => `<option value="${k}" ${sel === k ? 'selected' : ''}>${k} — ${esc(v.label)}</option>`).join('');
    const rows = [...seen.values()].sort((a, b) => (a.key ? 1 : 0) - (b.key ? 1 : 0) || String(a.codigo).localeCompare(String(b.codigo), 'es', { numeric: true }));
    $('#map').innerHTML = rows.length ? `<table class="tbl"><thead><tr><th>Código</th><th>Concepto en la nómina</th><th>Líneas</th><th>Concepto interno</th></tr></thead><tbody>
      ${rows.map((r) => `<tr class="${r.key ? '' : 'r-dif'}"><td>${esc(r.codigo)}</td><td>${esc(r.concepto)}</td><td class="n">${r.n}</td><td><select data-map="${esc(r.id)}">${opts(state.codeMap[r.id] || r.key)}</select></td></tr>`).join('')}</tbody></table>` : '<p class="muted">Cargue una nómina para ver sus conceptos.</p>';
    $$('[data-map]').forEach((s) => s.addEventListener('change', () => {
      if (s.value) state.codeMap[s.dataset.map] = s.value; else delete state.codeMap[s.dataset.map];
      localStorage.setItem(LS_MAP, JSON.stringify(state.codeMap)); recompute(); renderMap();
    }));
  }
  $('#btn-map-reset').addEventListener('click', () => { state.codeMap = {}; localStorage.removeItem(LS_MAP); recompute(); renderMap(); });

  renderLog(); recompute();
  window.__state = state; // para pruebas automatizadas
})();
