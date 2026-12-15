# CLAUDE.md — CampusNOVA

Guía para Claude Code (y para cualquier desarrollador) que trabaje en este
repositorio. Léela antes de tocar código o base de datos. El estado del
proyecto (qué está hecho, qué falta, decisiones) está en **[HANDOFF.md](HANDOFF.md)**.

CampusNOVA es la plataforma de **COTECNOVA** (Corporación de Estudios
Tecnológicos del Norte del Valle, Cartago) para gestionar infraestructura
física: activos fijos, espacios físicos, novedades/incidentes, reservas y
alquileres de espacios, y el almacén de insumos.

Idioma: **todo en español** — interfaz, comentarios, mensajes de commit,
migraciones y documentación.

---

## 1. Arquitectura

```
Navegador (SPA React)
   │  supabase-js (anon key + JWT del usuario, PKCE)
   ▼
Supabase (proyecto jxecnqqzmofenisygeph)
   ├─ Postgres + RLS  ← toda la autorización real vive aquí
   ├─ Auth (Google OAuth @cotecnova.edu.co, email/contraseña, MFA TOTP)
   ├─ Realtime (cambios en vivo en las pantallas del panel)
   ├─ Storage (bucket `avatars`)
   └─ Edge Functions (Deno) — operaciones que requieren service_role
Cloudinary (cloud `drqfuh66o`, preset unsigned `campusnova`) — fotos
Resend — correos transaccionales (desde la Edge Function send-notification)
Vercel — hosting del frontend (deploy automático desde GitHub)
```

- **No hay backend propio.** El frontend habla directo con Supabase; la
  seguridad depende de **RLS**. Las comprobaciones de rol del frontend son
  solo de UX (ocultar menús), nunca la barrera real.
- Lo que necesita la `service_role` (crear/borrar usuarios, resetear 2FA,
  revocar sesiones, métricas) va en **Edge Functions**, que validan el rol del
  llamador antes de actuar.
- Origen: el proyecto nació en Medo.dev (miaoda) y se migró a Supabase propio
  + Vercel. Quedan dependencias `miaoda-*` en `package.json` y algunos
  componentes heredados; ver `docs/MIGRACION.md`.

### Stack

| Capa | Tecnología |
|---|---|
| UI | React 18, TypeScript, Vite (rolldown-vite), TailwindCSS 3, shadcn/ui (Radix) |
| Ruteo | react-router-dom 7 (rutas con `lazy()` en `src/routes.tsx`) |
| Formularios | react-hook-form + zod |
| Gráficas | recharts |
| PDF / Excel | jspdf + jspdf-autotable (tamaño **Carta**), xlsx |
| Calendario | react-big-calendar + moment/date-fns |
| Notificaciones UI | sonner (`toast`) |
| Backend | Supabase (`@supabase/supabase-js` 2.103.1 fijada) |

### Estructura de carpetas

```
src/
├── App.tsx, main.tsx, routes.tsx   # Router + AuthProvider; rutas declaradas en routes.tsx
├── contexts/AuthContext.tsx        # Sesión, perfil, roles, MODULE_ACCESS, caducidad de sesión
├── db/supabase.ts                  # Cliente único de Supabase (falla si faltan las env vars)
├── components/
│   ├── ui/                         # shadcn/ui (no editar salvo necesidad)
│   ├── layouts/AppLayout.tsx       # Layout del panel: menú por rol, MfaGuard, cuenta inactiva
│   ├── auth/                       # MfaGuard, enrolamiento y verificación TOTP
│   ├── common/                     # RouteGuard, avisos, carrusel, etc.
│   └── RoleGuard.tsx               # Protección de secciones por rol (UX)
├── hooks/                          # use-realtime-table, use-session-expiry, ...
├── lib/                            # Lógica: actas PDF, almacén, cloudinary, mfa, export,
│                                   # session-policy, supabase-fetch (paginación >1000 filas)
├── pages/public/                   # Páginas sin login (reportar novedad, solicitar espacio...)
├── pages/panel/                    # Páginas del panel interno
└── types/types.ts                  # Tipos de dominio (UserRole, Profile, ...)
supabase/
├── migrations/      # 00001…00044 — migraciones SQL numeradas (fuente de verdad del esquema)
├── functions/       # Edge Functions (Deno)
├── migracion_datos/ # Scripts únicos de importación desde Medo (históricos, ya ejecutados)
├── schema.sql       # Volcado del esquema al 2026-07-18 — DESACTUALIZADO (no incluye 00030+)
├── config.toml      # Config de Auth (confirmación de email desactivada)
└── secrets/required.json
docs/
├── prd.md                     # Requisitos funcionales originales
├── MIGRACION.md               # Migración Medo → Supabase propio + Vercel
├── INTEGRACION_CLAUDE.md      # Cómo dar a Claude acceso a Supabase (MCP) y Vercel
└── SEGURIDAD_SESIONES.md      # Política de caducidad de sesión (8 h)
.rules/              # Reglas ast-grep heredadas de Medo (check.sh)
.mcp.json            # Servidor MCP de Supabase (lee SUPABASE_ACCESS_TOKEN del entorno)
```

