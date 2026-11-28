# Software Design Document (SDD) — Sistema de Planilla Quincenal `PLANILLA_2026`

**Organización:** Grupo Decorm (El Salvador)  
**Versión:** 1.0.0  
**Fecha:** 27 de noviembre de 2026  
**Stack:** React (Vite + TypeScript + Tailwind + shadcn/ui) + Google Apps Script (V8) + Google Sheets (Libro aislado `PLANILLA_2026`)  
**Alcance inicial:** 20 empleados, pago quincenal en USD, empresa con 10 o más colaboradores (aplica INCAF 1%).

---

## 1. Propósito y Decisión Arquitectónica Previa

El sistema `PLANILLA_2026` gestiona el ciclo quincenal completo de nómina de Grupo Decorm —desde la captura de novedades hasta el cálculo legal, aprobación jerárquica, emisión de boletas PDF y conciliación contable/previsional— bajo un principio estricto de **aislamiento de datos personales sensibles**.

### Aislamiento respecto a DICORMS Inventario
- **Libro independiente:** `PLANILLA_2026` reside en un archivo de Google Sheets separado del libro maestro de inventario DICORMS, con su propio proyecto y despliegue de Google Apps Script.
- **Motivo:** Los salarios, DUI, NIT, cuentas bancarias y descuentos son datos confidenciales. Un error de permisos en el libro operativo de inventario jamás debe exponer la nómina.
- **Puente analítico seguro:** La integración con DICORMS para el KPI de *mano de obra + materiales por puerta* se realiza únicamente por **llave de centro de costo (`Taller Central`, `Santa Ana`, `Sonsonate`)** consumiendo totales agregados de `AGENDA_PUERTAS`, sin exponer montos individuales.

### Motor de cálculo en servidor (vs. fórmulas en Sheets)
A diferencia de inventario (donde Sheets evalúa fórmulas), en planilla **Google Apps Script ejecuta el cálculo y persiste valores inmutables (snapshot)** en `PLN_CALCULO` y `PLN_PATRONAL`:
1. Las tasas y tramos legales se aplican una sola vez por periodo, con redondeo `round2()` por concepto antes de sumar (evita desfases de centavo como el caso de \$205.00 − \$27.32 = \$177.68).
2. Un cambio futuro en leyes (ISSS, AFP, ISR o salario mínimo) nunca altera planillas aprobadas o cerradas.
3. El motor admite pruebas unitarias reproducibles (`runCalcUnitTests()`) directamente en Apps Script.

---

## 2. Arquitectura del Sistema

```mermaid
flowchart LR
  UI["React SPA (Vite + TS + TanStack Query)"] -->|"POST text/plain (JSON + HMAC Token)"| GAS["Apps Script Web App (Router -> Auth -> Authz)"]
  GAS --> LOCK["LockService + _TXN (Idempotencia)"]
  LOCK --> CALC["CalcEngine 2026 SV (Servidor)"]
  LOCK --> SVC["Servicios CRUD & Flujo Estados"]
  CALC --> REPO["SheetRepo (Repository Pattern)"]
  SVC --> REPO
  REPO --> SS["Google Sheets: PLANILLA_2026"]
  UI --> PDF["@react-pdf/renderer + JSZip (Cliente)"]
```

### Componentes clave
- **Frontend (React + Vite + TS):** TanStack Query (caché en memoria, nunca `localStorage` para salarios), TanStack Table, React Hook Form + Zod, shadcn/ui + Tailwind, Recharts, `@react-pdf/renderer`, `jszip` + `file-saver`, React Router con guardas por rol.
- **Backend (`PLANILLA_2026_AppsScript.js`):** Router `doPost` con sobre estándar (`{ ok, action, requestId, data, error, meta }`), `Content-Type: text/plain` para evitar preflight CORS/302, autenticación HMAC-SHA256 de 8 horas, control de concurrencia con `LockService.getScriptLock()`, deduplicación mediante `_TXN` y trazabilidad completa en `_LOG`.
- **Persistencia (`PLANILLA_2026`):** Hojas protegidas con acceso directo restringido únicamente al propietario técnico y a Manuel Ruiz Calvio; las modificaciones ocurren exclusivamente a través del script.

