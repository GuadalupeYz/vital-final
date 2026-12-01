# API del backend: endpoints nuevos y modificados

Base: `http://localhost:5001` (el front usa el proxy `/api`). Todas las rutas con auth esperan `Authorization: Bearer <token>`.
Los errores de validación devuelven `{"message": "..."}` con 400 (datos inválidos), 403 (sin permiso), 404, 409 (duplicado).
Fechas: se **reciben** como `YYYY-MM-DD` (también se tolera `DD-MM-YYYY`; otra cosa es 400) y se **devuelven** en el formato histórico `DD-MM-YYYY` más una variante ISO (`fecha_iso`, `fecha_inicio_iso`, `fecha_fin_iso`).

## Estados y bloqueo

| Campo | Valores |
| --- | --- |
| `paciente.estado_validacion` | `espera_validacion` (default) \| `validado` |
| `paciente.estado_acceso` | `activo` (default) \| `suspendido` |
| `paciente.motivo_suspension` | `null` \| `sesiones_impagas` \| `alta_pendiente` \| texto libre (máx. 100) |
| `profesional.tipo` | `kinesiologo` (default) \| `entrenador` |
| `profesional.estado` | `activo` (default) \| `suspendido` |
| `nota.progreso` | `null` \| `mejora` \| `estable` \| `empeora` |

**Bloqueo de paciente.** Un paciente no validado o suspendido puede loguearse, pero `GET /planes`, `/plan/<id>`, `/planes_ejercicio`, `/plan_ejercicio/<id>`, `/fichas`, `/ficha/<id>`, `/notas`, `/nota/<id>` devuelven 403:
`{"message": "...", "motivo": "pendiente_validacion" | "suspendido", "motivo_suspension": null | "sesiones_impagas" | ...}`.
Si no está validado, `motivo` es siempre `pendiente_validacion` (tiene prioridad sobre la suspensión).

**Profesional suspendido.** `POST /auth/login` devuelve 403 `{"message": "Cuenta suspendida"}` (después de verificar la contraseña) y cualquier request con un token ya emitido también devuelve 403 con el mismo mensaje.

## Auth

- `POST /auth/login` body `{email, contrasena}` (sin JSON o campos faltantes: 400). Respuesta 200:
  `{access_token, usuario, rol, paciente, profesional, admin}`.
  - `usuario`: datos personales + `rol`; si es paciente además `estado_validacion`, `estado_acceso`, `motivo_suspension`; si es profesional `estado`.
  - `paciente`: `{id, estado_validacion, estado_acceso, motivo_suspension, bloqueo: null | "pendiente_validacion" | "suspendido"}` o `null`.
  - `profesional`: `{id, tipo, estado, descripcion, especialidades: [{id, nombre}]}` o `null`. `admin`: `{id}` o `null`.
  - Las contraseñas en texto plano heredadas siguen funcionando y se convierten a hash (werkzeug) en el primer login correcto.
- `GET /auth/me` (cualquier rol): mismo JSON que el login sin `access_token`. Es la fuente de verdad del estado (los claims del token pueden quedar viejos).
- `POST /auth/register`: obligatorios `rol, nombre, email, telefono, dni, contrasena` (400 si falta alguno, 409 si email o dni ya existen). Público solo para `paciente` (queda en `espera_validacion`); `admin`/`profesional` requieren token de admin (`tipo` opcional para profesional). Respuesta 201 con la misma forma que el login.

## Pacientes

- `GET /pacientes` (admin, profesional). Filtros: `estado_validacion`, `estado_acceso`, `q` (nombre o dni), `nombre`, `dni`, `usuario_id`, `page`, `per_page` (máx. 20).
  **Decisión de visibilidad:** el profesional ve a todos los pacientes *validados* más los suyos (con ficha propia); no ve a los que están en espera. Así puede crear fichas sin un filtro extra. `?mios=1` limita a los pacientes con ficha propia.
  Cada item: `{id, nombre, usuario: {id, nombre, email, telefono, dni}, estado_validacion, estado_acceso, motivo_suspension, create_at, update_at}`; el listado es `{pacientes, total, page, pages, per_page}`.
- `PUT /paciente/<id>/validacion` (admin): marca `validado`. Devuelve el paciente.
- `PUT /paciente/<id>/acceso` (admin, o profesional con ficha de ese paciente) body `{estado_acceso, motivo_suspension?}`. Con `activo` el motivo se borra. Valores inválidos: 400.
- `PUT /paciente/<id>` (admin): whitelist `estado_validacion`, `estado_acceso`, `motivo_suspension` (otro campo: 400).

## Profesionales

