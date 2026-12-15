# HANDOFF — CampusNOVA

Documento de traspaso. Estado al **12 de diciembre de 2026**, preparado para
continuar el desarrollo desde la nueva cuenta de Claude
(`desarrolloweb@cotecnova.edu.co`), separada de las actividades de Rectoría.

Arquitectura, comandos, esquema, roles y RLS: ver **[CLAUDE.md](CLAUDE.md)**.

---

## 1. Estado de la aplicación

**CampusNOVA está en producción** (Vercel + Supabase propio
`jxecnqqzmofenisygeph`). La migración desde Medo.dev está **terminada**: datos
importados, responsables reales enlazados y placeholders eliminados.

| Módulo | Ruta | Estado |
|---|---|---|
| Landing, calendario público, reportar novedad, solicitar espacio | `/`, `/calendario`, `/reportar-novedad`, `/solicitar-espacio` | ✅ Operativo |
| Login Google (@cotecnova.edu.co) + 2FA TOTP obligatorio | `/login`, `/panel/seguridad` | ✅ Operativo |
| Caducidad de sesión a 8 h | (global) | ✅ En el cliente — ⚠️ falta en el servidor (ver §2) |
| Cuentas nuevas inactivas / "cuenta pendiente" / precarga de nombre y cargo | `/panel/admin/usuarios` | ✅ Operativo |
| Administración: usuarios, catálogos, reset de 2FA, borrar usuarios | `/panel/admin/*` | ✅ Operativo |
| Activos fijos: inventario, gestión, depreciación | `/panel/activos/*` | ✅ Operativo |
| Movimientos masivos por lote + acta (4 firmas, visto bueno del rector) | `/panel/activos/movimientos` | ✅ Operativo |
| Bajas masivas por lote + acta con foto de evidencia | `/panel/activos/bajas` | ✅ Operativo |
| Espacios físicos: ficha, galería, documentos, responsables, acta de inventario | `/panel/espacios/*`, `/panel/responsables` | ✅ Operativo |
| Intervenciones con recurrencia y alertas de mantenimiento | `/panel/espacios/intervenciones` | ✅ Operativo |
| Novedades e incidentes + dashboard | `/panel/novedades/*` | ✅ Operativo |
| Reservas/alquileres: múltiples por día sin solapamiento, calendario, dashboard | `/panel/reservas/*` | ✅ Operativo |
| Almacén: kardex por bodega, productos, gestión de bodegas, reportes | `/panel/almacen` | ✅ Recién entregado (PR #21–#23) |
| Realtime en todas las pantallas compartidas | (global) | ✅ Operativo |
| Monitoreo de Supabase | `/panel/admin/configuracion` | ✅ Operativo |

Últimos trabajos (más reciente primero): acta de entrega de inventario según el
formato controlado v4 y serial de activos (00044), pestaña Bodegas en Almacén (00043),
acceso del rector al Almacén (00042), módulo Almacén (00041), aviso de hora de
vencimiento de sesión, foto de evidencia en bajas (00040), acta de baja y bajas
masivas (00039).

---

## 2. Pendientes

### Configuración (fuera del código)
- [ ] **Time-box de sesiones en el servidor**: Supabase → Authentication →
      Sessions → *Time-box user sessions* = `8 hours` (inactividad vacío).
      Hoy el tope de 8 h solo lo aplica el navegador. Ver `docs/SEGURIDAD_SESIONES.md`.
- [x] Migración 00044 (`activos_fijos.serial`) aplicada en producción (2026-12-15).
- [ ] **Confirmar que las migraciones 00030–00043 están aplicadas en
      producción.** Se aplican a mano (SQL Editor) y no hay tabla de control;
      verificar con el MCP de Supabase (p. ej. que existan `almacen_bodegas`,
      `bajas_activos.foto_evidencia_url`, `movimientos_activos.lote_id`).
- [ ] Revisar en Supabase → Auth que MFA TOTP siga habilitado y que Site URL /
      Redirect URLs apunten al dominio de Vercel vigente.

### Código / deuda técnica
- [ ] `supabase/schema.sql` está **desactualizado** (volcado del 2026-07-18,
      sin migraciones 00030+). Regenerarlo con `supabase db dump --schema public`
      o eliminarlo para no confundir.
- [ ] `README.md` lista el rol `rectoria`; hoy es `rector`. Actualizar.
- [ ] Quitar dependencias heredadas de Medo (`miaoda-auth-react`,
      `miaoda-react-devkit`, `miaoda-sc-plugin`) y reglas `.rules/` si ya no se usan.
- [ ] `docs/prd.md` aún referencia el logo alojado en Medo.
- [ ] Endurecer RLS de catálogos que permiten escritura a cualquier
      autenticado (`pisos_espacios`, `responsables_activos`,
      `proveedores_activos`, `asignaciones_espacios`, `movimientos_espacios`,
      `motivos_movimiento_espacio`, `fotos_espacios`, `documentos_espacios`),
      incluido el rol `responsable`.
- [ ] No hay pruebas automatizadas ni CI; solo `pnpm typecheck` + `pnpm build`.
- [ ] La rama principal se llama `claude/campusnova-supabase-migration-xo0sax`
      (no hay `main`). Opcional: renombrarla a `main` en GitHub → Settings →
      Branches y confirmar que Vercel siga desplegando la rama de producción.

### Migración a la nueva cuenta de Claude
- [ ] Conectar GitHub de la nueva cuenta y dar acceso a la app de Claude al
      repo `desarrolloweb-cotecnova/CampusNOVA`.
- [ ] Crear en la nueva cuenta un **entorno de Claude Code** con:
      variables `SUPABASE_ACCESS_TOKEN` y `VERCEL_TOKEN` (tokens nuevos, a
      nombre de la nueva cuenta) y red permitida a `api.supabase.com` y
      `api.vercel.com`. Ver `docs/INTEGRACION_CLAUDE.md`.
- [ ] Revocar los tokens antiguos asociados a la sesión de Rectoría una vez
      la nueva cuenta funcione.
- [ ] Nota: en la última sesión de la cuenta anterior el MCP de Supabase **no
      cargó sus herramientas** (probable token ausente o vencido); verificar
      al iniciar la primera sesión nueva.

---

## 3. Decisiones tomadas

| Decisión | Motivo |
|---|---|
| Supabase propio + Vercel en lugar de Medo.dev | Control de datos, costos y despliegue. |
| Autorización solo por RLS; frontend sin backend propio | Simplicidad; la regla vive junto a los datos. |
| Operaciones privilegiadas en Edge Functions que validan rol | La `service_role` nunca llega al navegador. |
| Cuentas nuevas entran `responsable` e **inactivas**; el rol no se precarga | Nadie del dominio obtiene acceso solo por iniciar sesión con Google. |
| Precarga de nombre y cargo por correo (`usuarios_precarga`) | Perfiles completos desde el primer ingreso. |
| 2FA TOTP **obligatorio** para el panel | Requisito de seguridad institucional. |
| Sesión con tope absoluto de 8 h (no por inactividad) | Obliga a re-autenticarse cada día sin interrumpir la jornada. Mismo valor en DocuNOVA, CrediNOVA y ParkiNOVA. |
| Rol `rectoria` renombrado a `rector`, con acceso total igual que `admin` | Rectoría opera el sistema, no solo consulta. Políticas aceptan ambos nombres. |
| Movimientos y bajas se aplican al inventario de inmediato; el **visto bueno del rector** completa el registro y habilita el acta | El inventario refleja la ubicación física real; el rector refrenda el impacto patrimonial. |
| Movimientos y bajas **por lote** (`lote_id`), una fila por activo | Una sola acta por operación conservando trazabilidad individual. |
| Nombres en actas congelados en la fila | El acta es constancia histórica aunque cambien cargos. |
| Foto de evidencia obligatoria en bajas (Cloudinary) | Respaldo del estado de los bienes retirados. |
| Kardex: saldo calculado, movimientos inmutables, orden cronológico, sin saldo negativo | Auditabilidad; los errores se corrigen con ajustes visibles. |
| Imágenes en Cloudinary, no en Supabase Storage (salvo avatares) | Ya existía el repositorio de fotos; transformaciones gratis. |
| Documentos PDF en tamaño Carta | Formato de impresión institucional. |
| Realtime en todas las tablas de pantallas compartidas, con debounce | Evitar recargas manuales entre usuarios concurrentes. |
| Reservas: varias por día si no se cruzan las franjas; trigger en BD | Validación definitiva en la base, no solo en el formulario. |

---

## 4. Variables de entorno (solo nombres)

### Frontend (Vercel → Environment Variables y `.env` local)
| Variable | Uso |
|---|---|
| `VITE_SUPABASE_URL` | URL del proyecto Supabase |
| `VITE_SUPABASE_ANON_KEY` | Clave pública anon |
| `VITE_CLOUDINARY_CLOUD_NAME` | Cloud de Cloudinary |
| `VITE_CLOUDINARY_UPLOAD_PRESET` | Preset unsigned de subida |

### Edge Functions (Supabase → Edge Functions → Secrets)
| Variable | Uso |
|---|---|
| `RESEND_API_KEY` | Envío de correos (send-notification) |
| `SITE_URL` | Dominio del sitio en Vercel (enlaces de correos/invitaciones) |
| `FROM_EMAIL` | Remitente de los correos |
| `LOGO_URL` | (Opcional) logo de los correos |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Inyectadas automáticamente por Supabase |

### Auth (Supabase → Authentication → Providers → Google)
| Variable | Uso |
|---|---|
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | OAuth de Google (Google Cloud Console) |

### Entorno de Claude Code
| Variable | Uso |
|---|---|
| `SUPABASE_ACCESS_TOKEN` | Servidor MCP de Supabase (`.mcp.json`) |
| `VERCEL_TOKEN` | CLI de Vercel para revisar despliegues |

---

## 5. Ecosistema NOVA

CampusNOVA comparte políticas (2FA, sesión de 8 h, cuentas pendientes) con
DocuNOVA, CrediNOVA, ParkiNOVA y GestiNOVA. Cada uno vive en su propio
repositorio y tiene su propio `HANDOFF.md`; el estado de la **migración de
GestiNOVA** se documenta en el repositorio de GestiNOVA, no aquí.