---

## 2. Comandos (desarrollo local)

Requisitos: **Node.js ≥ 20** y **pnpm**.

```bash
pnpm install
```

```bash
cp .env.example .env   # luego rellenar con los valores reales (ver HANDOFF.md §Variables)
```

```bash
pnpm dev               # servidor de desarrollo de Vite
```

```bash
pnpm typecheck         # tsc -p tsconfig.check.json --noEmit
```

```bash
pnpm build             # build de producción en dist/ (lo mismo que ejecuta Vercel)
```

```bash
pnpm preview           # sirve dist/ localmente
```

```bash
npx @biomejs/biome lint   # linter (formatter desactivado)
```

- **No hay suite de pruebas automatizadas.** Antes de subir cambios, como
  mínimo: `pnpm typecheck` y `pnpm build` sin errores.
- `pnpm-workspace.yaml` define `minimumReleaseAge: 1440`: pnpm no instala
  versiones publicadas hace menos de 24 h (protección de cadena de suministro).

### Edge Functions

```bash
supabase link --project-ref jxecnqqzmofenisygeph
```

```bash
supabase functions deploy <nombre-funcion>
```

### Migraciones

Las migraciones se han aplicado **pegándolas en Supabase → SQL Editor** (o vía
MCP de Supabase cuando está disponible). Todas están escritas para ser
**idempotentes** (`IF NOT EXISTS`, `DROP POLICY IF EXISTS` + `CREATE POLICY`).

---

## 3. Convenciones

### Código
- TypeScript + componentes funcionales con hooks. Alias `@/` → `src/`.
- UI con componentes de `@/components/ui` (shadcn). Notificaciones con
  `toast` de `sonner`. Iconos de `lucide-react`.
- Colores institucionales: verde `#00602F` (primario), naranja `#EE7117`,
  gris `#525252`. Usar los tokens de Tailwind del tema, no colores sueltos.
- Nuevas páginas: crear en `src/pages/panel/`, registrar en `src/routes.tsx`
  con `lazy()`, añadir al menú en `AppLayout.tsx` y al mapa `MODULE_ACCESS`
  de `AuthContext.tsx` si aplica restricción por rol.
- Consultas que pueden superar 1.000 filas: usar `lib/supabase-fetch.ts`
  (PostgREST recorta en silencio a `db.max_rows`). Necesita `order()`
  determinista (añadir `.order('id')` como desempate).
- Pantallas compartidas: suscribirse con `useRealtimeTable` (debounce
  incluido) para que se actualicen sin recargar.
- Documentos imprimibles (actas, reportes): jsPDF en tamaño **Carta**,
  lógica en `src/lib/acta-*.ts` / `reporte-*.ts`.
- Imágenes: subir a **Cloudinary** (`lib/cloudinary.ts`), guardar solo la URL.
- Comentarios en español explicando el **porqué** (ver los encabezados de las
  migraciones como modelo).

### Base de datos
- Cada cambio de esquema = **nuevo archivo** `supabase/migrations/000NN_descripcion.sql`
  (siguiente número libre; el último es `00044`). Nunca editar una migración ya aplicada.
- Encabezado de comentario que explique problema, decisión y cómo ejecutarla.
- Idempotente y re-ejecutable.
- Toda tabla nueva: `ENABLE ROW LEVEL SECURITY` + políticas explícitas, y
  añadirla a la publicación `supabase_realtime` si alimenta una pantalla compartida.
- En políticas por rol, comparar como texto e incluir `'rector'` **y**
  `'rectoria'` (compatibilidad con bases que no aplicaron el renombrado):
  `(public.get_user_role(auth.uid()))::text = ANY (ARRAY['admin','rector','rectoria'])`.
- Registros con valor de constancia (actas, kardex) congelan nombres
  (`aprobado_por`, `visto_bueno_rector`) en la fila, en vez de consultarlos al imprimir.

### Git
- Commits estilo Conventional Commits en español: `feat(modulo): …`,
  `fix(modulo): …`, `docs: …`.