---

## 3. Roles, Jerarquía y Matriz de Permisos (RBAC)

Se incorpora explícitamente la regla de negocio solicitada: **Manuel (`owner`), Rocío (`finanzas`) y Daniela (`asistente`) pueden generar boletas PDF** (para `asistente`, habilitado una vez el periodo alcanza estado `Aprobada` o superior) y el backend expone el **CRUD completo** con validación estricta en servidor.

| Módulo / Capacidad | `owner` (Manuel Ruiz) | `finanzas` (Rocío) | `asistente` (Daniela Flores) | `admin_tech` (Cristian) |
| :--- | :--- | :--- | :--- | :--- |
| `EMPLEADOS` (datos y salario) | CRUD | CRU | Lectura limitada (nombre, cargo, taller; sin montos) | Estructura sin montos (`ADMIN_TECH_CAN_VIEW_AMOUNTS = false`) |
| `PLN_NOVEDADES` | R | CRUD | CRUD (periodos en `Borrador`) | — |
| Calcular planilla | R | Ejecutar | — | — |
| Revisar planilla | R | Marca `Revisada` | — | — |
| Aprobar / Cerrar / Reabrir | Marca `Aprobada`, `Cerrada` y Reabre | Marca `Pagada` | — | — |
| Boletas PDF (`boletas.data` / entrega) | Todas | Todas | Habilitado (periodos `Aprobada`/`Pagada`/`Cerrada`) | — |
| Dashboard | Ejecutivo (5 KPIs + pasivos) | Completo | Operativo (completitud y ausentismo, sin \$) | Técnico (`_LOG` y estado) |
| Parámetros legales (`PLN_CONFIG`) | R | CRU (con confirmación) | — | CRUD (con confirmación) |
| Usuarios y Bitácora (`_USERS`, `_LOG`) | R | R | — | CRUD usuarios / R bitácora |

### Flujo de Estados y Separación de Funciones

```mermaid
stateDiagram-v2
  [*] --> Borrador: finanzas / owner (periodos.open)
  Borrador --> Calculada: finanzas (planilla.calcular)
  Calculada --> Revisada: finanzas (planilla.setEstado)
  Revisada --> Aprobada: owner (congela snapshot + código verif.)
  Aprobada --> Pagada: finanzas (planilla.setEstado)
  Pagada --> Cerrada: owner (dispara respaldo Drive)
  Revisada --> Borrador: finanzas / owner (devolver con comentario)
  Aprobada --> Borrador: owner (devolver con comentario)
  Cerrada --> Borrador: owner (periodos.reopen + motivo obligatorio en _LOG)
```

---

## 4. Modelo de Datos (`PLANILLA_2026`)

| Hoja | Propósito | Llave Primaria | Quién escribe |
| :--- | :--- | :--- | :--- |
| `EMPLEADOS` | Maestro de personal (sin borrado físico; baja cambia `estado = Retirado`) | `id_empleado` (`EMP-001`) | Script (`owner`, `finanzas`) |
| `PLN_NOVEDADES` | Captura quincenal de días, horas extra, comisiones, adelantos y descuentos | `llave_periodo_emp` (`periodo\|id_empleado`) | Script (`asistente`, `finanzas`) |
| `PLN_PERIODOS` | Ciclo de vida de cada quincena, firmas de aprobación y `snapshot_config_json` | `periodo` (`2026-11-Q1`) | Script (`owner`, `finanzas`) |
| `PLN_CALCULO` | Snapshot inmutable de devengos, retenciones, líquido, código de verificación y entrega | `llave_periodo_emp` | Script (`planilla.calcular`) |
| `PLN_PATRONAL` | Cargas patronales (ISSS, AFP, INCAF) y provisiones quincenales | `llave_periodo_emp` | Script (`planilla.calcular`) |
| `_USERS` | Cuentas, rol, `salt`, `pin_hash` (SHA-256), intentos fallidos y bloqueo temporal | `user_id` | Script (`admin_tech` / Auth) |
| `_LOG` | Bitácora inmutable de auditoría (`user_id`, `action`, `before_json`, `after_json`) | `log_id` | Script (sistema) |
| `_TXN` | Registro de idempotencia para evitar duplicación de mutaciones ante reintentos | `request_id` | Script (router) |

