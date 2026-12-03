# Validador de Nómina — Argentina (v0.2)

**Entregable:** `validador-nomina.html`. Es un archivo único de 2,8 MB que corre sin instalar nada y sin internet. Se abre con doble clic en Chrome, Edge o Firefox.

## Novedades v0.2
- **Base normativa por concepto.** La demostración muestra el fundamento del cálculo: ley, decreto, resolución, convenio, jurisprudencia de la CSJN, doctrina o práctica habitual. Ver `src/legal.js`.
- **Jerarquía de fuentes.** La ley y el CCT son el piso. El acuerdo individual prevalece si es más favorable. Si queda por debajo del piso, la cláusula se anula y se recalcula con el mínimo (arts. 7, 8, 9, 12 y 13 LCT; art. 959 CCyC). Cada concepto indica la fuente aplicada (Acuerdo / CCT / Ley).
- **Efecto laboral y previsional de cada diferencia.** Distingue pago en defecto, pago en exceso, aporte retenido de más o de menos y contribución con diferencias, con su fundamento (arts. 74, 128, 131-133 y 256 LCT; F.931; Ley 11.683 art. 37).
- **Observaciones normativas (⚖).** Advierte sobre acuerdos inferiores al mínimo, más de 30 horas extra en el mes (Dec. 484/2000), vacaciones por encima del art. 150 LCT, aporte solidario mayor al 2% (Ley 27.802) y riesgo de recalificación de sumas no remunerativas (CSJN "Pérez", "González", "Díaz").
- **Identidad corporativa.** Usa la paleta, la tipografía IBM Plex (incluida en el archivo) y la barra superior del Gestor de Facturas. El logo y la razón social se configuran en Parámetros → Identidad corporativa.

## Qué hace
1. Carga el **maestro de empleados**, es decir, las condiciones pactadas por legajo, y una o varias **nóminas mensuales** en Excel, CSV o PDF.
2. Descarta al leer las columnas con datos personales: nombre, apellido, CUIL, DNI, domicilio, email y CBU. Identifica a cada empleado solo por **legajo**.
3. Recalcula cada concepto según la normativa y las condiciones pactadas. Luego lo compara con la nómina:
   - ✔ si coincide (tolerancia configurable, $1 por defecto);
   - ✖ si difiere, con el botón **"Ver demostración"**. El botón muestra el cálculo paso a paso, la norma aplicable, la posible causa y las condiciones del maestro que se usaron.
4. Clasifica cada diferencia como **de origen** (lo que hay que corregir) o **derivada** (se arrastra a totales, aportes y contribuciones).
5. Genera un **reporte resumen** por empleado, que se puede imprimir, guardar en PDF o descargar en HTML. También exporta a **Excel** con tres hojas: Comparación, Diferencias y Parámetros.

## Estructura
| Ruta | Contenido |
|---|---|
| `validador-nomina.html` | Aplicación final (generada; no editar a mano) |
| `src/engine.js` | Motor de recálculo (puro, testeable en Node) |
| `src/legal.js` | Normas, jurisprudencia, fundamento por concepto y efectos laborales |
| `src/parsers.js` | Lectura Excel/CSV/PDF, anonimización y mapeo de conceptos |
| `src/brand.json` | Marca genérica (repositorio público) |
| `src/brand.local.json`, `src/brand/` | Marca corporativa: **solo local**, excluida por `.gitignore`. Se construye con `python3 scripts/build.py --local` y genera `validador-nomina-corporativo.html` |
| `src/app.js`, `src/index.html`, `src/styles.css` | Interfaz |
| `src/vendor/` | SheetJS 0.18.5 y PDF.js 3.11.174 (Apache 2.0); IBM Plex (SIL OFL) |
| `ejemplos/` | Datos **sintéticos** jul–dic 2026 con 6 errores sembrados |
| `scripts/build.py` | Ensambla el HTML: `python3 scripts/build.py` |
| `scripts/gen_samples.js` | Regenera los ejemplos |
| `tests/` | `node tests/test_engine.js` (26 aserciones) · `node tests/e2e.js` y `node tests/e2e_legal.js` (Playwright) |

## Verificación realizada (03/12/2026)
- Pruebas unitarias contra cálculos manuales: antigüedad, presentismo, valor hora, tope, SAC proporcional, prorrateo por ingreso, inasistencias y RIFL. Todas OK.
- Prueba de punta a punta en navegador. Los 6 errores sembrados se detectan igual con CSV largo, Excel ancho y PDF:

