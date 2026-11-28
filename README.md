# Sistema Planillero Grupo Decorm 2026 (El Salvador)

Sistema integral de gestión de nómina quincenal para **Grupo Decorm**, desarrollado en **React 18 + Vite + TypeScript + Tailwind CSS** conectado con **Google Sheets & Google Apps Script V8**.

---

## 🚀 Características Principales

1. **Flujo de Planilla en 6 Pasos (Separación de Funciones)**:
   - `Borrador` ➔ `Calculada` ➔ `Revisada` ➔ `Aprobada` (Firma Digital Manuel) ➔ `Pagada` ➔ `Cerrada` (Inmutable).
2. **Grilla Rápida de Novedades (FastEditableGrid)**:
   - Densidad optimizada (filas de 44px, navegación tipo Excel con `Tab` / `Enter`).
   - Sticky header y columnas fijas, inputs sin borde invasivo y 4 estados de guardado en vivo (*Sin cambios*, *Guardando...*, *Guardado*, *Error*).
   - Barra fija inferior con totales en tiempo real y botón de avance directo a cálculo.
3. **Control y Descuentos de Ley Parametrizables**:
   - Checkbox **Aplica ISSS** (3% laboral con tope quincenal $500, 7.5% patronal).
   - Checkbox **Aplica AFP** (7.25% laboral Crecer/Confía, 8.75% patronal).
   - Régimen de **Renta (ISR)**:
     - Tabla general quincenal El Salvador 2026 (4 tramos de ley).
     - Retención fija del 10% (Servicios Profesionales sin beneficios de ley).
     - Exento ($0.00).
4. **Roles y Autenticación con PIN Universal `123456`**:
   - `owner` (**Manuel Ruiz Calvio**): Director General, aprobación ejecutiva, snapshot inmutable y cambio de PIN.
   - `finanzas` (**Rocío Maribel Salazar**): Jefa de Finanzas, cálculo quincenal, novedades y cambio de PIN.
   - `ventas` / `asistente` (**Daniela Stephanie Flores**): Operación de planilla, registro de empleados y captura de novedades.
   - `admin_tech` (**Cristian Cajul**): Administración técnica, gestión de usuarios en `_USERS` y cambio de PIN.
5. **Emisión de Boletas Oficiales en Media Carta**:
   - Cumplimiento de normativa salvadoreña con firma digital, código de verificación hash `PLN-YYYY-MM-QX-EMPX-XXXX`, y línea de corte punteada.
6. **Seguridad y Confidencialidad**:
   - La URL de Google Apps Script se gestiona estrictamente vía variables de entorno (`.env.local`), aislada del código y nunca expuesta en pantalla.

---

## 🛠️ Instalación y Ejecución Local

```bash
# 1. Instalar dependencias
pnpm install

# 2. Configurar variable de entorno
cp .env.example .env.local
# En .env.local colocar la URL de despliegue de Apps Script Web App:
# VITE_APPS_SCRIPT_URL=https://script.google.com/macros/s/.../exec

# 3. Iniciar entorno de desarrollo
pnpm dev

# 4. Ejecutar pruebas unitarias, de carga y multisesión
pnpm test

# 5. Compilar para producción
pnpm build
```

---

## 📁 Estructura del Proyecto

```
UI-React/
├── backend/
│   ├── planilla_2026_appsscript.js   # Backend completo para Google Apps Script
│   └── sdd_planilla_grupo_decorm.md  # Especificación de Diseño de Software (SDD)
├── src/
│   ├── components/
│   │   ├── auth/LoginView.tsx        # Acceso con PIN universal y selección rápida
│   │   ├── common/Navbar.tsx         # Barra superior con roles y selector quincenal
│   │   ├── novedades/FastEditableGrid.tsx # Grilla de alta velocidad tipo hoja de cálculo
│   │   ├── employees/EmployeeTable.tsx    # Maestro de personal con checks de ley
│   │   ├── planilla/PlanillaReviewView.tsx # Revisión y autorización de nómina
│   │   └── boletas/BoletasView.tsx   # Previsualización e impresión de boletas
│   ├── domain/
│   │   ├── calcEngine.ts             # Motor de cálculo tributario y previsional SV 2026
│   │   ├── permissions.ts            # Matriz RBAC y transiciones de estado
│   │   └── numberToWords.ts          # Conversor de divisas USD a letras en español
│   ├── services/
│   │   ├── appsScriptClient.ts       # Cliente HTTP POST con requestId idempotente
│   │   └── mockAppsScriptBackend.ts  # Simulador 100% offline para pruebas y demo
│   └── types/
│       ├── payroll.types.ts          # Contratos de datos de empleados y planillas
│       └── api.types.ts              # Payloads de comunicación
└── tests/
    ├── unit/                         # Pruebas unitarias de cálculo y permisos
    ├── load/                         # Pruebas de estrés y soporte de carga (100+ reqs)
    ├── multisession/                 # Pruebas de concurrencia y aislamiento de roles
    └── whitebox/                     # Pruebas de caja blanca de boletas PDF
```

---

## 📜 Licencia
Propiedad confidencial de **Grupo Decorm** · Todos los derechos reservados © 2026.