- `POST /profesionales` (admin): alta completa en una llamada. Body `{nombre, email, telefono, dni, contrasena, tipo?, estado?, descripcion?, especialidades?: ["Postural", ...] | [{nombre, descripcion}]}`. 201 con el profesional; 409 si email/dni existen. (Se mantiene el modo anterior `{usuario_id}` para vincular un usuario existente.) El modelo no tiene matrícula, por eso no se acepta.
- `PUT /profesional/<id>` (admin): whitelist `tipo, estado, descripcion, especialidades` (reemplaza la lista por nombre) y datos de usuario `nombre, email, telefono, dni, contrasena`.
- `GET /profesionales` (admin): filtros `estado`, `tipo`, `especialidad`, `q`, `usuario_id`. Item: `{id, nombre, email, tipo, estado, descripcion, especialidades: [{id, nombre}], usuario: {id, nombre, email, telefono, dni}, ...}`.
- `GET /public/staff` (**sin auth**): `[{especialidad, profesionales: [{id, nombre, tipo, descripcion}]}]`, solo profesionales activos, ordenado por especialidad y nombre. Un profesional con varias especialidades aparece en cada grupo; sin especialidad va en `General`. No expone email, dni ni teléfono.

## Fichas

- `POST /fichas` (admin, profesional): `{paciente_id, diagnostico, motivo_consulta, antecedentes?, estado?}`. El paciente debe estar `validado` (si no, 400). El profesional queda como `profesional_id` (se ignora el enviado); el admin debe enviar `profesional_id`.
- `PUT /ficha/<id>`: admin cualquiera, profesional solo las propias (403 si es ajena). Whitelist `diagnostico, motivo_consulta, antecedentes, estado` (+ `profesional_id` solo admin). `DELETE`: solo admin.
- `GET /fichas`: filtros `profesional_id`, `paciente_id`, `estado`; el item incluye `paciente_nombre` y `profesional_nombre` (y `paciente`/`profesional` con `nombre`). Orden `id` desc.

## Planes y rutinas

- `GET /planes` (paciente validado/profesional/admin, alcance por ficha): orden `fecha_inicio` desc, luego `id` desc. Filtros `ficha_id`, `paciente_id`, `activo`. Item:
  `{id, ficha, ficha_id, paciente_id, paciente_nombre, profesional: {id, nombre, tipo}, profesional_nombre, especialidad, nombre, descripcion, duracion_semanas, fecha_inicio, fecha_fin, fecha_inicio_iso, fecha_fin_iso, activo, ejercicios: [{id, ejercicio_id, nombre, series, repeticiones, instrucciones, imagen_url}]}`.
- `POST /planes` (admin, profesional dueño de la ficha; 403 si es ajena): `{ficha_id, nombre, duracion_semanas, fecha_inicio, descripcion?, fecha_fin? (default inicio + semanas), activo?, ejercicios?: [{ejercicio_id, series, repeticiones}], enviar_email?: true}`. Todo o nada. Respuesta 201 = plan + `email: {enviado: bool, motivo: null | "pendiente_validacion" | "suspendido" | "error_envio"}`.
- `PUT /plan/<id>` (whitelist `nombre, descripcion, duracion_semanas, fecha_inicio, fecha_fin, activo`) y `DELETE /plan/<id>`: admin o profesional dueño.
- `POST /plan/<id>/enviar-email` (admin o profesional dueño): envía la plantilla `mail/plan` al email del paciente y crea una `Notificacion` (`tipo: "plan"`). 200 `{message, enviado: true}`; 409 si el paciente no está validado o está suspendido (`motivo`); 502 si falla el SMTP. Con `MAIL_SUPPRESS_SEND` (modo demo) se loguea y responde ok.
- `POST/PUT/DELETE /planes_ejercicio` y `/plan_ejercicio/<id>`: admin o profesional dueño. POST `{plan_id, ejercicio_id, series, repeticiones}`; PUT whitelist `ejercicio_id, series, repeticiones`. Límites (iguales al formulario de Angular): `series` 1 a 99, `repeticiones` 1 a 999, `duracion_semanas` 1 a 104.

## Notas de evolución

- `POST /notas` (admin o profesional dueño del plan): `{plan_id, contenido, fecha? (default hoy), progreso?}`. `PUT /nota/<id>` (whitelist `fecha, contenido, progreso`) y `DELETE`: admin o dueño.
- `GET /notas`: filtros `plan_id`, `fecha`, `progreso`; orden `fecha` desc, `id` desc. Item: `{id, plan, fecha, fecha_iso, contenido, progreso, ...}`.
- `progreso` es opcional y alimenta la detección de pacientes estancados.

## Notificaciones y usuarios

- Cada usuario ve, edita (`leida` únicamente) y borra solo sus notificaciones; el admin ve todas. `POST /notificaciones` solo para uno mismo (el admin para cualquiera).
- `GET /usuarios?estado_acceso=...` filtra por el estado de acceso del paciente. `PUT /usuario/<id>` hashea la contraseña y devuelve 409 si el email/dni ya existen.

## IA (solo admin; 401 sin token, 403 otros roles)

