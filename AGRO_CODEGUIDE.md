# AGRO_CODEGUIDE - Guía Técnica y Estado Actual de Academia Click Agro

> **Documento de Contexto Maestro y Referencia Técnica**  
> **Plataforma:** Academia Click Agro (EdTech Agropecuaria)  
> **Última actualización:** Diciembre 2026  
> **Repositorio:** `https://github.com/academiaclickagro-creator/cursos` (rama `main`, último commit `75f79ac`)  
> **Producción (Vercel):** `https://clickagro-cursos.vercel.app` (proyecto `clickagro-cursos`)  
> **Estado de compilación:** 35 rutas activas (17 vistas de App Router + 18 endpoints API dinámicos) validadas con `npx tsc --noEmit` y `npm run build` sin errores de TypeScript.
> **Estado de pasarela Mercado Pago:** Integración centralizada y lista para pruebas en `localhost` (`TEST-...`) y paso a producción (`APP_USR-...` + HTTPS) cambiando solo variables de entorno.

---

## 1. Visión General del Proyecto

**Academia Click Agro** es una plataforma educativa integral orientada a ingenieros agrónomos, productores y asesores técnicos de Argentina y Latinoamérica. Combina un sitio comercial con catálogo dinámico, pasarela de cobros en pesos argentinos (Mercado Pago), campus virtual con reproductor multi-fuente protegido, clases virtuales en vivo vía Zoom, gestión de recursos descargables (incluidos archivos técnicos y capas SIG), control de vigencia de 4 meses por curso, foro de consultas por clase, emisión de certificados PDF (con soporte para doble certificación **Academia Click Agro + UNLZ**), panel de administración y notificaciones automáticas por correo electrónico (Resend).

### 1.1 Stack Tecnológico Actual (`package.json`)
- **Framework Frontend/Backend:** Next.js `14.2.24` (App Router).
- **UI & Librería Base:** React `18.3.1`, TypeScript `5.5.3`.
- **Estilos:** Tailwind CSS `3.4.19`, PostCSS `8.5.28`, Autoprefixer `10.6.1`.
- **Iconografía:** `lucide-react` `1.47.0`.
- **Base de Datos, Auth y Storage:** `@supabase/supabase-js` `2.48.1` (PostgreSQL, Supabase Auth, RLS, RPCs PL/pgSQL y Supabase Storage).
- **Pasarela de Pagos:** `mercadopago` `2.0.15` (SDK v2 — Checkout Pro, Preferencias y Webhooks con control de idempotencia).
- **Emails Transaccionales:** `resend` `6.28.1` (con configuración dinámica prioritaria desde `site_settings` y fallback a variables de entorno).
- **Generación de Certificados:** `jspdf` `4.2.1` (PDF A4 apaisado con identidad institucional y validación pública).