- Trabajo en ramas `claude/<tema>` → Pull Request → merge a la rama
  principal. **No existe `main`:** la rama por defecto del repositorio es
  `claude/campusnova-supabase-migration-xo0sax`, y es la que despliega Vercel
  en producción. (Pendiente opcional: renombrarla a `main`, ver HANDOFF.md.)
- **Nunca** subir `.env` ni secretos (están en `.gitignore`).

---

## 4. Estructura de la base de datos

Esquema `public` (Postgres de Supabase). Fuente de verdad: `supabase/migrations/`.

### Usuarios
| Tabla | Propósito |
|---|---|
| `profiles` | 1:1 con `auth.users` (`id`, `email`, `nombre`, `cargo`, `role user_role`, `activo`, `avatar_url`, `must_change_password`). ON DELETE CASCADE desde `auth.users`. |
| `public_profiles` (vista) | Datos públicos mínimos de perfiles. |
| `usuarios_precarga` | Nombre y cargo precargados por correo; el trigger de alta los copia al perfil. |
| `logs_auditoria` | Bitácora de acciones. |

### Activos fijos
| Tabla | Propósito |
|---|---|
| `activos_fijos` | Inventario (código, serial, categoría, estado, valor, espacio, responsable…). |
| `categorias_activos`, `estados_activos`, `proveedores`, `proveedores_activos`, `responsables_activos` | Catálogos. |
| `movimientos_activos` | Traslados; `lote_id` agrupa movimientos masivos (una acta por lote); `aprobado_por`, `visto_bueno_rector`. |
| `bajas_activos` | Bajas por lote con foto de evidencia (`foto_evidencia_url`), visto bueno del rector. |

### Espacios físicos
| Tabla | Propósito |
|---|---|
| `espacios_fisicos` | Ficha técnica, tarifa de alquiler, foto principal. |
| `sedes_espacios`, `bloques_espacios`, `pisos_espacios`, `tipos_espacios`, `estados_espacios` | Catálogos de ubicación/tipo. |
| `asignaciones_espacios` | Responsable(s) de cada espacio (`responsable_id → profiles`, CASCADE). |
| `movimientos_espacios`, `motivos_movimiento_espacio` | Historial de cambios de espacio. |
| `fotos_espacios` | Galería (trigger sincroniza la foto principal). |
| `documentos_espacios` | Planos y documentos. |
| `intervenciones`, `bitacoras_intervencion`, `actas_recibo_obra`, `no_conformidades` | Mantenimientos/obras; recurrencia (`requiere_repeticion`, `frecuencia`, `fecha_proxima_intervencion`). |

### Novedades y reservas
| Tabla | Propósito |
|---|---|
| `novedades_incidentes`, `seguimiento_novedades` | Reportes (públicos o internos) y su seguimiento. |
| `reservas_alquileres` | Solicitudes de reserva/alquiler; trigger impide solapamiento horario en estados `Aprobada`/`Confirmada`. |

### Almacén (kardex)
| Tabla | Propósito |
|---|---|
| `almacen_bodegas` | Bodegas. |
| `almacen_productos` | Catálogo de insumos. |
| `almacen_movimientos` | Entradas/salidas **inmutables** (sin UPDATE/DELETE). El saldo se calcula, no se guarda. Trigger valida orden cronológico, no fechas futuras y saldo no negativo. |

### Enums principales
`user_role` (`admin`, `infraestructura`, `rector`, `responsable`), `estado_activo`,
`estado_espacio`, `estado_intervencion`, `estado_novedad`, `estado_reserva`,
`estado_pago`, `motivo_baja`, `prioridad`, `tipo_intervencion`, `tipo_novedad`,
`tipo_solicitud`, `tipo_solicitante`, `rol_reportante`, `frecuencia_intervencion`.

### Funciones y triggers
| Función | Uso |
|---|---|
| `get_user_role(uid)` | SECURITY DEFINER; base de casi todas las políticas RLS. |
| `handle_new_user()` | Trigger en `auth.users`: crea el perfil como `responsable`, **inactivo**, con nombre/cargo de `usuarios_precarga`. |
| `admin_revoke_user_sessions(uid)` | Cierra sesiones de un usuario. Solo `service_role`. |
| `check_reserva_sin_solapamiento()` | Trigger anti-cruce de reservas. |
| `registrar_repeticion_intervencion()`, `meses_frecuencia_intervencion()` | Recurrencia de intervenciones. |
| `almacen_validar_movimiento()`, `almacen_touch_updated_at()` | Reglas del kardex. |
| `set_auto_foto_principal()` | Sincroniza la foto principal del espacio. |
| `monitor_get_*()` | Métricas para la página de Monitoreo. |