| Legajo | Error sembrado | Pista automática |
|---|---|---|
| 1002 | Antigüedad con 7 años en vez de 8 | "equivale a 7 años; corresponden 8" |
| 1003 | Aportes sin tope de base imponible | "sin aplicar el tope máximo" |
| 1004 | Presentismo pagado con 2 inasistencias | "pese a registrarse inasistencias" |
| 1005 | Horas extra con divisor 180 (pactado 200) | "divisor de ≈180 horas" |
| 1006 | SAC sin proporcionar (ingreso 15/09) | "no proporcionó el SAC (58,70%)" |
| 1007 | Contribuciones al 20,40% en vez de RIFL | "aplicó 20,4% en lugar de 5%" |
| 1008 | Básico pactado inferior al del CCT | "acuerdo inferior al mínimo: nulo, se aplica el CCT (arts. 7, 12 y 13 LCT)" |

Además, 1001 tiene un recargo de horas extra mejorado por acuerdo (60%) y 21 días de vacaciones pactados: la app aplica lo pactado por ser más favorable. 1003 está fuera de convenio, sin piso cargado: la app lo marca como "Dato faltante".

- No hay errores de JavaScript. Ningún nombre ni CUIL aparece en pantalla ni en el reporte.

## Parámetros por defecto (verificar en el BO antes de usar)
| Parámetro | Valor | Fuente |
|---|---|---|
| Tope máximo dic-2026 | $ 4.967.183,95 | Res. ANSES 327/2026 (BO 01/12/2026) |
| Tope máximo nov-2026 | $ 4.861.685,38 | Res. ANSES 304/2026 |
| Topes jul–oct 2026 | ver pestaña Parámetros | Res. ANSES 186, 232 y 284/2026. Septiembre: fuente secundaria |
| Aportes | 11% + 3% + 3% | Ley 24.241, Ley 19.032, Ley 23.660 |
| Contribuciones | 20,40% / 18% | Dec. 814/01, texto según Ley 27.541 art. 19 |
| RIFL | 5% (2% + 3%) | Ley 27.802 y Dec. 315/2026. **Verificar alícuotas** |
| Detracción | $ 7.003,68 | Ley 27.541 art. 22. **Verificar vigencia tras Ley 27.802** |
| Obra social patronal | 6% | Ley 23.660 |

## Advertencias normativas (verificar)
- **Art. 12 LCT, texto según Ley 27.802.** Según la doctrina mayoritaria relevada, la ley excluyó de la irrenunciabilidad lo pactado en contratos individuales. Hay autores que sostienen lo contrario. No se pudo leer el texto oficial desde esta sesión. La app aplica igual la regla central: el acuerdo obliga mientras rija y no puede quedar por debajo del piso.
- Arts. 154 y 197 bis LCT (Ley 27.802), tope del 2% del art. 9 de la Ley 14.250, RIFL y detracción: provienen de fuentes secundarias y están marcados "verificar" en la app.
- Las citas y los efectos laborales son una guía técnica, no un dictamen jurídico.

## Dudas y datos faltantes (a definir con el usuario)
- **Dato faltante:** escalas reales del CCT por categoría (`basico_cct`, `pct_antig_cct`, `pct_presentismo_cct`). Las del ejemplo son sintéticas.
- **Dato faltante:** logo de la empresa en imagen. La app de facturas usa logotipo de texto; si hay un logo oficial, se carga en Parámetros o en `src/brand/logo.png`.
- **Duda:** cuántas inasistencias tolera el CCT antes de perder el presentismo (parámetro, por defecto 0).
- **Dato faltante:** formato real de los archivos de nómina, es decir, sistema de liquidación, códigos de concepto y si el PDF es texto o imagen.
- **Dato faltante:** CCT aplicables y sus reglas: base de antigüedad, presentismo, adicionales y sumas no remunerativas con o sin aportes de obra social y sindicato.
- **Duda:** si el maestro de condiciones pactadas existe en una planilla o hay que armarlo.
- **Duda:** si se requiere recalcular el impuesto a las ganancias (4ª categoría). Hoy se toma de la nómina y se marca ⓘ.
- **Duda:** si la empresa ya aplica el Fondo de Asistencia Laboral (Ley 27.802), cuya vigencia fue prorrogada al 01/11/2026 por el Dec. 408/2026. No está modelado.
- **Base mínima de septiembre y octubre 2026:** dato faltante (no afecta el cálculo actual).

## Limitaciones de v0.1
- Valida importes **dadas** las cantidades informadas (horas, días). No las cruza contra el control de asistencia.
- No contempla licencias especiales, vacaciones no gozadas, liquidación final ni indemnizaciones, embargos ni escalas CCT precargadas.
- La lectura de PDF es experimental y heurística. Se ajusta con un recibo real.