### 1.2 Hitos Recientes Incorporados (Noviembre – Diciembre 2026)
- **Integración modular de Mercado Pago lista para Sandbox y Producción (Dic 2026):**
  - Configuración centralizada en [`src/lib/mercadopago.ts`](file:///d:/clickagro/src/lib/mercadopago.ts) con validación estricta de `MP_ACCESS_TOKEN` (error `503 MP_NOT_CONFIGURED` ante valores vacíos o placeholders), detección automática de entorno (`TEST-` vs `APP_USR-`) y verificación de URL pública HTTPS (`isPublicHttpsUrl`).
  - Flujo real en `/checkout` conectado a `/api/checkout/preference`, con omisión automática de `auto_return` y `notification_url` en `http://localhost` / `127.0.0.1` y activación automática en entornos HTTPS públicos.
  - Firma HMAC-SHA256 (`x-signature` + `x-request-id` + `data.id`) opcional/recomendada en `/api/webhooks/mercadopago` mediante `MP_WEBHOOK_SECRET`, manteniendo consulta oficial contra la API de Mercado Pago e idempotencia por `payment_id`.
  - Restricción de `/api/checkout/simulate` en producción exclusivamente a administradores autenticados (`403` para no autorizados) y diagnóstico seguro ampliado en `/api/admin/system-status` y `/admin/configuracion`.
- **Clases en vivo vía Zoom (Nov 2026):** soporte de fecha/hora (`live_at`) y enlace de sala (`zoom_link`) configurables por curso y visibles en el aula virtual.
- **Doble certificación UNLZ:** selector por curso (`clickagro` vs `clickagro_unlz`) reflejado en el generador de diplomas PDF con logo de la Universidad Nacional de Lomas de Zamora (`public/unlz-logo.png`).
- **Vigencia de 4 meses por curso:** seguimiento en `course_access_tracking` que inicia al primer ingreso a la primera clase y bloquea el acceso al vencer (exento para roles `admin` y `teacher`).
- **Consultas por clase:** API `/api/comments` y componente `LessonComments` con hilos pregunta/respuesta y alertas por correo al docente.
- **Acceso administrativo global:** privilegios totales para la cuenta master `academiaclickagro@gmail.com` además de roles `admin`/`teacher`.
- **Optimización comercial y UX:** bloque compacto de Mercado Pago (`public/mercadopago-cuotas.png`) en landing y checkout, centrado de precios en tarjetas, carrusel hero de 14 imágenes y remoción de los enlaces de "Validar Certificado" de `Navbar` y `Footer` (manteniendo operativas las rutas `/validar` y `/validar/[codigo]` para accesos por QR/URL directa).

---

## 2. Arquitectura de Base de Datos y Storage (Supabase)

La base de datos y el almacenamiento residen en Supabase (`https://kigeuajghtzzzyfkljrs.supabase.co`). El acceso del navegador se rige por **Row Level Security (RLS)** y funciones `SECURITY DEFINER`, mientras que las operaciones administrativas utilizan `supabaseAdmin` (Service Role) exclusivamente en el servidor.

### 2.1 Esquema de Tablas (14 Tablas)

1. **`profiles`**
   - `id` (UUID, PK -> `auth.users.id` `ON DELETE CASCADE`), `email`, `full_name`, `avatar_url`, `role` (`'student' | 'teacher' | 'admin'`), `created_at`, `updated_at`.
   - Sincronizada automáticamente por el trigger `on_auth_user_created` (`handle_new_user()`).
2. **`courses`**
   - Base: `id` (UUID, PK), `title`, `slug` (UNIQUE), `description`, `price` (NUMERIC 12,2), `cover_image`, `is_published`, `created_at`, `updated_at`.
   - Columnas incorporadas por migraciones:
     - `live_at` (`TIMESTAMPTZ`, opcional): fecha y hora de la clase virtual en vivo.
     - `zoom_link` (`TEXT`, opcional): enlace de Zoom para la clase en vivo del curso.
     - `classroom_url` (`TEXT`, opcional): URL del curso alojado en Google Classroom (`https://classroom.google.com/...`) para redirección automática del alumno matriculado.
     - `certification_type` (`TEXT NOT NULL DEFAULT 'clickagro'` con `CHECK (certification_type IN ('clickagro', 'clickagro_unlz'))`).
3. **`modules`**
   - `id` (UUID, PK), `course_id` (FK -> `courses.id`), `title`, `position`, `created_at`.
4. **`lessons`**
   - `id` (UUID, PK), `course_id` (FK -> `courses.id`), `module_id` (FK -> `modules.id`), `title`, `description`, `youtube_video_id` (admite ID/URL de YouTube, grabación de Zoom o URL directa MP4/WebM), `zoom_link`, `position`, `is_free_preview`, `created_at`.
5. **`lesson_resources`**
   - `id` (UUID, PK), `lesson_id` (FK -> `lessons.id`), `title`, `file_url`, `created_at`.
6. **`combos`**
   - `id` (UUID, PK), `title`, `slug` (UNIQUE), `description`, `price`, `cover_image`, `is_published`, `created_at`.
7. **`combo_courses`**
   - `id` (UUID, PK), `combo_id` (FK -> `combos.id`), `course_id` (FK -> `courses.id`), `UNIQUE(combo_id, course_id)`.
8. **`coupons`**
   - `id` (UUID, PK), `code` (UNIQUE), `discount_percent`, `discount_amount`, `max_uses`, `uses_count`, `valid_until`, `is_active`, `created_at`.
9. **`enrollments`**
   - `id` (UUID, PK), `user_id` (FK -> `profiles.id`), `course_id`, `combo_id`, `payment_id`, `payment_status` (`'approved' | 'pending' | 'rejected' | 'refunded'`), `amount_paid`, `coupon_id`, `created_at`.
10. **`lesson_progress`**
    - `id` (UUID, PK), `user_id` (FK -> `profiles.id`), `lesson_id` (FK -> `lessons.id`), `completed`, `updated_at`, `UNIQUE(user_id, lesson_id)`.
    - *Nota:* El aula virtual persiste además el checklist de ítems completados (videos y materiales) por curso en `auth.users.user_metadata.courses_progress` mediante `/api/courses/[slug]/progress`.
11. **`certificates`**
    - `id` (UUID, PK), `certificate_code` (UNIQUE, ej. `AGRO-2026-XXXX`), `user_id`, `course_id`, `student_name`, `course_title`, `issued_at`.
12. **`comments`**
    - `id` (UUID, PK), `lesson_id` (FK -> `lessons.id`), `user_id` (FK -> `profiles.id`), `parent_id` (FK -> `comments.id` para respuestas anidadas), `content`, `created_at`.
13. **`site_settings`**
    - `id` (UUID, PK), `key` (UNIQUE), `value`, `description`, `updated_at` (con trigger `on_site_settings_updated`).
    - Claves estándar: `whatsapp_number`, `support_email`, `teacher_alert_email`, `resend_from_email`, `resend_api_key`, `mp_public_key`, `mp_access_token`, `mp_webhook_secret`, `is_maintenance_mode`, `pending_payment_message`, `maintenance_notice_message`.
    - RLS: lectura pública para claves operativas (bloqueando `resend_api_key`, `mp_access_token` y `mp_webhook_secret` para no-admins) y gestión total exclusiva para rol `admin`.
14. **`course_access_tracking`** *(Nueva — migración `add_course_access_tracking.sql`)*
    - `id` (UUID, PK), `user_id` (FK -> `profiles.id`), `course_id` (FK -> `courses.id`), `first_accessed_at` (`TIMESTAMPTZ`), `expires_at` (`TIMESTAMPTZ`), `created_at`, `UNIQUE(user_id, course_id)`.
    - RLS habilitado para que cada alumno vea/gestione su propio tracking y admins/docentes tengan visibilidad total.

### 2.2 Funciones RPC Críticas (PL/pgSQL)
- **`has_course_access(p_user_id, p_course_id)`**:
  - Retorna `true` si el perfil tiene rol `'admin'` o `'teacher'`, o si existe matrícula en `enrollments` con `payment_status = 'approved'` para el `course_id` directo o mediante un `combo_id` relacionado en `combo_courses`.
- **`get_or_start_course_access(p_user_id, p_course_id)`**:
  - Retorna acceso ilimitado (`status: 'unlimited'`) para roles `admin` y `teacher`.
  - Para estudiantes, registra el primer acceso (`first_accessed_at = now()`) y fija `expires_at = now() + INTERVAL '4 months'` si no existía, devolviendo `is_expired`, `days_remaining` y `status` (`active` / `expired`).

### 2.3 Supabase Storage
- **Bucket público:** `courses` (verificado y creado automáticamente en `/api/admin/upload` si no existe).
- **Límite por archivo:** 50 MB.
- **Estructura de rutas:** `{folder}/{nombre_sanitizado}_{timestamp}_{random}.{ext}` (carpetas como `materials`, portadas, etc.).
- `next.config.js` habilita `images.remotePatterns` para `kigeuajghtzzzyfkljrs.supabase.co`, `**.supabase.co` e `images.unsplash.com`.

---

## 3. Mapa de Rutas, Vistas y Endpoints API

### 3.1 Vistas Públicas y del Campus Estudiantil (11 rutas)

| Ruta | Tipo | Descripción Funcional |
| :--- | :---: | :--- |
| `/` | Estática | Landing principal con `MaintenanceBanner`, `HeroCarousel` (14 imágenes), catálogo dinámico (`/api/catalog`), tarjetas de cursos/combos con precios centrados y banner compacto de cuotas Mercado Pago, metodología, testimonios, FAQ y botón flotante de WhatsApp. |
| `/checkout` | Estática | Formulario de compra para curso o combo (`?course_id=` / `?combo_id=`). Pre-completa datos si hay sesión activa, captura nombre, apellido, teléfono y email, valida cupones en tiempo real, muestra el banner oficial de Mercado Pago, inicia Checkout Pro vía `/api/checkout/preference` y ofrece simulación solo a admins o en desarrollo. |
| `/checkout/success` | Estática | Confirmación de compra aprobada (real o simulada) con acceso directo al aula del curso adquirido. |
| `/checkout/pending` | Estática | Aviso para pagos pendientes (Pago Fácil, Rapipago, Red Link) usando la leyenda configurable `pending_payment_message`. |
| `/checkout/failure` | Estática | Aviso de pago rechazado con opciones de reintento y soporte vía WhatsApp. |
| `/login` | Estática | Inicio de sesión con Supabase Auth, atributos `autocomplete` para accesibilidad y recuperación de contraseña. |
| `/dashboard` | Estática | Campus del estudiante: lista cursos adquiridos directamente o por combos (y todos los cursos para admin/docente), mostrando progreso y estado de vigencia de 4 meses (`not_started`, `active`, `expiring_soon`, `expired`). |
| `/dashboard/cursos/[slug]` | Dinámica | Aula virtual completa: validación de acceso y vigencia de 4 meses (alerta en primer acceso y bloqueo si expiró), reproductor multi-fuente `VideoPlayer` con selector de clases en video, bloque de clase en vivo Zoom (`live_at` + `zoom_link`), buscador y filtro de materiales descargables tipificados (`fileFormatUtils`), checkboxes de progreso persistidos, foro de consultas por clase (`LessonComments`) y generador de certificado PDF (`CertificateModal`). |
| `/dashboard/perfil` | Estática | Gestión de datos del perfil, cambio de contraseña e historial de compras/matrículas. |
| `/validar` | Estática | Buscador público para verificar códigos de certificados emitidos (accesible por URL directa; enlaces removidos de Navbar y Footer). |
| `/validar/[codigo]` | Dinámica | Verificación pública directa de un certificado por código (ideal para lectura desde código QR). |

### 3.2 Panel de Administración (`/admin`, 5 rutas)
Protegido por [`src/app/admin/layout.tsx`](file:///d:/clickagro/src/app/admin/layout.tsx), que valida roles `admin`/`teacher`, habilita acceso maestro para `academiaclickagro@gmail.com` y renderiza `AdminSidebar`.

| Ruta | Descripción |
| :--- | :--- |
| `/admin` | Tablero ejecutivo alimentado por `/api/admin/overview`: facturación total (ARS), alumnos matriculados, cantidad de cursos, ranking de cursos más vendidos, últimas 10 transacciones y directorio de estudiantes enriquecido con teléfono y cursos. |
| `/admin/cursos` | Gestión integral de **Cursos** y **Combos**: alta/edición/publicación/eliminación vía `/api/admin/courses` y `/api/admin/combos`; carga de portadas y múltiples recursos descargables mediante `FileUploadZone`; editor de múltiples clases en video con reordenamiento y carga masiva de URLs; configuración de clase virtual en vivo (`live_at`, `zoom_link`) y tipo de certificación (`clickagro` / `clickagro_unlz`). |
| `/admin/cupones` | Creación, activación/desactivación y control de cupones de descuento (porcentaje o monto fijo, vencimiento y tope de usos). |
| `/admin/preguntas` | Bandeja docente para visualizar y responder consultas publicadas por estudiantes en las clases. |
| `/admin/configuracion` | Configuración global en 4 pestañas: (1) Contacto & Soporte (WhatsApp y correos), (2) Integración Resend (API Key con visibilidad controlada, remitente y prueba de envío en vivo), (3) Negocio & Leyendas (modo mantenimiento y texto de checkout pendiente) y (4) Estado del Sistema en tiempo real. |

### 3.3 Endpoints de API Backend (`/api`, 18 rutas dinámicas)

#### Administración
- `GET /api/admin/overview`: Métricas consolidadas de ventas, top cursos, últimas 10 transacciones y directorio de estudiantes enriquecido con `auth.admin.listUsers()`.
- `GET | POST | PATCH | DELETE /api/admin/courses`: Consulta completa (listado o curso por `?id=` con lecciones y recursos), creación/edición transaccional de curso + lista ordenada de lecciones + `lesson_resources`, cambio de `is_published` y eliminación.
- `POST /api/admin/combos`: Creación de combos (mínimo 2 cursos) y vinculación en `combo_courses`.
- `POST /api/admin/upload`: Subida `multipart/form-data` (máx. 50 MB) al bucket público `courses` en Supabase Storage con sanitización de nombre y devolución de URL pública.
- `POST /api/admin/resend/test`: Envía un correo de prueba para verificar la API Key y remitente configurados de Resend.
- `GET /api/admin/system-status`: Diagnóstico de conectividad y estado de entorno (Supabase, Mercado Pago — `configured`, `mode`, `isSandbox`, `isLive`, `hasPublicKey`, `hasWebhookSecret`, `webhookUrl`, `webhookEnabledInPreference` sin exponer el token —, Resend y estado de `NEXT_PUBLIC_APP_URL` incluyendo `hasAppUrl`, `isAppUrlLocalhost` e `isPublicHttps`).

#### Catálogo y Configuración
- `GET /api/catalog`: Retorna cursos y combos publicados (con `combo_courses`) y normaliza `cover_image` a `image_url`.
- `GET | PUT /api/settings`: Lectura pública de `site_settings` (ocultando las claves sensibles `resend_api_key`, `mp_access_token` y `mp_webhook_secret` (la `mp_public_key` es pública) si no es admin, con fallback seguro si faltara la tabla) y actualización con validaciones de formato para WhatsApp, correos y Access Token de Mercado Pago. Al guardar claves MP invalida la caché de credenciales de la pasarela.

#### Checkout y Pagos
- `POST /api/checkout/preference`: Valida `MP_ACCESS_TOKEN` mediante `getMercadoPagoClient()` (responde `503 MP_NOT_CONFIGURED` si falta o es placeholder), valida cupones (`ILIKE`, vencimiento, usos máximos), calcula monto final > 0, resuelve `user_id` (sesión JWT o perfil existente) y crea la preferencia Checkout Pro en Mercado Pago con `items`, `payer`, `metadata` (`user_id`, `course_id`, `combo_id`, `coupon_id`, `buyer_name`, `buyer_email`, `buyer_phone`), `back_urls` (`success`, `pending`, `failure`). Incluye `auto_return: 'approved'` y `notification_url` (`${baseUrl}/api/webhooks/mercadopago`) **únicamente** cuando `baseUrl` es HTTPS pública (omitiéndolos automáticamente en `http://localhost` / `127.0.0.1` para evitar rechazos de Mercado Pago en pruebas locales).
- `POST /api/checkout/simulate`: Restringido en producción únicamente a administradores autenticados (`role = 'admin'` o `academiaclickagro@gmail.com`) vía `Authorization: Bearer <token>`, o entorno de desarrollo (`NODE_ENV !== 'production'`). Simula un pago aprobado de curso o combo preservando `user_metadata` y contraseñas de usuarios existentes, registrando matrícula(s) `SIMULADO_MP_*`, incrementando usos de cupón y enviando email de bienvenida.
- `POST /api/webhooks/mercadopago`: Procesa notificaciones reales de Mercado Pago (y simulación controlada solo en `NODE_ENV !== 'production'`):
  - Valida firma HMAC-SHA256 (`x-signature` + `x-request-id` + `data.id`) con `MP_WEBHOOK_SECRET` cuando está configurado (responde `401` si es inválida; si no está configurado en desarrollo/pruebas, registra advertencia y continúa validando contra la API oficial).
  - Consulta siempre el estado oficial del pago contra la API de Mercado Pago (`Payment.get`).
  - Garantiza idempotencia estricta mediante `payment_id` en `enrollments`.
  - No habilita acceso ante `pending`, `in_process`, `authorized` o `rejected`; revoca matrículas ante `refunded` (`payment_status = 'refunded'`), `charged_back` o `cancelled` (`payment_status = 'rejected'`).
  - Ante `approved`, crea/actualiza usuario preservando `user_metadata` (como `courses_progress`), registra matrícula(s) de curso o combo, incrementa `uses_count` del cupón y despacha email de bienvenida por Resend.

#### Campus, Progreso, Vigencia y Consultas
- `GET /api/courses/[slug]/lessons`: Protegido por `Authorization: Bearer <JWT>`. Valida `has_course_access` o rol docente/admin/master antes de retornar videos, enlaces de Zoom, recursos (`lesson_resources` + compatibilidad legacy `attachment_urls`) y progreso.
- `GET | POST /api/courses/[slug]/progress`: Protegido por `Authorization: Bearer <JWT>`. Lee y actualiza el progreso granular por curso almacenado en `user_metadata.courses_progress`.
- `GET | POST /api/courses/validity`: Consulta (`GET`) o inicia en el primer acceso (`POST`) la vigencia de 4 meses en `course_access_tracking`, retornando `not_started`, `active`, `expiring_soon` (<= 15 días), `expired` o `unlimited` (admin/docente).
- `GET | POST | DELETE /api/comments`: Obtiene preguntas con sus respuestas anidadas por `lesson_id`, crea nuevas consultas o respuestas (disparando notificación por correo al docente configurado en `teacher_alert_email` cuando es pregunta raíz) y permite eliminar comentarios.
- `POST /api/notifications/question`: Endpoint dedicado para disparar notificación de nueva consulta docente por Resend.

#### Certificados
- `POST /api/certificates/issue`: Verifica `has_course_access`, evita duplicados por `(user_id, course_id)` y registra el diploma oficial en `certificates`.
- `GET /api/certificates/verify/[codigo]`: Verificación pública de autenticidad por código de certificado.

---

## 4. Arquitectura de Componentes, Librerías y Assets

### 4.1 Componentes (`src/components/`)
- **`admin/`**:
  - `AdminSidebar.tsx`: Navegación lateral del panel docente/admin.
  - `FileUploadZone.tsx`: Exporta `ImageUploadZone`, `MultiResourceUploadZone` y `YouTubeVideoInput` para carga directa contra `/api/admin/upload` con preview y detección de formato.
- **`classroom/`**:
  - `VideoPlayer.tsx`: Reproductor multi-fuente que detecta automáticamente: (1) **YouTube** vía `youtube-nocookie.com` con bloqueo de clic derecho y capas transparentes anti-fuga sobre controles de marca/título, (2) **Grabaciones de Zoom** (`zoom.us/rec/`) con tarjeta de apertura segura en nueva pestaña (evitando bloqueos `X-Frame-Options`), (3) **Videos directos** HTML5 (`.mp4`, `.webm`, `.mov` o Supabase Storage) con `controlsList="nodownload"`, y (4) estado teórico sin video.
  - `CertificateModal.tsx`: Modal y generador PDF (`jsPDF`, A4 apaisado). Adapta marco, encabezados y sellos según `certificationType`: verde institucional Click Agro o doble certificación azul **Click Agro + UNLZ** (`/logo.png` + `/unlz-logo.png`).
  - `LessonComments.tsx`: Componente de consultas por clase conectado a `/api/comments`, con soporte de respuestas docentes, borrado y feedback de notificación.
  - `CourseCurriculum.tsx` y `LessonResources.tsx`: Componentes de temario y listado de recursos del aula.
- **`public/`**:
  - `Navbar.tsx`: Navegación superior reactiva a sesión/rol (muestra "Panel Docente" para admin/teacher y "Mi Aula Virtual" para autenticados).
  - `HeroCarousel.tsx`: Carrusel automático de fondo con cross-fade sobre las 14 imágenes en `public/imagenes/1.png`..`14.png`.
  - `MaintenanceBanner.tsx`: Banner global superior condicionado por `is_maintenance_mode` en `site_settings`.
  - `Footer.tsx` y `WhatsAppButton.tsx`: Consumen dinámicamente `support_email` y `whatsapp_number` vía `useSiteSettings`.

### 4.2 Librerías Internas (`src/lib/`)
- `supabaseBrowser.ts`: Cliente Supabase para frontend con fallback de URL/Anon Key pública.
- `supabaseAdmin.ts`: Cliente Service Role solo backend (`autoRefreshToken: false`, `persistSession: false`).
- `mercadopago.ts`: Módulo centralizado de Mercado Pago: resolución de credenciales con prioridad de `site_settings` (`mp_public_key`, `mp_access_token`, `mp_webhook_secret`, caché de 30 s cargada con `await loadMercadoPagoSettings()`) sobre variables de entorno, validación del token (rechaza vacíos/placeholders con `MercadoPagoConfigError`), detección de modo (`production` `APP_USR-` vs `sandbox` `TEST-`), soporte opcional `MP_PUBLIC_KEY` / `MP_WEBHOOK_SECRET`, validación de URL pública HTTPS (`isPublicHttpsUrl`), resolución de URL base (`resolveAppBaseUrl` / `getAppUrlStatus`), diagnóstico seguro (`getMercadoPagoStatus`), factory `getMercadoPagoClient()` y verificador HMAC-SHA256 en tiempo constante (`verifyMercadoPagoWebhookSignature`).
- `resend.ts`: `getResendConfig()` (prioriza `site_settings` en Supabase sobre env vars) y plantillas HTML de correos transaccionales (`sendWelcomeStudentEmail`, `sendNewQuestionNotificationEmail`, etc.).
- `useSiteSettings.ts`: Hook cliente con caché en memoria (TTL 30 s) y valores por defecto inmediatos para configuraciones del sitio.
- `fileFormatUtils.ts`: Utilidad `detectFileType()` que clasifica y estiliza recursos en 9 categorías: `pdf`, `excel` (`.xlsx/.xls/.csv`), `doc`, `presentation`, `video`, `image`, `archive`, `geo` (`.shp/.kml/.kmz/.geojson/.json` — capas SIG/prescripciones) y `other`.

### 4.3 Recursos Estáticos (`public/`)
- `logo.png`: Isologotipo oficial de Academia Click Agro.
- `unlz-logo.png` y `unlz-logo.svg`: Logotipo institucional de la UNLZ para doble certificación.
- `mercadopago-cuotas.png`: Banner oficial de cuotas de Mercado Pago usado en catálogo y checkout.
- `imagenes/1.png` a `imagenes/14.png`: Banco fotográfico agrícola del carrusel principal.

---

## 5. Scripts de Operación, Auditoría y SQL

### 5.1 Comandos NPM (`package.json`)
```bash
npm run dev           # Servidor de desarrollo local (Next.js)
npm run build         # Compilación de producción y chequeo de tipos TypeScript
npm run start         # Servidor de producción local
npm run lint          # Linter de Next.js
npm run test:webhook  # Pruebas automatizadas del webhook de Mercado Pago
npm run create:admin  # Alta o promoción de usuario a admin/teacher
npm run audit         # Agente auditor integral de BD, esquema y rutas
```

### 5.2 Scripts en `/scripts`
- [`scripts/audit-agent.mjs`](file:///d:/clickagro/scripts/audit-agent.mjs): Auditor de conexión Supabase, correspondencia de tablas/columnas y salud de rutas/endpoints.
- [`scripts/create-admin.mjs`](file:///d:/clickagro/scripts/create-admin.mjs): Crea o promueve cuentas en Supabase Auth (`email_confirm: true`) y sincroniza `public.profiles`.
- [`scripts/test-webhook.mjs`](file:///d:/clickagro/scripts/test-webhook.mjs): Valida flujos `rejected`, `pending`, `approved` e idempotencia contra `/api/webhooks/mercadopago`.
- [`scripts/test-settings.mjs`](file:///d:/clickagro/scripts/test-settings.mjs): Pruebas de lectura/escritura sobre `/api/settings`.
- [`scripts/verify-supabase.mjs`](file:///d:/clickagro/scripts/verify-supabase.mjs): Verifica conectividad y caché de esquemas en Supabase.

### 5.3 Scripts SQL y Migraciones en `/supabase`
- [`supabase/schema.sql`](file:///d:/clickagro/supabase/schema.sql): Esquema base consolidado original.
- [`supabase/1_tables_and_seed.sql`](file:///d:/clickagro/supabase/1_tables_and_seed.sql): Creación de tablas base y datos semilla.
- [`supabase/2_functions_and_security.sql`](file:///d:/clickagro/supabase/2_functions_and_security.sql): Triggers, `has_course_access` y políticas RLS.
- [`supabase/3_site_settings.sql`](file:///d:/clickagro/supabase/3_site_settings.sql): Tabla `site_settings`, políticas RLS, trigger `updated_at` y semillas por defecto.
- [`supabase/migrations/add_live_class_to_courses.sql`](file:///d:/clickagro/supabase/migrations/add_live_class_to_courses.sql): Agrega `live_at` y `zoom_link` a `courses`.
- [`supabase/migrations/add_certification_type_to_courses.sql`](file:///d:/clickagro/supabase/migrations/add_certification_type_to_courses.sql): Agrega `certification_type` (`clickagro` | `clickagro_unlz`) a `courses`.
- [`supabase/migrations/add_course_access_tracking.sql`](file:///d:/clickagro/supabase/migrations/add_course_access_tracking.sql): Crea `course_access_tracking`, políticas RLS y función RPC `get_or_start_course_access`.
- [`supabase/migrations/add_classroom_url_to_courses.sql`](file:///d:/clickagro/supabase/migrations/add_classroom_url_to_courses.sql): Agrega `classroom_url` opcional a `courses`.

---

## 6. Variables de Entorno e Infraestructura

### 6.1 Variables Requeridas (`.env.local` / Vercel)
```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://kigeuajghtzzzyfkljrs.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu_anon_public_key
SUPABASE_SERVICE_ROLE_KEY=tu_service_role_secret_key

# Mercado Pago (TEST-... para pruebas, APP_USR-... para producción)
MP_ACCESS_TOKEN=APP_USR-tu-access-token-de-mercadopago
# Opcional: Public Key y Secreto de Webhooks (firma HMAC-SHA256)
MP_PUBLIC_KEY=
MP_WEBHOOK_SECRET=

# Resend (Emails Transaccionales — opcional si se configura en site_settings)
RESEND_API_KEY=re_tu_api_key_de_resend
RESEND_FROM_EMAIL="Academia Click Agro <notificaciones@clickagro.com.ar>"
ADMIN_ALERT_EMAIL="profesores@clickagro.com.ar"

# URL pública base (webhooks, redirecciones y enlaces en correos)
NEXT_PUBLIC_APP_URL=https://clickagro-cursos.vercel.app
```

### 6.2 Flujo de Pruebas Locales (`localhost`) vs. Paso a Producción (Mercado Pago)
- **Pruebas en `localhost` (Sandbox) y retorno real de Checkout Pro:**
  - Configurar en `.env.local`: `MP_ACCESS_TOKEN=TEST-...` (o token de Usuario de Prueba vendedor), `MP_WEBHOOK_SECRET=` (vacío) y `NEXT_PUBLIC_APP_URL=http://localhost:3000`.
  - `/api/checkout/preference` detecta entorno local, omite automáticamente `auto_return` y `notification_url`, redondea `unit_price` a 2 decimales, acota `external_reference` a <= 256 caracteres y registra un log JSON estructurado `[CHECKOUT_PREFERENCE_CREATED]` sin secretos.
  - **Importante sobre `/checkout/v1/payment/redirect/.../fatal/?preference-id=...`:** Mercado Pago Checkout Pro puede fallar en la redirección final si `back_urls` apunta a `http://localhost:3000` (HTTP no público) o si en el navegador estás logueado con la misma cuenta vendedora del `MP_ACCESS_TOKEN`. Para probar el retorno automático + webhook real en local:
    1. Exponer el puerto 3000 con un túnel HTTPS temporal (`cloudflared tunnel --url http://localhost:3000` o `ngrok http 3000`).
    2. Cargar esa URL `https://...` en `NEXT_PUBLIC_APP_URL` en `.env.local` y reiniciar `npm run dev` (esto activa automáticamente `back_urls` HTTPS, `auto_return: 'approved'` y `notification_url`).
    3. Completar el pago en ventana de incógnito con un Usuario de Prueba comprador (o probar el webhook manualmente con `npm run test:webhook` / `node scripts/test-webhook.mjs --payment-id=<ID>`).
- **Paso a Producción (sin cambios de código):**
  - Cargar en **Vercel → Settings → Environment Variables**: `MP_ACCESS_TOKEN=APP_USR-...`, `NEXT_PUBLIC_APP_URL=https://clickagro-cursos.vercel.app` y `MP_WEBHOOK_SECRET=<clave_secreta_de_webhook>` y hacer **Redeploy**.
  - Al detectar URL HTTPS pública (`isPublicHttps: true`), `/api/checkout/preference` habilita automáticamente `auto_return: 'approved'` y `notification_url` hacia `/api/webhooks/mercadopago`, y el webhook valida la firma HMAC en cada notificación.

### 6.3 Despliegue Actual
- **Hosting:** Vercel (equipo `matias11972-saladillovivo`, proyecto `clickagro-cursos`).
- **URL de producción:** `https://clickagro-cursos.vercel.app`.
- **Protección activa en Vercel:** `vercel_authentication` habilitada a nivel de proyecto (verificar desactivación cuando el campus pase a apertura pública comercial).

---

## 7. Estado Actual, Seguridad y Puntos de Atención Pendientes

### 7.1 Controles Implementados
- Separación de clientes Supabase (`supabaseBrowser` con RLS vs `supabaseAdmin` solo en servidor).
- Protección anti-filtración de videos en `VideoPlayer.tsx` + entrega protegida por JWT y `has_course_access` en `/api/courses/[slug]/lessons`.
- Idempotencia en cobros de Mercado Pago mediante verificación de `payment_id` en `enrollments`, validación oficial contra la API de pagos y firma HMAC-SHA256 opcional/recomendada con `MP_WEBHOOK_SECRET`.
- Restricción de `/api/checkout/simulate` en producción a administradores autenticados (`403` para usuarios no autorizados).
- Control automático de caducidad a 4 meses desde el primer ingreso a clase (`course_access_tracking`).
- Bloqueo de `resend_api_key`, `mp_access_token` y `mp_webhook_secret` en respuestas públicas de `/api/settings` y políticas RLS de `site_settings`.

### 7.2 Pendientes Técnicos y Hardening Recomendado antes de Lanzamiento Comercial
1. **Endurecimiento de autorización server-side en rutas administrativas:**
   - Endpoints como `/api/admin/courses`, `/api/admin/combos`, `/api/admin/overview`, `/api/admin/upload`, `/api/comments` (`POST`/`DELETE`) y `/api/courses/validity` usan `supabaseAdmin` directamente; se recomienda exigir y validar el JWT `Authorization: Bearer <token>` + rol `admin`/`teacher` (o coincidencia `user.id === user_id`) en el backend, sin depender únicamente de la guardia del layout frontend. (`/api/checkout/simulate` ya fue restringido en producción).
2. **Credenciales productivas en entorno:**
   - Confirmar que en `.env.local` (para pruebas) y en el dashboard de Vercel (para producción) estén cargadas las credenciales correspondientes (`MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `RESEND_API_KEY` y `NEXT_PUBLIC_APP_URL`).
3. **Política de certificados (`POST /api/certificates/issue`):**
   - Actualmente valida `has_course_access`, pero conviene sumar la verificación server-side del 100% de progreso completado antes de insertar el registro en `certificates`.
4. **Configuración de ESLint (`npm run lint`):**
   - `package.json` define `"lint": "next lint"`, pero aún no incluye `eslint` / `eslint-config-next` ni `.eslintrc.json` (por lo que `next lint` solicita inicialización interactiva). La validación de tipos y compilación se verifica actualmente con `npx tsc --noEmit` y `npm run build`.