Los parámetros legales vigentes se almacenan en `PropertiesService` (`PLN_CONFIG_JSON`) y quedan congelados dentro de `PLN_PERIODOS.snapshot_config_json` en cada cálculo.

---

## 5. Normativa Legal El Salvador 2026 (Verificada)

| Parámetro | Valor 2026 | Regla de aplicación en `CalcEngine` |
| :--- | :--- | :--- |
| ISSS Empleado / Patronal | 3.00% / 7.50% | Sobre `MIN(bruto, \$500.00)` por quincena (tope mensual \$1,000.00). |
| AFP Empleado / Patronal | 7.25% / 8.75% | Sin tope de cotización (Art. 14 Ley Integral del Sistema de Pensiones). |
| INCAF (antes INSAFORP) | 1.00% patronal | Aplica sobre bruto cuando `empleados_activos >= 10`. |
| Salario mínimo (Ind./Com./Serv.) | \$408.80 / mes | Decreto N.º 12 (vigente desde 1 jun 2025). Dispara alerta en `controles.get`. |
| Horas extra diurnas / nocturnas | +100% (2.0x) / +150% (2.5x) | `(salario / 30 / 8) * horas * (1 + recargo)`. |
| ISR Quincenal (Decreto Ej. N.º 10 de 2025) | Tramo I: hasta \$275.00 exento | Tramo II (\$275.01–\$447.62): 10% sobre exceso de \$275.00 + **\$8.83**; Tramo III (\$447.63–\$1,019.05): 20% sobre exceso de \$447.62 + **\$30.00**; Tramo IV (desde \$1,019.06): 30% sobre exceso de \$1,019.05 + **\$144.28**. |
| Provisiones quincenales | Aguinaldo, Vacaciones, Indemnización | Aguinaldo 15/19/21 días según antigüedad ÷ 24; Vacaciones 15 días × 1.30 ÷ 24; Indemnización opcional (`salario / 24`). |

---

## 6. Contrato API (`POST text/plain`)

Todas las llamadas se envían como `POST` a la URL del Web App con cabecera `Content-Type: text/plain;charset=utf-8`.

### Sobre de solicitud y respuesta
```json
// Request
{
  "action": "planilla.calcular",
  "token": "<base64url_payload>.<hmac_sha256_sig>",
  "requestId": "req-20261115-9f2a",
  "payload": { "periodo": "2026-11-Q1" }
}

// Response
{
  "ok": true,
  "action": "planilla.calcular",
  "requestId": "req-20261115-9f2a",
  "duplicated": false,
  "data": { "...": "..." },
  "meta": { "serverTime": "2026-11-28T04:30:00.000Z", "role": "finanzas", "elapsedMs": 842 }
}
```

### Catálogo completo de endpoints