### Edge Functions (`supabase/functions/`)
| Función | Qué hace | Quién puede |
|---|---|---|
| `create-user` | Crea usuario email+contraseña (inactivo, `responsable`). | admin / rector |
| `invite-user` | Invitación por correo. | admin / rector |
| `delete-user` | Borra usuario (cascada a perfil y asignaciones); no a sí mismo. | admin / rector |
| `reset-user-mfa` | Borra factores TOTP y revoca sesiones. | admin / rector |
| `send-notification` | Correos vía Resend (reservas/novedades). | — |
| `supabase-monitor` | Métricas de uso. | usuario autenticado activo |

---

## 5. Roles

Enum `user_role`. Constantes en `src/contexts/AuthContext.tsx`
(`FULL_ACCESS_ROLES`, `MODULE_ACCESS`).

| Rol | Alcance |
|---|---|
| `admin` | Acceso total: usuarios, catálogos, monitoreo, almacén. |
| `rector` | Acceso total igual que admin (se llamaba `rectoria`; renombrado). Da el **visto bueno** a movimientos y bajas (habilita el acta). |
| `infraestructura` | Gestiona activos, espacios, intervenciones, novedades, reservas. Sin administración de usuarios ni almacén. |
| `responsable` | Rol por defecto de cuentas nuevas. Ve y gestiona solo sus **espacios asignados** y los activos de esos espacios; puede crear intervenciones/activos en ellos. |
| *(anónimo)* | Landing, calendario público, reportar novedad, solicitar espacio. |

Reglas de cuenta:
- Toda cuenta nueva entra **inactiva** (`activo = false`) y como `responsable`.
  Un admin/rector la activa y asigna rol en *Panel → Usuarios*. Mientras está
  inactiva ve la pantalla "Tu cuenta está pendiente".
- Google SSO restringido al dominio `@cotecnova.edu.co` (`hd` + validación).
- **2FA TOTP obligatorio** para entrar al panel (`MfaGuard` exige AAL2).
- **Sesión con tope absoluto de 8 h** desde el inicio de sesión
  (`src/lib/session-policy.ts`); ver `docs/SEGURIDAD_SESIONES.md`.

---

## 6. Políticas de seguridad (RLS)

RLS activado en todas las tablas de `public`. Patrón general:

| Tabla(s) | anon | authenticated (lectura) | Escritura |
|---|---|---|---|
| `espacios_fisicos` | SELECT | todos | admin, infraestructura, rector |
| `activos_fijos`, `movimientos_activos`, `bajas_activos` | — | todos (+ responsable: los de sus espacios) | admin, infraestructura, rector; responsable INSERT/UPDATE de activos en sus espacios |
| `intervenciones`, `bitacoras_intervencion`, `actas_recibo_obra`, `no_conformidades` | — | todos | admin, infraestructura, rector; responsable INSERT de intervenciones en sus espacios |
| `novedades_incidentes` | INSERT | todos | UPDATE: admin, infraestructura, rector |
| `seguimiento_novedades` | — | todos | admin, infraestructura, rector |
| `reservas_alquileres` | INSERT; SELECT solo `Aprobada`/`Confirmada` | todos | UPDATE: admin, infraestructura, rector |
| `categorias_activos`, `proveedores` | SELECT categorías | todos | admin (+ rector) |
| `pisos_espacios`, `responsables_activos`, `proveedores_activos`, `asignaciones_espacios`, `movimientos_espacios`, `motivos_movimiento_espacio`, `fotos_espacios` | SELECT | todos | cualquier autenticado |
| `documentos_espacios` | — | todos | cualquier autenticado |
| `profiles` | — | propio; infraestructura todos; responsable co-responsables | propio (UPDATE limitado); admin/rector todo (incl. DELETE) |
| `usuarios_precarga` | — | admin, rector | admin, rector |
| `logs_auditoria` | — | admin, rector | INSERT cualquier autenticado |
| `almacen_*` | — | admin, rector | admin, rector; movimientos solo INSERT (inmutables) |
| `storage.objects` (`avatars`) | SELECT | — | dueño (INSERT/UPDATE/DELETE de su carpeta) |

Reglas para cambios de seguridad:
1. **Nunca** confiar en el frontend para autorizar; toda regla nueva va en RLS.
2. Una política que bloquea un UPDATE no da error: devuelve **0 filas
   afectadas**. Si "no se guarda" algo, revisar primero RLS (caso de la 00032).
3. Nunca exponer la `service_role` en el frontend; solo en Edge Functions.
4. Funciones SECURITY DEFINER: `SET search_path = public` y `REVOKE`/`GRANT`
   explícitos.
5. Varias tablas de catálogo permiten escritura a cualquier autenticado
   (incluido `responsable`); endurecer si se vuelve un problema.
