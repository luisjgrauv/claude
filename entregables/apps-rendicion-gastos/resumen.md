# Apps de rendición de gastos del personal — mercado argentino

Fecha de relevamiento: 2026-11-26. Fuentes públicas; varias son del proveedor o de revendedores (ver "Riesgos").

## 1. Recomendación

No hay una app que sea la mejor para todas las empresas. La elección depende de dos cosas: si la empresa usa tarjeta corporativa y qué ERP tiene.

- **Rindegastos**: la opción más completa para rendir gastos con comprobantes (viáticos, reintegros, fondos a rendir). Es la que mejor tiene documentado que valida los comprobantes ante ARCA (CUIT del emisor y CAE).
- **Mendel**: conviene si se pasa de rendir a posteriori a una tarjeta corporativa que aplica la política de gastos antes de cada compra. Es argentina; trabaja con Banco CMF y Banco BICE junto con Visa; controla el CAE de los comprobantes.
- **SAP Concur**: solo si la casa matriz ya lo usa o la empresa tiene SAP. Es el estándar global, pero no encontré documentado que valide comprobantes ante ARCA de forma nativa.

**Sugerencia para una empresa mediana argentina:** Rindegastos si los gastos se pagan con fondos propios o anticipos; Mendel si se puede pasar a tarjeta corporativa. En ambos casos, prueba piloto conectada al ERP antes de contratar.

## 2. Comparación

| Criterio | Rindegastos | Mendel | SAP Concur | Expensya / Rydoo / Pleo |
|---|---|---|---|---|
| Modelo | Rendición de comprobantes y reintegros | Tarjeta corporativa con plataforma de gastos | Gastos y viajes para grandes empresas | Gastos con foco en Europa |
| Validación ante ARCA (CUIT y CAE) | Sí, según el proveedor | Sí, controla CAE y lee factura A, según Crowe | No documentada de forma nativa | No documentada |
| Lectura de comprobantes con IA | Sí | Sí | Sí | Sí |
| Política de gasto | Al aprobar la rendición | Antes de la compra (límites por persona o proyecto) | Configurable y muy completa | Sí |
| Viajes | Limitado | Mendel Viajes (lanzado en 2026) | Muy completo (Concur Travel) | Variable |
| Integración con ERP local (Tango, Bejerman) | A validar | A validar | Natural con SAP; con ERP local requiere desarrollo | A validar |
| Valoración de usuarios | 4,9/5 (≈95 reseñas, Capterra) | Sin dato comparable | 4,3/5 (>2.200 reseñas) | Expensya 4,6/5 (G2) |
| Mejor uso | Pymes y medianas con muchas rendiciones | Empresas que centralizan el gasto en tarjeta | Multinacionales y grupos SAP | No recomendadas como primera opción local |

**Otras alternativas**
- **Módulo del propio ERP** (Tango, Bejerman, SAP S/4HANA): integra directo con la contabilidad; la carga móvil y la lectura con IA suelen ser más pobres.
- **Solución propia** (Power Apps, o Forms + Power Automate + Power BI): viable con pocos usuarios. No valida contra ARCA salvo que se desarrolle la conexión a sus servicios web; el mantenimiento depende de quien la armó.

## 3. Requisitos mínimos en Argentina

1. Validar el comprobante: CUIT del emisor activo, CAE válido y tipo de comprobante.
2. Tratar bien el IVA: factura A a nombre de la empresa da crédito fiscal; factura B, ticket o comprobante a nombre del empleado no. Es la mayor fuente de pérdida de crédito fiscal en las rendiciones.
3. Separar viáticos y gastos reembolsables, para documentar el criterio laboral y de Ganancias (un viático sin comprobantes puede discutirse como remuneración).
4. Exportar el asiento al plan de cuentas, con centro de costo, proyecto e IVA discriminado.
5. Conservar el comprobante digitalizado con trazabilidad: quién lo cargó, quién lo aprobó y cuándo.
6. Moneda extranjera: registrar el tipo de cambio aplicado y su fuente.

## 4. Riesgos y limitaciones

- **Fuentes**: buena parte de las funciones proviene de los propios proveedores, de consultoras que los revenden (Crowe vende ambos) o de prensa basada en comunicados. Las "150 horas por mes ahorradas" de Mendel son cifra de la empresa, no verificada.
- **Reseñas**: no comparables directamente; el tamaño de las muestras es muy distinto.
- **Integración con ERP**: es el punto que más falla. "Se integra con Tango o SAP" no garantiza compatibilidad con tu versión ni ausencia de desarrollo.
- **Pleo y Expensya**: que su cobertura en Argentina sea limitada es una **inferencia**; no encontré validación ARCA ni presencia local. **Duda**: confirmar.
- **Precios**: **Dato faltante**. No hay precios públicos actualizados para Argentina; cotizan por usuario.
- **Normativa**: el tratamiento de IVA y viáticos depende del caso. Validar la configuración de reglas con el asesor impositivo.

## 5. Supuestos

- Empresa argentina responsable inscripta en IVA, con empleados que rinden viáticos, reintegros o fondos a rendir.
- La prioridad es el control fiscal y contable, no solo la comodidad del empleado.

## 6. Próximo paso

Datos necesarios para afinar la recomendación:
1. ERP en uso.
2. Cantidad aproximada de empleados que rinden y rendiciones por mes.
3. Si tienen o aceptarían tarjeta corporativa.

Con eso: matriz de evaluación ponderada y guion de prueba piloto (factura A y B, gasto en USD, rechazo por política, exportación del asiento).

## Fuentes

- [Rindegastos – documentos válidos para ARCA](https://blog.rindegastos.com/es-ar/rendicion-de-gastos-que-documentos-necesitas-en-argentina)
- [The Standard CIO – Rindegastos y validación ARCA](https://thestandardcio.com/2025/04/29/rindegastos-simplifica-gestion)
- [Crowe – Rindegastos](https://www.crowe.com/ar/services/technology-solutions/rindegastos)
- [Crowe – Mendel](https://www.crowe.com/ar/services/technology-solutions/mendel)
- [Mercado – Mendel Viajes](https://mercado.com.ar/finanzas/mendel-presento-mendel-viajes-para-integrar-reservas-politicas-y-gastos-corporativos-con-ia)
- [ITSitio – Mendel, Visa y Banco CMF](https://www.itsitio.com/ar/fintech/finanzas-corporativas-e-ia-mendel-visa-y-banco-cmf-ya-superan-las-27-000-tarjetas-en-argentina/)
- [Los Andes – gestión de gastos con IA (jul-2026)](https://www.losandes.com.ar/economia/de-la-rendicion-manual-al-control-tiempo-real-ia-asi-esta-cambia-la-gestion-gastos-corporativos-n5999232)
- [GetApp – Concur vs Rindegastos](https://www.getapp.co.nz/compare/411/2061006/concur-expense/vs/rindegastos)
- [Capterra – Rindegastos](https://www.capterra.com/p/264791/Rindegastos/reviews/Capterra___4870433)
- [G2 – Expensya vs Pleo](https://www.g2.com/compare/expensya-expensya-vs-pleo)
- [Duotach – automatizar rendiciones](https://duotach.com/blog/automatizar-rendiciones-gastos)
- [Comparasoftware – gestión de gastos AR](https://www.comparasoftware.com.ar/gestion-de-gastos)
