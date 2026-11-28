# PLANILLA 2026 — Frontend UI React (Grupo Decorm)

Sistema de Gestión de Nómina Quincenal para **Grupo Decorm (El Salvador)**, desarrollado bajo principios estrictos de **Clean Code**, separación de funciones (RBAC), confidencialidad de datos personales sensibles y motor de cálculo determinístico en servidor conectado a **Google Sheets** mediante **Google Apps Script (V8)**.

---

## 1. Stack Tecnológico y Arquitectura

- **Framework:** React 18 + Vite 6 + TypeScript (Modo estricto)
- **Estilos:** Tailwind CSS con paleta corporativa y tipografía financiera optimizada
- **Iconografía:** Lucide React
- **Arquitectura de Software (Clean Architecture):**
  - `src/domain/`: Reglas de negocio puras, motor de cálculo quincenal El Salvador 2026 (`PayrollCalcEngine`), conversor a letras en USD (`numeroALetrasUSD`), y matriz RBAC (`permissions.ts`).
  - `src/types/`: Definición estricta de contratos, modelos de datos y esquemas de petición/respuesta.
  - `src/services/`: Capa de infraestructura. Cliente HTTP `AppsScriptClient` (`POST text/plain;charset=utf-8`, `requestId` para idempotencia, HMAC token) y simulador en memoria `MockAppsScriptBackend`.
  - `src/context/`: Gestión de estado de sesión (`AuthContext`) y operaciones de nómina (`PayrollContext`).
  - `src/components/`: Componentes modulares reutilizables organizados por dominio funcional (`common`, `novedades`, `employees`, `planilla`, `boletas`, `dashboard`).
  - `tests/`: Batería exhaustiva de pruebas unitarias, de carga/estrés y multisesión concurrente con **Vitest**.

---

## 2. Roles, Credenciales Demo y Matriz de Permisos

El sistema cuenta con 4 roles preconfigurados según la especificación del SDD:

| Usuario | Nombre | Rol | PIN Demo | Capacidades Principales |
| :--- | :--- | :--- | :--- | :--- |
| `manuel` | Manuel Ruiz Calvio | `owner` | `100001` | Aprobación final ejecutiva, cierre/reapertura de quincenas, baja lógica de personal, emisión de boletas, visión total. |
| `rocio` | Rocío Maribel Salazar | `finanzas` | `200002` | Cálculo de nómina en servidor, verificación de controles en cero, dispersión bancaria (`Pagada`), boletas. |
| `daniela` | Daniela Stephanie Flores | `asistente` | `300003` | Captura rápida de novedades (días, extras, comisiones, adelantos). Emisión de boletas PDF (en periodos aprobados). **Salarios enmascarados**. |
| `cristian` | Cristian Cajul | `admin_tech` | `400004` | Auditoría de bitácora inmutable (`_LOG`), gestión de usuarios y parámetros técnicos. |

---

## 3. Normativa Legal El Salvador 2026 Implementada

1. **ISSS:** 3.00% empleado / 7.50% patronal con tope quincenal de \$500.00 (\$1,000.00 mensual).
2. **AFP:** 7.25% empleado / 8.75% patronal sin tope de cotización (Ley Integral de Pensiones Art. 14).
3. **INCAF:** 1.00% patronal aplicable cuando la empresa tiene 10 o más colaboradores activos (Grupo Decorm = 20 colaboradores).
4. **ISR Quincenal (Decreto Ejecutivo N.º 10 de 2025):**
   - **Tramo I:** Hasta \$275.00 exento (0%).
   - **Tramo II:** \$275.01 a \$447.62 -> 10% sobre exceso de \$275.00 + \$8.83 cuota fija.
   - **Tramo III:** \$447.63 a \$1,019.05 -> 20% sobre exceso de \$447.62 + \$30.00 cuota fija.
   - **Tramo IV:** Más de \$1,019.05 -> 30% sobre exceso de \$1,019.05 + \$144.28 cuota fija.
5. **Horas Extras:** Diurnas +100% recargo (2.0x) y Nocturnas +150% recargo (2.5x).
6. **Redondeo `round2()` por concepto:** Evita el error acumulativo de centavos (ejemplo exacto: \$205.00 bruto − \$27.32 retenciones = **\$177.68 líquido exacto**).

---

## 4. Conexión con Google Sheets y Google Apps Script

El cliente (`AppsScriptClient.ts`) soporta dos modos conmutables al instante desde el botón de configuración (⚙️):
1. **Modo Demo / Offline:** Utiliza el backend simulador fiel en memoria que ejecuta toda la lógica de `planilla_2026_appsscript.js`.
2. **Modo Google Apps Script Live:** Conexión directa mediante `fetch(APPS_SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: ... })`.
   - Utiliza `text/plain` para sortear preflight CORS y manejar redirecciones 302 de Google transparentemente.
   - Incluye `requestId` único por petición para garantizar **idempotencia** contra la hoja `_TXN`.

---

## 5. Pruebas Automatizadas

El proyecto incluye 3 suites de pruebas automatizadas con **17 pruebas pasando al 100%**:

```bash
# Ejecutar todas las pruebas
pnpm test

# Ejecutar pruebas unitarias de cálculo y permisos
pnpm test tests/unit/calcEngine.test.ts
pnpm test tests/unit/permissions.test.ts

# Ejecutar pruebas de soporte de carga (Load / Stress)
pnpm test:load

# Ejecutar pruebas de multisesión y concurrencia
pnpm test:multisession

# Compilar para producción
pnpm build
```

### Resumen de Pruebas:
- **Unit Tests:** Valida el caso real de \$205.00 -> \$177.68, Tramo II de ISR con cuota fija de \$8.83, tope de ISSS en \$500.00, conversión de montos a letras en español y RBAC.
- **Load & Stress Tests:** Evalúa ráfagas de 50 peticiones simultáneas, mutaciones masivas por lotes para 20 empleados, deduplicación de transacciones repetidas y tiempos de respuesta inferiores a 3 segundos.
- **Multi-session Tests:** Verifica 4 sesiones simultáneas aisladas (Manuel, Rocío, Daniela, Cristian), previene ataques de elevación de privilegios, valida enmascaramiento estricto de salarios y comprueba el bloqueo automático de 15 minutos tras 5 intentos fallidos de PIN.

---

## 6. Ejecución en Desarrollo

```bash
cd UI-React
pnpm install
pnpm dev
```

Abre tu navegador en `http://localhost:5173`.