| Acción | Roles permitidos | Mutación | Descripción |
| :--- | :--- | :--- | :--- |
| `auth.login` | Público | Sí | Valida usuario + PIN 6 dígitos; emite token HMAC de 8 h; bloquea tras 5 fallos. |
| `auth.me` / `auth.logout` | Todos autenticados | No / Sí | Devuelve perfil, permisos efectivos y `canViewAmounts`; registra cierre en `_LOG`. |
| `empleados.list` | `owner`, `finanzas`, `asistente`, `admin_tech` | No | Lista empleados filtrable por `estado` y `centro_costo` (enmascara montos según rol). |
| `empleados.create` | `owner`, `finanzas` | Sí | Crea empleado con ID inmutable (`EMP-XXX`). |
| `empleados.update` | `owner`, `finanzas` | Sí | Actualiza ficha y registra cambio salarial (antes/después) en `_LOG`. |
| `empleados.baja` | `owner` | Sí | Baja lógica (`estado = Retirado`); nunca elimina filas históricas. |
| `periodos.list` | Todos | No | Lista periodos por año. |
| `periodos.open` | `owner`, `finanzas` | Sí | Abre quincena (`YYYY-MM-Q1/Q2`) en estado `Borrador`. |
| `periodos.close` / `periodos.reopen` | `owner` | Sí | Cierra periodo (con respaldo en Drive) o reabre con motivo obligatorio en `_LOG`. |
| `novedades.list` | `owner`, `finanzas`, `asistente` | No | Obtiene incidencias del periodo. |
| `novedades.upsert` / `novedades.batch` | `finanzas`, `asistente` | Sí | Guarda una o varias filas en `Borrador`; exige `concepto_descuento` si `otros_descuentos > 0`. |
| `novedades.copiarAnterior` | `finanzas`, `asistente` | Sí | Clona plantilla base de la quincena anterior para acelerar captura (< 2 min). |
| `planilla.calcular` | `finanzas` | Sí | Ejecuta `CalcEngine` en transacción atómica, persiste snapshot y pasa a `Calculada`. |
| `planilla.get` | `owner`, `finanzas` | No | Devuelve cabecera, totales, controles, detalle de cálculo y cargas patronales. |
| `planilla.setEstado` | `owner`, `finanzas` | Sí | Valida transición en matriz de separación de funciones y controles en 0 antes de aprobar. |
| `boletas.data` | `owner`, `finanzas`, `asistente` | No | Entrega JSON listo para PDF desde el snapshot (incluye `liquido_en_letras` y `codigo_verificacion`). |
| `boletas.marcarEntregada` | `owner`, `finanzas`, `asistente` | Sí | Registra fecha y usuario de entrega/firma física de boleta. |
| `dashboard.get` | Todos | No | Devuelve KPIs segmentados por rol (ejecutivo, completo, operativo sin \$, técnico). |
| `controles.get` | `owner`, `finanzas` | No | Evalúa los 4 controles bloqueantes + resumen previsional (ISSS, AFP, INCAF, ISR). |
| `config.get` / `config.set` | `owner`(R), `finanzas`, `admin_tech` | No / Sí | Consulta o actualiza parámetros 2026 con `confirmado: true` y registro en `_LOG`. |
| `export.bancario` / `export.previsional` | `finanzas` | No | Genera arreglos estructurados para archivo de pago bancario y planilla OVISSS/AFP. |
| `users.list` / `users.upsert` / `log.list` | `admin_tech` (CRUD), `owner`/`finanzas` (R) | No / Sí | Gestión de cuentas/PIN y lectura de bitácora de auditoría. |

---

## 7. Diseño UX/UI del Frontend React

### Principio rector: Asistente de Periodo por Rol
La pantalla principal presenta una barra de progreso lineal de 6 pasos (`Novedades -> Calcular -> Revisar -> Aprobar -> Pagar -> Boletas`) y destaca **un único botón primario** según el rol autenticado:
- **Daniela (`asistente`):** *"Capturar novedades Q2 noviembre (X de 20 completos)"* y acceso a generación de boletas en periodos aprobados.
- **Rocío (`finanzas`):** *"Calcular planilla"*, *"Revisar alertas"* o *"Marcar como Pagada y descargar lote"*.
- **Manuel (`owner`):** Tarjeta móvil de una pantalla con bruto, líquido, cargas, caja requerida y botones **Aprobar** / **Devolver con comentario**.

### Reglas operativas de UX
- **Grilla rápida en Novedades:** Navegación con `Tab`/`Enter`, autoguardado por fila con debounce (`novedades.upsert`), indicador *"Guardado ✓"* y botón *"Copiar quincena anterior"*.
- **Enmascaramiento en pantalla (`••••`):** Toggle global de privacidad para ocultar montos cuando Manuel o Rocío proyectan en reunión.
- **Búsqueda global (`Ctrl+K`):** Salto directo a empleado, periodo o boleta.
- **Skeletons y optimismo controlado:** Skeletons durante llamadas de 1–3 s a Apps Script; confirmación modal únicamente en acciones irreversibles (aprobar, cerrar, reabrir, cambiar tasas).
- **Cero caché persistente de salarios:** TanStack Query mantiene datos únicamente en RAM y ejecuta `queryClient.clear()` en `logout` o expiración de 8 h.

---

## 8. Especificación de Boletas PDF (Cliente)