Respuesta siempre `{datos, resumen, fuente: "llm" | "local"}`. Las métricas se calculan en SQL; si están `GEMINI_API_KEY`, `LLM_BASE_URL` y `LLM_MODEL` se pide al LLM (timeout 20 s, modo JSON con `response_format={"type": "json_object"}` y forma `{"resumen": "..."}`) un resumen **solo con las métricas** (para pacientes estancados se envían iniciales, nunca nombres completos, email, DNI ni diagnósticos). Sin configuración, ante cualquier error del LLM o si la respuesta no es ese JSON se devuelve un resumen local determinístico y `fuente: "local"`; el error nunca llega al cliente.

- `GET /ia/especialidad-demandada`: `datos = {mas_demandada, especialidades: [{especialidad, profesionales, fichas, planes}], total_fichas, total_planes}`. Fichas/planes se cuentan por la especialidad del profesional (si ejerce varias, cuentan en cada una).
- `GET /ia/pacientes-estancados?dias=14` (1 a 365): `datos = {dias, fecha_corte, total_con_plan_activo, cantidad_estancados, pacientes: [{paciente_id, nombre, iniciales, plan, profesional, ultima_nota, dias_sin_notas, motivos}]}`. Motivos: `sin_notas_recientes` (plan activo iniciado antes del corte y sin notas desde el corte) y `sin_mejora_ultimas_3_notas` (sus últimas 3 notas con `progreso` y ninguna `mejora`).
- `GET /ia/informe-profesionales?mes=YYYY-MM` (default mes actual): `datos = {mes, profesionales: [{profesional_id, nombre, tipo, estado, especialidades, fichas_nuevas, planes_creados, notas_cargadas, pacientes_activos, actividad}], totales}`. Se cuenta por fecha de alta (`create_at`) de cada registro; `pacientes_activos` = pacientes con al menos un plan activo.

## Base de datos y demo

- Columnas nuevas: `paciente.estado_acceso`, `paciente.motivo_suspension`, `profesional.tipo`, `profesional.descripcion`, `nota.progreso`. `main/migrations.py` las agrega con `ALTER TABLE ... ADD COLUMN` al iniciar la app solo si faltan (idempotente, no crea ni borra tablas).
- `sh boot.sh --test-data` (puerto 5001, SQLite temporal, mails suprimidos): contraseña `solo-demo` para `admin@example.test`, `profesional@example.test`, `paciente@example.test` (validado, 3 planes), `pendiente@example.test` (espera validación), `suspendido.paciente@example.test` (suspendido por sesiones impagas), `suspendido@example.test` (profesional suspendido) y 11 profesionales más en Traumatología, Deportología, Postural y Neurológica. Las fixtures están en `backend/demo_data.py`.

## Turnos, especialidades y admins (validación)

- `POST /turnos` (admin): `{paciente_id, fecha}`, ambos obligatorios. `fecha` en `YYYY-MM-DD` (también `DD-MM-YYYY`). Paciente inexistente, fecha inválida o campos extra: 400. Respuesta 201.
- `PUT /turno/<id>` (admin): whitelist `paciente_id, fecha`, con las mismas validaciones (400).
- `GET /turnos`: ordenado por `fecha` ascendente y luego `id`.
- `POST /especialidades` (admin): `{nombre, descripcion, profesional_id}`, todos obligatorios; profesional inexistente: 400. `PUT /especialidad/<id>`: whitelist `nombre, descripcion, profesional_id`, con las mismas validaciones.
- `POST /admins` (admin): `{usuario_id}`; usuario inexistente: 400; usuario que ya tiene un rol: 409.
- `PUT /admin/<id>`: siempre 400 (un admin no tiene campos propios; cambiar `usuario_id` convertiría a otra cuenta en administradora). Los datos personales se editan con `PUT /usuario/<id>`.

## Empleado (recepción)

Rol `empleado`: personal administrativo que valida a los pacientes en su primera visita, controla su acceso y asigna turnos. **No ve datos clínicos**: en fichas, planes, notas y ejercicios de plan recibe listas vacías / 404, y no puede crear ni editar nada clínico (403).

| Operación | Empleado |
| --- | --- |
| `GET /pacientes`, `GET /paciente/<id>` | Sí (todos, con datos de contacto) |
| `PUT /paciente/<id>/validacion` | Sí |
| `PUT /paciente/<id>/acceso` | Sí |
| `GET/POST /turnos`, `GET/PUT/DELETE /turno/<id>` | Sí |
| `PUT /paciente/<id>`, profesionales, empleados, usuarios, IA | 403 |

- `POST /empleados` (admin): alta completa `{nombre, email, telefono, dni, contrasena}` (contraseña con hash). 201; 400 si falta un dato; 409 si email o DNI existen. También se puede crear con `POST /auth/register` y `rol: "empleado"` (token de admin).
- `GET /empleados` (admin): filtro `q` (nombre o email), paginado.
- `GET /empleado/<id>` (admin o el propio empleado), `PUT /empleado/<id>` (admin; datos personales), `DELETE /empleado/<id>` (admin; borra la cuenta completa).
- Login y `/auth/me` devuelven `rol: "empleado"` y `empleado: {id}`. Cuenta demo: `empleado@example.test` / `solo-demo`.
- `main/migrations.py` crea la tabla `empleado` en bases existentes que no la tengan.
