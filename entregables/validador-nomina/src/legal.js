/* =====================================================================
 * Base normativa del validador: normas, jurisprudencia, jerarquía y
 * efectos laborales de cada diferencia.
 * Relevamiento al 03/12/2026. Lo marcado "verificar: true" proviene de
 * fuentes secundarias (doctrina / prensa especializada) y debe cotejarse
 * con el texto oficial (Boletín Oficial / InfoLEG) antes de usarse.
 * ===================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Legal = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* tipo: LEY | DECRETO | RESOL | CCT | ACUERDO | JURIS | DOCTRINA | PRACTICA */
  const N = {
    /* ---- Jerarquía y fuentes ---- */
    ACUERDO: { tipo: 'ACUERDO', cita: 'Acuerdo individual (maestro de condiciones pactadas)', resumen: 'Condiciones pactadas con cada empleado de la sucursal. Prevalecen sobre la ley y el CCT cuando son más favorables al trabajador. No pueden quedar por debajo de esos mínimos.' },
    CCT: { tipo: 'CCT', cita: 'Convenio colectivo aplicable (escala y adicionales de la categoría)', resumen: 'Fija los mínimos de la actividad: básico de la categoría, antigüedad, presentismo y adicionales. Opera como piso del acuerdo individual.' },
    LCT_7: { tipo: 'LEY', cita: 'Art. 7 LCT (Ley 20.744)', resumen: 'Las partes no pueden pactar condiciones menos favorables para el trabajador que las de la ley, los estatutos profesionales o los convenios colectivos.' },
    LCT_8: { tipo: 'LEY', cita: 'Art. 8 LCT', resumen: 'Las convenciones colectivas que contengan normas más favorables a los trabajadores son válidas y de aplicación.' },
    LCT_9: { tipo: 'LEY', cita: 'Art. 9 LCT', resumen: 'En caso de duda sobre la aplicación de normas legales o convencionales prevalece la más favorable al trabajador. Según la doctrina relevada, la Ley 27.802 suprimió la regla de duda a favor del trabajador en la valoración de la prueba.', verificar: true },
    LCT_12: { tipo: 'LEY', cita: 'Art. 12 LCT (texto según Ley 27.802)', resumen: 'Es nula toda convención que suprima o reduzca los derechos previstos en la ley, los estatutos profesionales y los convenios colectivos. Según la doctrina mayoritaria, la Ley 27.802 excluyó de la irrenunciabilidad los derechos de los contratos individuales. Por lo tanto, lo pactado por encima del mínimo rige y obliga mientras no se modifique por un acuerdo válido.', verificar: true },
    LCT_13: { tipo: 'LEY', cita: 'Art. 13 LCT', resumen: 'Las cláusulas del contrato que modifiquen en perjuicio del trabajador normas imperativas de la ley o del convenio son nulas. Se sustituyen de pleno derecho por esas normas.' },
    CCYC_959: { tipo: 'LEY', cita: 'Art. 959 Código Civil y Comercial', resumen: 'El contrato válidamente celebrado obliga a las partes. Su contenido solo puede modificarse o extinguirse por acuerdo de partes o en los supuestos que prevé la ley.' },
    /* ---- Remuneración ---- */
    LCT_74: { tipo: 'LEY', cita: 'Art. 74 LCT', resumen: 'Pagar la remuneración en los plazos y condiciones previstos es una obligación del empleador.' },
    LCT_103: { tipo: 'LEY', cita: 'Art. 103 LCT', resumen: 'La remuneración es la contraprestación que percibe el trabajador como consecuencia del contrato de trabajo.' },
    LCT_103BIS: { tipo: 'LEY', cita: 'Art. 103 bis LCT', resumen: 'Enumera los beneficios sociales no remunerativos. Un rubro solo es no remunerativo si encuadra en una norma que así lo disponga.' },
    LCT_128: { tipo: 'LEY', cita: 'Art. 128 LCT', resumen: 'Para el personal mensualizado, la remuneración se paga dentro del cuarto día hábil del mes siguiente.' },
    LCT_131: { tipo: 'LEY', cita: 'Arts. 131 a 133 LCT', resumen: 'No se puede retener ni compensar la remuneración, salvo las deducciones autorizadas expresamente (aportes, cuotas sindicales, anticipos, entre otras). Esas deducciones no pueden superar el 20% de la remuneración del período (art. 133).' },
    LCT_132BIS: { tipo: 'LEY', cita: 'Art. 132 bis LCT', resumen: 'Si el empleador retuvo aportes y no los depositó, al extinguirse el contrato debe una sanción conminatoria mensual equivalente a la remuneración.' },
    LCT_140: { tipo: 'LEY', cita: 'Art. 140 LCT', resumen: 'Contenido obligatorio del recibo de haberes: remuneración, conceptos, deducciones y neto.' },
    LCT_52: { tipo: 'LEY', cita: 'Art. 52 LCT', resumen: 'Libro especial de sueldos (Libro de Sueldos Digital): registro obligatorio de las remuneraciones.' },
    LCT_256: { tipo: 'LEY', cita: 'Art. 256 LCT', resumen: 'Los créditos derivados de la relación laboral prescriben a los dos años.' },
    /* ---- Jornada y horas extra ---- */
    LCT_201: { tipo: 'LEY', cita: 'Art. 201 LCT', resumen: 'Las horas suplementarias llevan un recargo del 50% en días comunes. El recargo es del 100% en sábados después de las 13 h, domingos y feriados.' },
    LEY_11544: { tipo: 'LEY', cita: 'Ley 11.544 (jornada de trabajo)', resumen: 'Jornada máxima de 8 horas diarias y 48 semanales.' },
    DEC_484: { tipo: 'DECRETO', cita: 'Dec. 484/2000', resumen: 'Límite de horas suplementarias: 30 por mes y 200 por año, salvo autorización especial.' },
    LCT_197BIS: { tipo: 'LEY', cita: 'Art. 197 bis LCT (incorporado por Ley 27.802)', resumen: 'Banco de horas. Si existe un acuerdo escrito, las horas extra pueden compensarse con descanso, siempre que se respeten los descansos mínimos. Si no hay acuerdo, rige el recargo del art. 201.', verificar: true },
    PRACT_DIVISOR: { tipo: 'PRACTICA', cita: 'Valor hora del mensualizado (práctica y doctrina)', resumen: 'Se divide la remuneración mensual por las horas mensuales de la jornada pactada (por ejemplo, 200 h para 48 h semanales). Es un criterio habitual; no surge de un artículo expreso. El CCT o el acuerdo pueden fijar otro divisor.' },
    /* ---- Vacaciones e inasistencias ---- */
    LCT_150: { tipo: 'LEY', cita: 'Art. 150 LCT', resumen: 'Vacaciones anuales según la antigüedad al 31/12: 14 días corridos hasta 5 años; 21 de 5 a 10; 28 de 10 a 20; 35 desde 20 años.' },
    LCT_151: { tipo: 'LEY', cita: 'Art. 151 LCT', resumen: 'Para tener derecho a vacaciones completas hay que haber trabajado la mitad de los días hábiles del año. Si no se alcanza, corresponde 1 día cada 20 trabajados.' },
    LCT_154: { tipo: 'LEY', cita: 'Art. 154 LCT (texto según Ley 27.802)', resumen: 'Época de otorgamiento de las vacaciones. Según la doctrina, la reforma admite fraccionarlas por acuerdo en tramos de al menos 7 días y fija el aviso en 30 días.', verificar: true },
    LCT_155: { tipo: 'LEY', cita: 'Art. 155 LCT', resumen: 'Para el personal mensualizado, el día de vacaciones se paga dividiendo el sueldo por 25. De ahí surge el plus sobre el día ordinario (sueldo / 30).' },
    LCT_158: { tipo: 'LEY', cita: 'Art. 158 LCT', resumen: 'Licencias especiales pagas (nacimiento, matrimonio, fallecimiento, examen). Las ausencias que no encuadran en una licencia y no se justifican no se remuneran.' },
    /* ---- SAC ---- */
    LCT_121: { tipo: 'LEY', cita: 'Arts. 121 a 123 LCT', resumen: 'Sueldo anual complementario: se paga el 30/6 y el 18/12. Es proporcional si se trabajó menos tiempo o si se extingue el contrato.' },
    LEY_23041: { tipo: 'LEY', cita: 'Ley 23.041, art. 1', resumen: 'El SAC es el 50% de la mayor remuneración mensual devengada por todo concepto dentro de cada semestre.' },
    DEC_1078: { tipo: 'DECRETO', cita: 'Dec. 1078/84', resumen: 'Reglamenta el SAC. La proporcionalidad se calcula sobre el 50% de la mayor remuneración mensual nominal devengada en el semestre.' },
    DOC_SAC_HE: { tipo: 'DOCTRINA', cita: 'Doctrina sobre la base del SAC', resumen: 'Las horas extra habituales integran la mayor remuneración. Sobre las extraordinarias o esporádicas hay posiciones encontradas. Se puede elegir el criterio en Parámetros.' },
    /* ---- No remunerativos ---- */
    J_PEREZ: { tipo: 'JURIS', cita: 'CSJN, "Pérez, Aníbal Raúl c/ Disco S.A.", 01/09/2009', resumen: 'Declaró inconstitucional el art. 103 bis inc. c) LCT (vales alimentarios). Lo que se entrega como contraprestación del trabajo es remuneración (Convenio OIT 95).' },
    J_GONZALEZ: { tipo: 'JURIS', cita: 'CSJN, "González, Martín Nicolás c/ Polimat S.A.", 19/05/2010', resumen: 'Las asignaciones calificadas como no remunerativas por decreto tienen naturaleza salarial.' },
    J_DIAZ: { tipo: 'JURIS', cita: 'CSJN, "Díaz, Paulo Vicente c/ Cervecería y Maltería Quilmes S.A.", 04/06/2013', resumen: 'Las sumas pactadas como no remunerativas en un convenio colectivo homologado tienen carácter remuneratorio (art. 103 LCT y Convenio OIT 95).' },
    /* ---- Seguridad social ---- */
    LEY_24241_9: { tipo: 'LEY', cita: 'Ley 24.241, art. 9', resumen: 'Bases imponibles mínima y máxima para aportes, actualizadas por movilidad. Para el SAC, el tope se aplica en forma proporcional.' },
    RES_ANSES: { tipo: 'RESOL', cita: 'Resolución ANSES del período (topes de base imponible)', resumen: 'Fija los montos mínimo y máximo vigentes de cada mes (por ejemplo, Res. 327/2026 para diciembre de 2026).' },
    LEY_24241_11: { tipo: 'LEY', cita: 'Ley 24.241, art. 11', resumen: 'Aporte personal jubilatorio del 11%.' },
    LEY_19032: { tipo: 'LEY', cita: 'Ley 19.032, art. 8', resumen: 'Aporte personal al INSSJP (PAMI) del 3%.' },
    LEY_23660: { tipo: 'LEY', cita: 'Ley 23.660, art. 16', resumen: 'Obra social: aporte del trabajador del 3% y contribución del empleador del 6%.' },
    DEC_814: { tipo: 'DECRETO', cita: 'Dec. 814/01, art. 2 (texto según Ley 27.541, art. 19)', resumen: 'Contribuciones patronales unificadas: 20,40% para grandes empleadores de servicios y comercio; 18% para el resto.' },
    LEY_27541_22: { tipo: 'LEY', cita: 'Ley 27.541, art. 22', resumen: 'Detracción mensual de $7.003,68 por trabajador sobre la base de contribuciones. Es proporcional a la jornada y al SAC. Su vigencia tras la Ley 27.802 debe verificarse.', verificar: true },
    LEY_27802_RIFL: { tipo: 'LEY', cita: 'Ley 27.802 (RIFL) y Dec. 315/2026', resumen: 'Régimen de Incentivo a la Formalización Laboral: alícuotas reducidas durante 48 meses para relaciones nuevas registradas entre el 01/05/2026 y el 30/04/2027.', verificar: true },
    LEY_24557: { tipo: 'LEY', cita: 'Ley 24.557 (Riesgos del Trabajo)', resumen: 'Alícuota de ART según el contrato de afiliación: porcentaje sobre la remuneración más una suma fija por trabajador.' },
    DEC_1567: { tipo: 'DECRETO', cita: 'Dec. 1567/74', resumen: 'Seguro de vida obligatorio a cargo del empleador.' },
    LEY_11683_37: { tipo: 'LEY', cita: 'Ley 11.683, art. 37', resumen: 'Intereses resarcitorios por el pago fuera de término de obligaciones ante ARCA, incluidos los recursos de la seguridad social.' },
    F931: { tipo: 'RESOL', cita: 'Declaración jurada F.931 (ARCA)', resumen: 'Si cambia la remuneración imponible, los aportes o las contribuciones, hay que presentar una declaración rectificativa del período.' },
    /* ---- Sindical ---- */
    LEY_23551_38: { tipo: 'LEY', cita: 'Ley 23.551, art. 38', resumen: 'El empleador actúa como agente de retención de la cuota sindical de los afiliados y debe depositarla.' },
    LEY_14250_9: { tipo: 'LEY', cita: 'Ley 14.250, art. 9 (texto según Ley 27.802)', resumen: 'Las contribuciones solidarias previstas en convenios colectivos, para afiliados y no afiliados, tienen un tope del 2% de la remuneración. La cuota de afiliación queda fuera del tope. Reglamentación: Dec. 407/26 y Dec. 612/26.', verificar: true },
    LEY_20628: { tipo: 'LEY', cita: 'Ley de Impuesto a las Ganancias (t.o. 2019), 4ª categoría', resumen: 'Retención a cargo del empleador como agente de retención. No se recalcula en esta versión.' },
  };

  /* Fundamento por concepto: normas aplicables + regla en lenguaje claro */
  const FUND = {
    BASICO: { normas: ['ACUERDO', 'CCT', 'LCT_103', 'LCT_7', 'LCT_13'], regla: 'Básico pactado, con piso en el básico de convenio de la categoría, proporcional a la jornada. Si hay ingreso o egreso en el mes, se prorratea por días (divisor 30, práctica habitual).' },
    ANTIG: { normas: ['ACUERDO', 'CCT', 'LCT_8', 'LCT_7'], regla: 'Porcentaje por año de antigüedad del acuerdo, con piso en el porcentaje del CCT, por los años completos al cierre del período.' },
    ADIC_FIJO: { normas: ['ACUERDO', 'CCYC_959', 'LCT_12'], regla: 'Adicional pactado individualmente. Obliga mientras no se modifique por un acuerdo válido.' },
    PRESENT: { normas: ['ACUERDO', 'CCT', 'LCT_7'], regla: 'Porcentaje del acuerdo, con piso en el CCT, sobre básico + antigüedad + adicional. Se pierde si las inasistencias superan las toleradas por el convenio.' },
    HE50: { normas: ['LCT_201', 'LEY_11544', 'DEC_484', 'LCT_197BIS', 'PRACT_DIVISOR'], regla: 'Valor hora × (1 + recargo). El recargo mínimo legal es 50%; el acuerdo puede mejorarlo.' },
    HE100: { normas: ['LCT_201', 'LEY_11544', 'DEC_484', 'LCT_197BIS', 'PRACT_DIVISOR'], regla: 'Valor hora × (1 + recargo). El recargo mínimo legal es 100% (sábados después de las 13 h, domingos y feriados); el acuerdo puede mejorarlo.' },
    PLUS_VAC: { normas: ['LCT_150', 'LCT_151', 'LCT_154', 'LCT_155'], regla: 'Por cada día de vacaciones se paga la remuneración / 25 en lugar de / 30. La cantidad anual de días se controla contra el art. 150 LCT o contra lo pactado, si es mayor.' },
    INASIST: { normas: ['LCT_103', 'LCT_158'], regla: 'Las ausencias injustificadas no se remuneran: se descuenta el valor del día (remuneración / 30).' },
    SAC: { normas: ['LCT_121', 'LEY_23041', 'DEC_1078', 'DOC_SAC_HE'], regla: '50% de la mayor remuneración mensual del semestre, proporcional a los días trabajados.' },
    NOREM_FIJO: { normas: ['ACUERDO', 'CCT', 'LCT_103BIS', 'J_PEREZ', 'J_GONZALEZ', 'J_DIAZ'], regla: 'Suma pactada como no remunerativa: no lleva aportes jubilatorios. Existe riesgo de recalificación como remuneración según la jurisprudencia de la CSJN.' },
    TOT_REM: { normas: ['LCT_103', 'LCT_140'], regla: 'Suma de los conceptos remunerativos.' },
    TOT_NOREM: { normas: ['LCT_103BIS', 'LCT_140'], regla: 'Suma de los conceptos no remunerativos.' },
    JUB: { normas: ['LEY_24241_11', 'LEY_24241_9', 'RES_ANSES'], regla: '11% sobre la remuneración imponible con tope máximo. El SAC tiene tope proporcional.' },
    PAMI: { normas: ['LEY_19032', 'LEY_24241_9', 'RES_ANSES'], regla: '3% sobre la remuneración imponible con tope máximo.' },
    OS: { normas: ['LEY_23660', 'LEY_24241_9', 'RES_ANSES'], regla: '3% sobre la remuneración imponible con tope máximo.' },
    SIND: { normas: ['LEY_23551_38', 'LCT_131'], regla: 'Cuota de afiliación (solo para afiliados) según el porcentaje del estatuto o CCT.' },
    APORTE_CCT: { normas: ['LEY_14250_9', 'LCT_131'], regla: 'Contribución solidaria del convenio, con tope del 2% de la remuneración (Ley 27.802).' },
    GANANCIAS: { normas: ['LEY_20628'], regla: 'No se recalcula: se toma el importe de la nómina.' },
    OTRAS_DED: { normas: ['LCT_131'], regla: 'Solo se admiten las deducciones autorizadas por la ley, con tope del 20%.' },
    TOT_DED: { normas: ['LCT_131', 'LCT_140'], regla: 'Suma de las deducciones.' },
    NETO: { normas: ['LCT_140', 'LCT_74', 'LCT_128'], regla: 'Remunerativo + no remunerativo − deducciones.' },
    CONT_SS: { normas: ['DEC_814', 'LEY_27541_22', 'LEY_27802_RIFL'], regla: 'Alícuota del régimen sobre la remuneración, menos la detracción.' },
    CONT_OS: { normas: ['LEY_23660'], regla: '6% sobre la remuneración.' },
    ART: { normas: ['LEY_24557'], regla: 'Alícuota del contrato con la ART.' },
    SVO: { normas: ['DEC_1567'], regla: 'Prima fija por trabajador.' },
  };

  const TIPO_LABEL = { LEY: 'Ley', DECRETO: 'Decreto', RESOL: 'Resolución', CCT: 'Convenio', ACUERDO: 'Acuerdo individual', JURIS: 'Jurisprudencia', DOCTRINA: 'Doctrina', PRACTICA: 'Práctica habitual' };

  function fundamento(key) {
    const f = FUND[key] || { normas: [], regla: '' };
    return { regla: f.regla, normas: f.normas.map((id) => ({ id, ...N[id] })) };
  }
  const cite = (...ids) => ids.map((i) => N[i].cita).join('; ');

  /* Efecto laboral / previsional de una diferencia. dif = nómina − correcto */
  function efecto(row) {
    if (row.status !== 'DIF') return null;
    const k = row.key, s = row.section, menos = row.dif < 0;
    const out = { titulo: '', texto: '', normas: [] };
    if (row.derived) {
      out.titulo = 'Diferencia derivada';
      out.texto = 'Se corrige al corregir el concepto de origen. Su efecto laboral es el del concepto que la origina.';
      return out;
    }
    if (s === 'REM' || s === 'NOREM' || k === 'TOT_REM' || k === 'TOT_NOREM' || k === 'NETO') {
      if (menos) {
        out.titulo = 'Pago en defecto: crédito salarial del trabajador';
        out.texto = 'Hay que abonar la diferencia en la próxima liquidación o en una liquidación complementaria. El reclamo prescribe a los 2 años. Si cambia la remuneración imponible, hay que rectificar el F.931 y el Libro de Sueldos Digital, con los intereses que correspondan.';
        out.normas = ['LCT_74', 'LCT_128', 'LCT_256', 'LCT_52', 'F931', 'LEY_11683_37'];
      } else {
        out.titulo = 'Pago en exceso';
        out.texto = 'El empleador no puede descontarlo unilateralmente: solo dentro de las deducciones autorizadas y con el tope del 20%. Conviene documentar un acuerdo de devolución. Si el exceso se repite en el tiempo, el trabajador podría invocarlo como condición incorporada al contrato. Evaluar con asesoría legal antes de corregirlo.';
        out.normas = ['LCT_131', 'CCYC_959', 'LCT_12'];
      }
      if (k === 'NOREM_FIJO') out.texto += ' Además, la CSJN admite recalificar como remunerativas las sumas no remunerativas.';
      return out;
    }
    if (['JUB', 'PAMI', 'OS'].includes(k)) {
      out.titulo = menos ? 'Aporte retenido de menos' : 'Aporte retenido de más';
      out.texto = menos
        ? 'Como agente de retención, el empleador responde ante el sistema de seguridad social por el aporte no retenido. Hay que rectificar el F.931 e ingresar la diferencia con intereses resarcitorios.'
        : 'Es una retención indebida: hay que reintegrar la diferencia al trabajador y rectificar el F.931. El neto se pagó de menos.';
      out.normas = menos ? ['F931', 'LEY_11683_37', 'LEY_24241_9'] : ['LCT_131', 'F931', 'LEY_24241_9'];
      return out;
    }
    if (k === 'SIND' || k === 'APORTE_CCT') {
      out.titulo = menos ? 'Retención sindical de menos' : 'Retención sindical de más';
      out.texto = menos
        ? 'El empleador, como agente de retención, debe depositar ante la entidad sindical lo que correspondía retener.'
        : 'Hay que reintegrar al trabajador lo retenido de más. Para las contribuciones solidarias, verificar además el tope del 2% de la Ley 27.802.';
      out.normas = k === 'SIND' ? ['LEY_23551_38', 'LCT_131'] : ['LEY_14250_9', 'LCT_131'];
      return out;
    }
    if (k === 'OTRAS_DED' || k === 'TOT_DED') {
      out.titulo = 'Diferencia en deducciones';
      out.texto = 'Verificar que cada deducción esté autorizada y no supere el 20% de la remuneración.';
      out.normas = ['LCT_131'];
      return out;
    }
    if (s === 'EMP') {
      out.titulo = menos ? 'Contribución patronal ingresada de menos' : 'Contribución patronal ingresada de más';
      out.texto = menos
        ? 'Es una deuda con la seguridad social (ARCA): hay que rectificar el F.931 e ingresar la diferencia con intereses resarcitorios. No afecta el neto del trabajador.'
        : 'Pago en exceso ante ARCA: rectificar el F.931 y evaluar compensación o devolución. No afecta el neto del trabajador.';
      out.normas = ['F931', 'LEY_11683_37'];
      return out;
    }
    return null;
  }

  return { N, FUND, TIPO_LABEL, fundamento, efecto, cite };
});