El cliente construye los PDFs con `@react-pdf/renderer` (texto seleccionable, cero carga al servidor):
1. **Individual (media carta):** Vista previa en vivo y descarga `BOL_<periodo>_<id>_<apellido>.pdf`.
2. **Selección múltiple (ZIP):** `JSZip` + `file-saver` en lotes de 10 a 20 boletas con barra de progreso para envío por WhatsApp/correo.
3. **Lote de impresión:** Un solo PDF tamaño carta con 2 boletas por página y línea punteada de corte.
4. **Contenido obligatorio:** Encabezado `GRUPO DECORM`, periodo, fecha de pago, ID empleado, DUI parcial (`****-1234`), cargo, taller, ingresos desglosados, descuentos separados (ISSS, AFP, ISR, adelantos, otros con concepto), líquido en cifras y en letras (`numeroALetrasUSD_`), firma de Manuel Ruiz Calvio, firma del empleado, estado de entrega y código de verificación (`PLN-2026-11-Q1-EMP001-XXXX`).

---

## 9. Seguridad, Respaldos y Operación

| Riesgo | Mitigación implementada |
| :--- | :--- |
| Web App desplegado como "Cualquier persona" | Token HMAC-SHA256 con expiración de 8 h + PIN de 6 dígitos con salt y SHA-256 + verificación RBAC en cada acción en servidor. |
| Fuerza bruta al PIN | Bloqueo automático de 15 minutos tras 5 intentos fallidos, registrado en `_LOG`. |
| Concurrencia / doble clic | `LockService.getScriptLock()` + tabla `_TXN` indexada por `requestId`. |
| Edición manual accidental en Google Sheets | Protección de hojas activada; acceso a Drive limitado a propietario y Manuel. |
| Pérdida de datos | Trigger diario (`triggerRespaldoDiario`) y copia automática en Drive al ejecutar `Cerrada` (`BACKUP_FOLDER_ID` en `ScriptProperties`). |

---

## 10. Plan de Implementación y Criterios de Aceptación

| Fase | Duración | Entregable | Criterio de salida |
| :--- | :--- | :--- | :--- |
| **F0** | 1 semana | Libro `PLANILLA_2026`, `setupPlanillaWorkbook()`, despliegue Web App y `runCalcUnitTests()` | 100% de pruebas unitarias en verde (incluyendo caso \$205.00 -> \$177.68 exacto). |
| **F1** | 2 semanas | React: Login PIN, `EMPLEADOS` CRUD, grilla `PLN_NOVEDADES`, `planilla.calcular` y detalle | Daniela captura 20 empleados en < 2 min y Rocío calcula sin errores. |
| **F2** | 2 semanas | Flujo de estados, vista móvil de aprobación para Manuel y boletas PDF (individual + ZIP + 2x carta) | Ciclo `Borrador -> Cerrada` completo con verificación de código en boleta. |
| **F3** | 2 semanas | Dashboards por rol, `PLN_CONTROLES`, exportes bancario/OVISSS y provisiones | Cuadres en 0 y archivo bancario validado por finanzas. |
| **F4** | 1 semana | Quincena en paralelo (Excel actual vs. `PLANILLA_2026`), triggers de respaldo y capacitación | Diferencia de \$0.00 entre Excel actual y sistema antes del corte definitivo. |

### Decisiones pendientes antes de producción (F0)
1. **Regla de días faltantes (`PRORRATEAR_DIAS_FALTANTES`):** Confirmar si 13 días laborados prorratean `(salario / 30) * 13` o si mantienen quincena completa cuando las ausencias son justificadas.
2. **Tipo de salario:** Confirmar si algún colaborador trabaja por jornal diario (para activar multiplicador directo `tarifa_diaria * dias_laborados`).
3. **Política de indemnización:** Confirmar si `incluir_prov_indemnizacion` queda en `true` (reserva mensual/quincenal de pasivo laboral) o `false`.
4. **Carpeta de respaldo:** Configurar `BACKUP_FOLDER_ID` en `ScriptProperties` y reemplazar los 4 PIN temporales sembrados por `setupPlanillaWorkbook()`.
