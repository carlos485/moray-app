# Moray — Especificación funcional y técnica

> **Moray.** El nombre viene de los andenes circulares incas de Moray (Cusco), interpretados como un laboratorio agrícola donde cada nivel tiene su propio microclima: un espacio de trabajo donde se prueba lo mismo en condiciones distintas, como cada colección con sus ambientes.
>
> Cliente de APIs de escritorio, inspirado en Postman, con colecciones como unidad central de trabajo, variables en varios niveles, inicio de sesión, sincronización entre equipos y colecciones compartidas.
>
> Este documento es la fuente de verdad del proyecto. Si una decisión cambia, se actualiza aquí primero.

---

## 1. Resumen

| Aspecto | Decisión |
|---|---|
| Plataforma | App de escritorio (Windows primero; macOS y Linux sin trabajo extra) |
| Stack cliente | Tauri 2 + React + TypeScript + Vite + zustand + Tailwind CSS + CodeMirror 6 |
| Backend | Supabase: Auth, PostgreSQL con RLS y funciones RPC |
| Inicio de sesión | Email y contraseña, Google y GitHub |
| Datos | En la nube por usuario, con **caché local (SQLite) y sincronización**: la app funciona sin conexión |
| Compartir | Solo **colecciones**, con roles `editor` y `lector` |
| Envío HTTP | Comando Rust propio (`reqwest`): sin CORS y sin exponer valores protegidos al webview |
| Variables protegidas | Valores cifrados de extremo a extremo; se revelan con Windows Hello / Touch ID o una clave maestra |
| Gestor de paquetes | pnpm |

### Diferencias clave con Postman

1. **Una pestaña por colección.** La barra superior muestra colecciones abiertas, no peticiones.
2. **Los endpoints abiertos viven en el sidebar**, no en pestañas. Se abren, se editan y se cambia entre ellos sin perder cambios ni cerrarlos.
3. **Ambientes por colección.** Cada colección tiene los suyos (o ninguno).
4. **URL base por ambiente.** El endpoint guarda solo la ruta; si no hay URL base, guarda la URL completa.
5. **Tres niveles de variables:** colección, ambiente de colección y **personalizadas** (un valor que aplica a varias colecciones y/o ambientes de distintas colecciones).
6. **Variables protegidas:** su valor solo se muestra tras verificar la identidad (biometría del sistema o clave maestra), nunca se comparte y viaja cifrado de extremo a extremo.

---

## 2. Glosario

| Término | Significado |
|---|---|
| Colección | Conjunto de endpoints, carpetas, ambientes y variables. Unidad que se abre en una pestaña y que se comparte. |
| Endpoint | Una petición guardada (método, ruta, params, headers, body, auth, scripts). |
| Carpeta | Agrupador de endpoints dentro de una colección. Puede anidarse. |
| Ambiente | Configuración de una colección (p. ej. `local`, `qa`, `prod`) con URL base opcional, variables propias y auth opcional. |
| Ambiente activo | El ambiente seleccionado en una pestaña de colección. Se recuerda al reabrir. |
| Variable de colección | Variable definida en la colección; aplica con cualquier ambiente. |
| Variable de ambiente | Variable definida en un ambiente de una colección. |
| Variable personalizada | Variable del usuario (personal, no se comparte) con un valor y una lista de **destinos**. |
| Destino | Dónde aplica una variable personalizada: *todas las colecciones*, *una colección* o *una colección + un ambiente*. |
| Borrador | Cambios no guardados de un endpoint abierto. |
| Variable secreta | Variable cuyo valor es **propio de cada usuario**, se oculta en la interfaz y nunca se comparte. |
| Variable protegida | Variable secreta cuyo valor además está **cifrado de extremo a extremo** y solo se revela tras verificar la identidad. |
| Bóveda | Conjunto de claves con que se cifran los valores protegidos de un usuario. |
| Clave maestra | Clave que define el usuario para abrir su bóveda; respaldo de la biometría y requisito en cada equipo nuevo. |
| Sesión de desbloqueo | Periodo (por defecto 5 min) en que los valores protegidos pueden verse sin volver a verificar. |

---

## 3. Interfaz

### 3.1 Disposición general

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ [Colección A ×] [Colección B ● ×] [+]          Ambiente: [qa ▾]  ⟳  👤 Carlos │  ← pestañas de colecciones
├────────────────────┬─────────────────────────────────────────────────────────┤
│ ABIERTOS           │ Crear usuario                       [Copiar cURL][Guardar]│
│  POST Crear usu. ● │ [POST ▾] [https://qa.api.com]/users/{{id}}      [Enviar] │
│  GET  Listar     × │ Params · Headers · Body · Auth · Pre-script · Post-script │
│ ───────────────── │ ┌─────────────────────────────────────────────────────┐ │
│ ENDPOINTS  [+][⋯]  │ │ editor                                              │ │
│ 🔍 Buscar…         │ └─────────────────────────────────────────────────────┘ │
│ ▾ Usuarios         │ ═══════════════════ (divisor redimensionable) ══════════ │
│    GET  Listar     │ 200 OK · 120 ms · 2.1 KB · 3/3 tests                     │
│    POST Crear usu. │ Cuerpo · Headers · Tests · Consola · Enviada             │
│ ▸ Pedidos          │ { ... }                                                  │
│ ───────────────── │                                                          │
│ Ambientes · Vars   │                                                          │
└────────────────────┴─────────────────────────────────────────────────────────┘
```

### 3.2 Pestañas de colección (barra superior)

- Cada pestaña es una colección abierta. Muestra nombre, ícono de "compartida" si aplica, y un punto si hay endpoints con borrador.
- `+` abre una **pestaña nueva** (no un diálogo): buscador con colecciones propias y compartidas conmigo y, al lado, *Desde cero*, *Importar* y *Colección de ejemplo*, que se completan dentro de la misma pestaña. La pestaña no se restaura al reiniciar.
- Una colección no se puede abrir dos veces: si ya está abierta, se activa su pestaña.
- Cerrar una pestaña con borradores pide confirmación y lista los endpoints afectados (Guardar todo / Descartar / Cancelar).
- Las pestañas abiertas, su orden y la activa se restauran al reiniciar la app.
- Clic central cierra; arrastrar reordena.

### 3.3 Sidebar (por colección)

El sidebar pertenece a la pestaña activa. Tiene tres secciones:

**a) Abiertos** — reemplaza a las pestañas de peticiones.
- Lista los endpoints abiertos de esta colección, en orden de apertura (reordenable).
- Cada fila: método, nombre, punto `●` si tiene borrador, `×` para cerrar.
- Clic en una fila lo muestra en la vista principal. **Cambiar de endpoint no guarda ni descarta nada**: el borrador y la última respuesta se conservan.
- Cerrar un endpoint con borrador pide confirmación (Guardar / Descartar / Cancelar).
- Un endpoint **nuevo sin guardar** también aparece aquí como "Sin título".

**b) Endpoints** — árbol de la colección.
- Carpetas anidadas y endpoints, con buscador por nombre y ruta.
- Clic en un endpoint lo agrega a *Abiertos* (si no estaba) y lo selecciona.
- Menú contextual: nuevo endpoint, nueva carpeta, renombrar, duplicar, mover (arrastrar y soltar), eliminar.
- El endpoint seleccionado se resalta también en el árbol.

**c) Pie del sidebar** — accesos a *Ambientes* y *Variables* de la colección (abren paneles modales o laterales).

### 3.4 Vista del endpoint

- Nombre editable, botones *Copiar cURL* y *Guardar* (`Ctrl+S`).
- **Barra de URL:**
  - Si el ambiente activo tiene URL base, se muestra como **prefijo fijo** (chip no editable) y el campo edita solo la ruta.
  - Si no hay URL base, el campo es la URL completa.
  - Reglas detalladas en §6.
- Pestañas internas: Params, Headers, Body, Auth, Pre-script, Post-script, con contador o punto cuando tienen contenido.
- **Params ↔ URL sincronizados**: escribir `?a=1` en la ruta crea el param y viceversa (limitación del prototipo anterior, se resuelve aquí).
- Body: ninguno, JSON, texto, `x-www-form-urlencoded`, `form-data` (texto y archivos).
- Auth: heredar (por defecto), ninguna, Bearer, Basic, API Key (header o query) y OAuth 2.0 client credentials. Ver §7.
- `{{variable}}` resaltada en todos los campos. **Al pasar el mouse** muestra valor resuelto y origen (p. ej. "`https://qa…` — ambiente *qa*"). Si no existe, se subraya en rojo.

### 3.5 Panel de respuesta

- Cabecera: código de estado con color por clase, tiempo, tamaño, aviso de lenta (más de 1 s), redirecciones seguidas y resultado de tests.
- Pestañas: Cuerpo, Headers, Tests, Consola (logs de scripts), Enviada (petición final con variables resueltas y botón Copiar cURL) y Tiempos (DNS, conexión con TLS incluido, espera y descarga; servidor y versión HTTP).
- Cuerpo: Bonito, Crudo y Vista (solo HTML, aislado: sin scripts ni carga de recursos), buscar y copiar. De un cuerpo grande se muestran 2 000 líneas, con «Ver completa» y «Guardar en archivo».
- Guardar en archivo escribe en Descargas con un nombre generado por la app. Los cuerpos binarios no pasan al webview; «Abrir» solo se ofrece sin riesgo de ejecutar nada (PDF, imágenes, texto).
- Antes de enviar: ambiente, auth heredada y tiempo límite. Mientras se envía: fases y cronómetro; `Esc` cancela y volver a enviar reemplaza la petición. Tras cancelar: enviar de nuevo o volver a la última respuesta.
- Sin respuesta (tiempo agotado, conexión rechazada, nombre no encontrado, certificado no válido): qué pasó y acciones para resolverlo. Un certificado puede aceptarse para un host y un ambiente, con confirmación, solo en este equipo; no alcanza a la petición del token ni sigue redirecciones a otro host. Se revoca en Ajustes.
- Errores 400/422, 401, 404, 429, 500 y 502–504: panel de ayuda junto al cuerpo que solo afirma lo que la app puede comprobar. El reenvío automático siempre lo inicia el usuario, se puede cancelar y se detiene al salir del endpoint.
- Avisos sin envío: variables sin definir, path params sin valor, URL relativa sin URL base.
- Vista de imágenes: pendiente; los binarios se informan con tipo y tamaño.
- La respuesta **se conserva por endpoint** mientras la app esté abierta (no se persiste en esta versión).
- Disposición: respuesta debajo o a la derecha (ajuste del usuario); divisor redimensionable.

### 3.6 Selector de ambiente

- En la barra superior, a la derecha. Opera sobre la **colección activa**.
- Opciones: los ambientes de la colección y "Sin ambiente".
- Si la colección no tiene ambientes, el selector muestra "Sin ambientes" y un acceso a crear uno.
- La ventana **Ambientes** (`Ctrl+E`) lista los ambientes a la izquierda y edita nombre, auth, URL base y variables del elegido. Nombre, auth y URL base se aplican con *Guardar* (*Cancelar* los descarta); las variables se guardan en el momento.
- El ambiente activo **se guarda por usuario y colección** (preferencia local del dispositivo) y se restaura al reabrir.

### 3.7 Otras pantallas

- **Inicio de sesión / registro / recuperar contraseña** (§9.2).
- **Variables personalizadas**: gestor global desde el menú de usuario (§5.4).
- **Compartir colección**: desde el menú de la pestaña o de la pestaña nueva (§10).
- **Ajustes** (ventana con menú lateral: Cuenta, Apariencia, Editor y atajos, Bóveda, Sincronización, Acerca de): tema claro/oscuro, color de acento, tamaño de letra, disposición, timeout, ignorar SSL, autoguardado (desactivado por defecto), atajos.
- **Bóveda:** asistente para crear la clave maestra y mostrar el código de recuperación; diálogo de desbloqueo (biometría o clave maestra); en un equipo nuevo, diálogo para abrir la bóveda. En Ajustes → Bóveda: estado y bloqueo, opciones de desbloqueo (incluido pedir verificación para copiar con valores), cambio de clave maestra, nuevo código de recuperación, recuperación, lista de variables protegidas con su último uso (solo de este equipo, no se sincroniza) e «Ir a la variable», y restablecimiento (se confirma escribiendo `RESTABLECER`).
- **Estado de sincronización** (ícono ⟳): sincronizado / sincronizando / sin conexión / N cambios pendientes / conflicto. Clic abre el detalle.

### 3.8 Atajos de teclado

| Atajo | Acción |
|---|---|
| `Ctrl+Enter` | Enviar |
| `Ctrl+S` | Guardar endpoint |
| `Ctrl+Shift+S` | Guardar todos los borradores de la colección |
| `Ctrl+N` | Nuevo endpoint en la colección activa |
| `Ctrl+W` | Cerrar endpoint seleccionado |
| `Ctrl+Shift+W` | Cerrar pestaña de colección |
| `Ctrl+Tab` / `Ctrl+Shift+Tab` | Siguiente / anterior endpoint abierto |
| `Ctrl+1…9` | Ir a la pestaña de colección N |
| `Ctrl+O` / `Ctrl+T` | Pestaña nueva para abrir o crear una colección |
| `Ctrl+L` | Foco en la URL |
| `Ctrl+E` | Ambientes de la colección |
| `Ctrl+P` | Buscar endpoint en la colección activa |
| `Ctrl+,` | Ajustes |

---

## 4. Estado de trabajo (pestañas, abiertos y borradores)

| Dato | Dónde vive | ¿Se sincroniza? |
|---|---|---|
| Pestañas de colección abiertas y su orden | SQLite local (`ui_state`) | No |
| Endpoints abiertos por colección y el seleccionado | SQLite local | No |
| Borradores | SQLite local (`drafts`), guardado con debounce de 500 ms | No |
| Ambiente activo por colección | SQLite local | No |
| Última respuesta por endpoint | Memoria | No |

Reglas:

- Un borrador es una copia completa del endpoint con los cambios. "Guardar" lo convierte en el endpoint y lo borra de `drafts`.
- Los borradores **sobreviven a reinicios** de la app.
- Si el endpoint cambió en el servidor (otro dispositivo u otro usuario) mientras tenía borrador, al abrirlo se avisa: "Este endpoint cambió desde que empezaste a editarlo" con opciones *Ver diferencias*, *Mantener mi borrador*, *Descartar mi borrador*.
- Si el endpoint fue eliminado en el servidor, el borrador queda como "Sin título (recuperado)" para que el usuario decida si lo guarda.
- Autoguardado (opcional, en Ajustes): guarda el borrador como endpoint tras 2 s sin escribir.

---

## 5. Variables

### 5.1 Niveles

| Nivel | Definida en | Aplica a | Compartida |
|---|---|---|---|
| Colección | La colección | Todos los endpoints de la colección, con cualquier ambiente o sin ambiente | Sí (valor no secreto) |
| Ambiente | Un ambiente de la colección | Los endpoints de la colección cuando ese ambiente está activo | Sí (valor no secreto) |
| Personalizada | El usuario | Sus destinos (ver §5.4) | No, es personal |
| Dinámica | Sistema | Siempre | — |

Dinámicas: `{{$uuid}}`, `{{$timestamp}}`, `{{$isoTimestamp}}`, `{{$randomInt}}`. Los nombres que empiezan con `$` están reservados.

### 5.2 Precedencia (de mayor a menor)

1. **Personalizada**, según especificidad de su destino:
   1. colección + ambiente activo
   2. colección
   3. todas las colecciones
2. **Ambiente activo** de la colección
3. **Colección**
4. **Dinámicas**

Solo cuentan las variables **habilitadas**. Si ninguna resuelve, `{{nombre}}` queda sin reemplazar y **la petición no se envía** (tampoco la del token OAuth 2.0): la respuesta lista las variables sin definir. Se comprueba después del pre-script, así que las que este defina cuentan.

Ejemplo: `{{token}}` existe en la colección, en el ambiente `qa` y en una personalizada con destino "Colección Pagos". Con `qa` activo en Pagos se usa la **personalizada**. En otra colección sin personalizada se usaría la del ambiente.

### 5.3 Advertencias al crear o renombrar

Al crear una variable o cambiar su nombre o sus destinos, se calcula si **tapa** o **queda tapada** por otra con el mismo nombre. No se bloquea, se **advierte** con detalle y se pide confirmar:

| Caso | Mensaje |
|---|---|
| Variable de colección cuyo nombre existe en ambientes de la colección | "Los ambientes *qa* y *prod* la sobrescriben: allí no tendrá efecto." |
| Variable de ambiente cuyo nombre existe en la colección | "Sobrescribe la variable de colección `x` cuando *qa* esté activo." |
| Variable de colección o ambiente tapada por una personalizada del usuario | "Tu variable personalizada `x` la sobrescribe en esta colección." |
| Personalizada que tapa variables existentes | Lista de colecciones/ambientes afectados y el valor que reemplaza. |

**Único caso que se bloquea:** dos variables personalizadas con el mismo nombre y destinos **de la misma especificidad que se solapan** (ambas "todas"; ambas con la misma colección; ambas con la misma colección + ambiente). Mensaje: "Ya existe la personalizada `x` para *Pagos / qa*. Edita esa o cambia el destino."

Otras validaciones:

- Nombre: `^[A-Za-z_][A-Za-z0-9_.\-]*$`, único por nivel (colección, cada ambiente, usuario+destino).
- Las variables de colección y ambiente de una **colección compartida** las crean o editan solo `propietario` y `editor`.
- Marcar una variable como protegida la marca también como secreta; quitar la protección exige una sesión de desbloqueo y deja el valor como secreto, no como público.

### 5.4 Variables personalizadas

- Son **del usuario**: nadie más las ve, aunque apunten a colecciones compartidas.
- Tienen **un solo valor**, un indicador de secreta, habilitada/deshabilitada y una lista de destinos.
- Tipos de destino:
  - **Todas las colecciones**
  - **Colección** (cualquier ambiente o sin ambiente)
  - **Colección + ambiente** (puede elegirse un ambiente de varias colecciones distintas)
- Gestor global: tabla con nombre, valor (oculto si es secreta), destinos como etiquetas, y un selector de destinos con árbol colección → ambientes con casillas.
- Si el usuario pierde acceso a una colección (dejó de estar compartida) o se borra un ambiente, el destino se marca como **inactivo** (no se elimina) y se muestra atenuado.

### 5.5 Variables secretas

- Cualquier variable de colección o ambiente puede marcarse como secreta.
- El valor de una secreta **es propio de cada usuario**: se guarda en `user_secret_values` y nunca lo ve otro miembro de la colección compartida.
- Al compartir, los demás ven la variable con valor vacío y un aviso "Define tu valor".
- En la interfaz se muestran como `••••••` con botón para revelar.
- `moray.env.set()` y la importación marcan como secretas, por defecto, las variables cuyo nombre contiene `token`, `secret`, `password`, `pass`, `key`, `auth` o `credential`.

### 5.6 Variables protegidas

Nivel de seguridad por encima de las secretas. **Toda variable protegida es también secreta**: su valor es propio de cada usuario y nunca se comparte.

**Dónde se pueden usar:** variables de colección, de ambiente y personalizadas. Se activa con la opción *Protegida* al crear o editar la variable.

**Ver el valor (desbloqueo):**
- Se muestra `🔒 ••••••` con un botón *Desbloquear*.
- Métodos: **Windows Hello / Touch ID** (huella, rostro o PIN del equipo) y, como respaldo, la **clave maestra**. Si el equipo no tiene biometría configurada, se pide la clave maestra.
- Al desbloquear se abre una **sesión de desbloqueo** de 5 minutos (configurable de 1 a 30 en Ajustes): durante ese tiempo se pueden ver y editar todos los valores protegidos sin volver a verificar.
- La sesión termina antes si se bloquea o suspende el equipo (se puede desactivar en Ajustes; solo Windows), la app se minimiza más de 1 minuto o el usuario pulsa *Bloquear ahora*.
- La barra de estado muestra un candado con el estado y la cuenta regresiva.
- Editar el valor, quitar la protección o copiar el valor exigen una sesión de desbloqueo activa.

**Usarla al enviar (sin desbloquear):**
- Una petición que usa variables protegidas **se envía sin pedir desbloqueo**.
- El valor nunca llega a la interfaz: la sustitución ocurre en Rust justo antes de enviar (§8.1).
- Se enmascaran como `••••` en la pestaña *Enviada*, en *Copiar cURL* (con la opción *Copiar con valores*, que exige desbloqueo), en la consola de scripts, en el tooltip de variables y en el panel de variables (la tabla del panel solo los muestra en claro durante una sesión de desbloqueo).
- Todo header, param o campo del body cuya plantilla incluya una variable protegida se muestra enmascarado completo (así también queda oculto, por ejemplo, un `Authorization: Basic` calculado con ella).
- Si la respuesta del servidor contiene el valor en texto, se reemplaza por `••••` antes de mostrarla y antes de pasarla al post-script.
- Si en este equipo la bóveda aún no está abierta (equipo nuevo), enviar pide la clave maestra una vez.

**Scripts:**
- `moray.vars.get()` devuelve `null` para una variable protegida y registra un aviso en la consola.
- `moray.env.set()` sobre una variable protegida falla con un error claro.
- Así, ni siquiera un script de una colección compartida puede leer el valor.

**Compartir y exportar:**
- En una colección compartida, los demás miembros ven la variable marcada como protegida y sin valor; cada uno define el suyo (también protegido).
- Los valores protegidos no se incluyen en ninguna exportación (JSON propio, Postman, cURL sin desbloqueo).

**Clave maestra y recuperación:**
- La primera vez que el usuario marca una variable como protegida, un asistente le pide crear la clave maestra (mínimo 12 caracteres, con confirmación) y le muestra **una sola vez** un **código de recuperación** para guardar. Después ofrece activar Windows Hello / Touch ID en ese equipo.
- **Equipo nuevo:** tras iniciar sesión, las variables protegidas aparecen como "Bloqueadas en este equipo" hasta ingresar la clave maestra; luego se puede activar la biometría en ese equipo.
- **Cambiar la clave maestra:** exige la clave actual (o el código de recuperación) y solo vuelve a cifrar la clave de la bóveda; los valores no cambian.
- **Olvido:** con el código de recuperación se define una clave maestra nueva. Sin clave ni código, los valores protegidos **no se pueden recuperar**: se ofrece *Restablecer bóveda*, que borra esos valores y conserva las definiciones de las variables.
- **Cerrar sesión** elimina la clave de la bóveda de este equipo.

**Criptografía (resumen; detalle en §11):**
- Clave maestra → **Argon2id** (sal por usuario) → clave de cifrado de claves (KEK).
- La **clave de la bóveda** (256 bits, aleatoria) se guarda en el servidor cifrada con la KEK, y otra copia cifrada con una clave derivada del código de recuperación.
- Cada valor protegido se cifra con la clave de la bóveda usando **XChaCha20-Poly1305**, nonce aleatorio y como datos asociados `user_id` + `variable_id` (impide mover un valor cifrado a otra variable).
- Todo el cifrado ocurre en **Rust**. En cada equipo, la clave de la bóveda se guarda en el llavero del sistema y Rust solo la usa tras la verificación de Windows Hello / Touch ID o de la clave maestra. El servidor nunca ve los valores ni la clave.

### 5.7 Panel "Variables" de la colección

Una vista consolidada para depurar: lista de todos los nombres usados en la colección, con columnas *Colección*, *Ambiente activo*, *Personalizada* y **Valor efectivo** con su origen. Resalta las tapadas y las usadas en endpoints pero no definidas.

---

## 6. URL base y rutas

### 6.1 Ambiente

- Cada ambiente tiene un campo opcional **URL base** (p. ej. `https://qa.api.empresa.com/v1`). Admite variables.
- Se normaliza al guardar: se quita la `/` final.

### 6.2 Endpoint

El endpoint guarda un único campo `url`:

| Situación al escribir | Qué se guarda | Ejemplo |
|---|---|---|
| El ambiente activo tiene URL base | **Solo la ruta** | `/users/{{id}}` |
| No hay ambiente activo, o no tiene URL base | **La URL completa** que escribió el usuario | `https://httpbin.org/get` |

Reglas al **enviar**:

1. Si `url` es absoluta (empieza con `scheme://` o con `{{variable}}` que resuelve a una URL absoluta), se usa tal cual, aunque el ambiente tenga URL base.
2. Si `url` es relativa y hay URL base → `baseUrl + url` (asegurando una sola `/` entre ambas).
3. Si `url` es relativa y **no** hay URL base → error claro: "Este endpoint usa una ruta relativa y el ambiente activo no tiene URL base. Elige otro ambiente o escribe la URL completa." No se envía.

Reglas de **edición**:

- Con URL base activa, si el usuario pega una URL que **empieza con esa URL base**, se recorta automáticamente a la ruta (y se informa con un aviso breve).
- Si pega una URL absoluta distinta, se guarda absoluta; el chip de URL base se atenúa con el texto "No se usa la URL base".
- Si cambia de ambiente y la URL base nueva es distinta, la ruta se mantiene y solo cambia el prefijo.

### 6.3 Path params

`/users/:id` y `/users/{{id}}` son válidos. Cada `:nombre` de la URL es una *path variable* del endpoint:

- Se resalta en la URL con un color distinto al de las `{{variables}}`.
- Al escribir `:` al inicio de un segmento se ofrecen las usadas en otros endpoints de la colección (Tab) o crear la escrita (Enter).
- La pestaña Params muestra una fila por cada una, en el orden de la URL, con valor y descripción. El valor es fijo o usa `{{variables}}` y es propio de cada endpoint; si la variable sale de la URL, su fila desaparece y el valor se olvida al guardar.
- Al enviar y al copiar cURL se sustituyen, codificando espacios, `/`, `?` y `#`. Con algún valor vacío no se puede enviar.
- Se sincronizan con el endpoint (`path_params`). Los importadores de Postman y OpenAPI traen sus valores y descripciones.

---

## 7. Autenticación de las peticiones (herencia)

> Decisión asumida (no confirmada explícitamente): herencia de auth, como en Postman.

- La **colección** define una auth por defecto.
- Cada **ambiente** puede dejarla en "Heredar de la colección" o definir la suya.
- Cada **endpoint** tiene por defecto **"Heredar"**: usa la del ambiente activo, o la de la colección si el ambiente hereda o no hay ambiente.
- La pestaña Auth del endpoint muestra de dónde viene la auth efectiva cuando hereda.
- Tipos: ninguna, Bearer, Basic, API Key (header o query), OAuth 2.0 client credentials (con caché del token por URL + client id + scope).
- Un header `Authorization` definido manualmente en Headers tiene prioridad sobre la auth.
- Todos los campos aceptan variables; se recomienda usar variables secretas para tokens y contraseñas.

---

## 8. Ejecución de peticiones y scripts

### 8.1 Envío

- Por un **comando Rust propio** (`http_send`, con `reqwest`), no por `tauri-plugin-http`: así los valores protegidos se sustituyen en Rust y nunca pasan por el webview.
- Flujo: la interfaz arma la petición con variables normales ya resueltas y deja cada variable protegida como marcador opaco (`⟦protected:<variable_id>⟧`) y adjunta el valor cifrado (texto cifrado y nonce, que no son secretos) de las variables que usa. Rust descifra, sustituye, envía y devuelve la respuesta con el valor enmascarado (§5.6): cuerpo, headers y mensajes de error, también en las grafías JSON y URL-encoded.
- Marcadores adicionales: `⟦protected:<id>#url⟧` en partes `x-www-form-urlencoded` (Rust codifica el valor al sustituir) y `⟦base64:<plantilla>⟧` para credenciales Basic que contienen marcadores (Rust sustituye y recién entonces codifica en base64).
- La petición «Enviada» que muestra la interfaz se enmascara en la propia interfaz a partir de la plantilla con marcadores (`core/vault/markers.ts`), no la devuelve Rust: la interfaz ya tiene la petición y nunca tuvo el valor.
- El valor sustituido solo existe en Rust y se borra de memoria (`zeroize`) al terminar el envío.
- Cancelación por id de petición (`http_cancel`), timeout total, seguimiento de redirecciones configurable y opción de ignorar certificados.
- **No enviar `Origin`** salvo que el usuario lo defina (filtros CORS de servidores como Spring Security responden 403 a `Origin: tauri://localhost`). Con `reqwest` no se añade por defecto.
- Timeout total configurable, cancelación con botón y aviso específico de cada caso.
- `form-data` con archivos: el archivo se lee con `tauri-plugin-fs` al enviar; en el endpoint se guarda solo la ruta local (se marca como "archivo no disponible en este equipo" si no existe).
- Opción global "Ignorar errores de certificado SSL".

### 8.2 Scripts

API expuesta en pre y post scripts:

```js
moray.vars.get('nombre')            // valor efectivo según la precedencia
moray.env.set('nombre', 'valor')    // ver reglas abajo
moray.request.url / .method / .headers / .body   // modificables en pre-script
moray.response.status / .headers / .text / .json() / .timeMs / .size  // post-script
moray.test('nombre', () => moray.expect(x).toBe(y))
moray.expect(x).toBe/.toEqual/.toBeTruthy/.toBeFalsy/.toContain/.toMatch
                 /.toBeGreaterThan/.toBeLessThan/.toHaveProperty/.not
moray.log(...)
```

Las variables protegidas no son accesibles desde scripts (§5.6).

Reglas de `moray.env.set(nombre, valor)`:

1. Si la variable existe y es **secreta** → se guarda como **valor propio del usuario** (permitido también a lectores).
2. Si no, y el usuario puede editar la colección → se guarda en el **ambiente activo** (o en la colección si no hay ambiente). Si no existía, se crea; se marca secreta si su nombre parece credencial (§5.5).
3. Si el usuario es **lector** → se guarda como override **solo local** (no se sincroniza) y se registra un aviso en la consola.

Los tests se muestran en el orden en que se declararon (no en el de finalización).

Cómo se ejecutan (fase 6):

- El **pre-script** corre antes de armar la petición, sobre las plantillas del endpoint (`{{variables}}` sin resolver). `moray.request` expone `url`, `method`, `headers` (objeto) y `body` (texto, solo JSON o texto); lo que cambie vale solo para ese envío y el endpoint guardado no se toca. Si el pre-script falla, la petición no se envía.
- El **post-script** recibe la respuesta ya enmascarada (§5.6) con `headers` en minúsculas. Un fallo suyo se muestra en la consola y no invalida la respuesta.
- Los scripts son el cuerpo de una función `async`: se puede usar `await` al nivel superior.
- `moray.env.set` guarda el valor al terminar el script y el resto del envío ya usa el valor nuevo. La regla 3 (lector, override local) queda pendiente hasta la fase 4b.
- Cada ejecución usa un Worker nuevo que se termina al acabar o a los 5 s.

### 8.3 Seguridad de los scripts

Como las colecciones se comparten, un script puede venir de otra persona:

- Los scripts se ejecutan en un **Web Worker** aislado, sin acceso a las APIs de Tauri, al sistema de archivos ni a la red (solo reciben `request`/`response`/variables y devuelven cambios, tests y logs).
- Antes de ejecutar el código del usuario, el Worker elimina `fetch`, `XMLHttpRequest`, `WebSocket`, `WebTransport`, `EventSource`, `importScripts`, `Worker`, `SharedWorker`, `BroadcastChannel`, `indexedDB`, `caches` y `postMessage` (en el objeto global y en toda su cadena de prototipos). Defensa adicional pendiente: un `csp` en `tauri.conf.json` con `connect-src` restringido (hoy es `null`).
- Timeout de 5 s por script.
- La primera vez que se va a ejecutar un script de una colección **compartida por otra persona** (o cuando cambió desde la última aprobación), se pide confirmación: "Esta colección contiene scripts de *Ana*. ¿Confiar y ejecutarlos?". La aprobación se guarda por colección y hash del script.

---

## 9. Usuarios, sesión y backend

### 9.1 Supabase

- Proyecto Supabase con Auth y PostgreSQL. Desarrollo local con **Supabase CLI** (`supabase start`, requiere Docker). La CLI es una devDependency del workspace: se invoca como `pnpm exec supabase …` (en este documento se abrevia `supabase …`).
- Esquema y políticas en `supabase/migrations/*.sql`. **Todas las tablas con RLS activado.**
- El cliente usa la clave pública (anon/publishable). Nunca la `service_role` en la app.
- Configuración en `apps/desktop/.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`); `.env.example` versionado.
- Nota del plan gratuito: el proyecto se **pausa** tras unos 7 días sin actividad; se reactiva desde el panel de Supabase.

### 9.2 Inicio de sesión

- **Email y contraseña:** registro con confirmación por email, inicio de sesión, recuperación de contraseña.
- **Google y GitHub:** OAuth con **PKCE**:
  1. `supabase.auth.signInWithOAuth({ provider, options: { redirectTo: 'moray://auth/callback', skipBrowserRedirect: true } })` con `flowType: 'pkce'`.
  2. Abrir la URL en el navegador del sistema (`tauri-plugin-opener`).
  3. Recibir `moray://auth/callback?code=…` con `tauri-plugin-deep-link`.
  4. `supabase.auth.exchangeCodeForSession(code)`.
- Los enlaces de confirmación de email y recuperación de contraseña también llegan por deep link.
- En Windows se usa `tauri-plugin-single-instance` (con la feature de deep link) para que el enlace llegue a la instancia que ya está abierta.
- Registrar `moray://auth/callback` en *Redirect URLs* de Supabase y configurar las apps OAuth en Google Cloud y GitHub.
- **Almacenamiento de la sesión:** adaptador de `storage` para supabase-js que guarda los tokens en el **llavero del sistema** (comando Rust con el crate `keyring`), no en `localStorage`.
- Si al iniciar no hay conexión y existe una sesión guardada (aunque el access token haya expirado), la app **abre en modo sin conexión** con los datos locales de ese usuario. Al volver la conexión, refresca la sesión; si el refresh falla, pide iniciar sesión otra vez sin perder los cambios pendientes.
- **Cerrar sesión:** si hay cambios sin sincronizar, se advierte. Opción "Borrar datos locales de este equipo".
- Varios usuarios en el mismo equipo: la base local es **un archivo SQLite por usuario** (`moray-<userId>.db`).

### 9.3 Perfil

`profiles` (id = `auth.users.id`, email, nombre visible, avatar) creado por trigger al registrarse. Se usa para mostrar quién compartió o editó algo.

---

## 10. Colecciones compartidas

- Solo se comparten **colecciones**. Lo que se comparte con ellas: carpetas, endpoints, ambientes, variables de colección y de ambiente (sin valores secretos), auth y scripts.
- **No** se comparten: variables personalizadas, valores secretos, borradores, ambiente activo, pestañas abiertas.

Roles:

| Rol | Ver y enviar | Editar endpoints, carpetas, ambientes, variables | Compartir y cambiar roles | Eliminar colección |
|---|---|---|---|---|
| Propietario | ✔ | ✔ | ✔ | ✔ |
| Editor | ✔ | ✔ | ✗ | ✗ |
| Lector | ✔ | ✗ (puede definir sus valores secretos y duplicar la colección como propia) | ✗ | ✗ |

Flujo:

- El propietario invita por **email** y elige rol.
- Si el email ya tiene cuenta, la colección le aparece al sincronizar. Si no, queda como **invitación pendiente** y se activa cuando se registre con ese email.
- El propietario puede cambiar roles y revocar accesos; el invitado puede **abandonar** la colección.
- Al perder el acceso, la colección desaparece del equipo en la siguiente sincronización (si estaba abierta, se cierra con aviso; los borradores se ofrecen para guardar en una colección propia).
- Indicadores: ícono de compartida, "Compartida por *Ana*" y "Última edición por *Luis*, hace 5 min".

---

## 11. Modelo de datos

### 11.1 Servidor (PostgreSQL)

Convenciones para tablas sincronizables: `id uuid` (generado en el cliente), `rev bigint` (secuencia global, la asigna un trigger en cada insert/update), `updated_at timestamptz`, `updated_by uuid`, `deleted_at timestamptz` (borrado lógico).

```
profiles(id PK → auth.users, email, display_name, avatar_url)

collections(id, owner_id → profiles, name, description, auth jsonb,
            rev, updated_at, updated_by, deleted_at)

collection_members(collection_id, user_id, role: 'editor'|'viewer', added_by, created_at,
                   PK(collection_id, user_id))           -- el propietario no se lista aquí
collection_invitations(id, collection_id, email, role, invited_by, created_at, accepted_at)

folders(id, collection_id, parent_id NULL, name, sort_order, rev, …)

endpoints(id, collection_id, folder_id NULL, name, method, url,
          params jsonb, headers jsonb, body jsonb, auth jsonb,
          pre_script text, post_script text, sort_order, rev, …)

environments(id, collection_id, name, base_url NULL, auth jsonb NULL,  -- NULL = heredar
             sort_order, rev, …)

variables(id, collection_id, environment_id NULL,   -- NULL = variable de colección
          key, value, is_secret, is_protected, enabled, rev, …,   -- is_protected implica is_secret
          UNIQUE(collection_id, environment_id, key) WHERE deleted_at IS NULL)

user_secret_values(user_id, variable_id, value NULL,        -- texto si es secreta
                   value_ciphertext bytea NULL, nonce bytea NULL,  -- si es protegida
                   rev, updated_at, PK(user_id, variable_id))     -- solo visible para su dueño

user_vault(user_id PK, kdf jsonb,                  -- algoritmo Argon2id, sal, memoria, iteraciones
           wrapped_key bytea,                      -- clave de la bóveda cifrada con la KEK de la clave maestra
           recovery_wrapped_key bytea,             -- copia cifrada con la clave del código de recuperación
           created_at, updated_at)

custom_variables(id, user_id, key, value NULL, value_ciphertext bytea NULL, nonce bytea NULL,
                 is_secret, is_protected, enabled, rev, …)
custom_variable_targets(id, custom_variable_id,
                        kind: 'all'|'collection'|'environment',
                        collection_id NULL, environment_id NULL, rev, …)
```

Formatos JSON:

```ts
type KV = { key: string; value: string; enabled: boolean; description?: string };
type Body =
  | { type: 'none' }
  | { type: 'json' | 'text'; content: string }
  | { type: 'urlencoded'; fields: KV[] }
  | { type: 'form'; fields: (KV & { kind: 'text' | 'file'; filePath?: string })[] };
type Auth =
  | { type: 'inherit' } | { type: 'none' }
  | { type: 'bearer'; token: string }
  | { type: 'basic'; username: string; password: string }
  | { type: 'apikey'; key: string; value: string; in: 'header' | 'query' }
  | { type: 'oauth2'; tokenUrl: string; clientId: string; clientSecret: string; scope?: string };
```

### 11.2 RLS

- Función `collection_role(collection_id) returns text` (`security definer`): `'owner' | 'editor' | 'viewer' | null` para `auth.uid()`.
- `collections`: `select` si el rol no es null; `update` owner/editor (campos limitados para editor); `delete` solo owner.
- `folders`, `endpoints`, `environments`, `variables`: `select` con cualquier rol; `insert/update/delete` con owner o editor.
- `collection_members` e `collection_invitations`: gestionadas solo por el owner; el miembro puede verse a sí mismo y borrarse (abandonar).
- `user_secret_values`, `user_vault`, `custom_variables`, `custom_variable_targets`: solo `user_id = auth.uid()`; un target solo puede apuntar a colecciones con rol no nulo.
- Pruebas de RLS con **pgTAP** (`supabase test db`): cada rol intenta leer y escribir cada tabla.

### 11.3 Local (SQLite)

- Las mismas tablas (sin `profiles` completos: solo caché de nombres), más:
  - `outbox(id, table_name, row_id, op: 'upsert'|'delete', payload json, base_rev, created_at, attempts, last_error)`
  - `sync_state(key, value)`: `last_rev`, `last_full_sync_at`
  - `ui_state(key, value json)`: pestañas, abiertos, ambiente activo por colección, scripts aprobados
  - `drafts(endpoint_id, collection_id, payload json, base_rev, updated_at)`
  - `local_overrides(collection_id, key, value)` (valores fijados por scripts de lectores)
  - Los valores protegidos se guardan localmente también **cifrados**; la clave de la bóveda vive en el llavero del sistema, nunca en SQLite.
- Migraciones locales versionadas (`apps/desktop/src/data/local/migrations`).

---

## 12. Sincronización (offline-first)

**Principio:** la interfaz lee y escribe **siempre en SQLite local**. El motor de sincronización mueve cambios entre SQLite y Supabase en segundo plano.

### 12.1 Escritura

1. Guardar en SQLite y agregar una entrada a `outbox` con el `rev` que tenía la fila (`base_rev`), en la misma transacción.
2. Si hay conexión, el motor hace push (debounce de 1 s).

### 12.2 Push

- RPC `push_changes(changes jsonb)` (`security invoker`, así aplica RLS). Por cada cambio:
  - Si la fila no existe o su `rev` = `base_rev` → se aplica y se devuelve el nuevo `rev`.
  - Si no → **conflicto**: se devuelve la fila del servidor sin aplicar.
  - Si RLS lo rechaza → error `forbidden` (p. ej. el rol cambió a lector).
- El cliente actualiza `rev` local y quita de `outbox` lo aplicado.

### 12.3 Pull

- RPC `pull_changes(since_rev bigint)` → filas visibles con `rev > since_rev` en todas las tablas sincronizables (incluye borradas lógicamente), más la lista de `collection_id` a los que el usuario tiene acceso y su rol.
- El cliente aplica (upsert/borrado) **sin pisar filas con cambios en `outbox`** (esas se resuelven en el push) y elimina localmente las colecciones a las que ya no tiene acceso.
- Cuándo: al iniciar, al recuperar conexión, cada 60 s y tras cada push. (Fase posterior: Supabase Realtime para avisos inmediatos.)
- **Reconciliación completa** al iniciar sesión y una vez por arranque: el servidor devuelve `(tabla, id, rev)` de todo lo visible y el cliente pide lo que difiere. Cubre el caso de transacciones que confirman con un `rev` menor al último leído.

### 12.4 Conflictos

| Entidad | Resolución |
|---|---|
| Endpoint | Diálogo con diferencias: *Usar la mía* (reenvía con el `rev` nuevo), *Usar la del servidor*, *Guardar la mía como copia*. |
| Resto (carpetas, ambientes, variables, colección) | Gana el servidor; se avisa con un toast con detalle y botón "Ver mi versión" (queda en un registro local de conflictos 7 días). |
| Borrado en servidor vs. edición local | Se ofrece restaurar como nuevo elemento. |

### 12.5 Indicadores y errores

- Ícono ⟳ con estado (§3.7) y contador de pendientes.
- Reintentos con backoff exponencial (máx. 5 min). Errores `forbidden` no se reintentan: se revierte el cambio local y se explica.
- Los borrados lógicos se purgan en el servidor tras 30 días (`pg_cron`, fase posterior).

---

## 13. Importar y exportar

- **cURL** (bash y cmd): abre como endpoint nuevo en la colección activa. Si la URL empieza con la URL base del ambiente activo, se guarda como ruta.
- **Colección de Postman v2.x**: crea una colección nueva; carpetas y endpoints; las variables de la colección de Postman pasan a variables de colección. Los scripts `pm.*` no se convierten (se listan en avisos).
- **Ambiente de Postman**: se importa **dentro de una colección elegida** como ambiente. Si tiene `baseUrl`/`base_url`/`host`, se ofrece usarla como URL base.
- **OpenAPI 3 / Swagger 2 (JSON o YAML)**: crea colección, una carpeta por tag, rutas relativas, ejemplos de body desde los schemas y un ambiente con la URL base de `servers[0]`.
- **Exportar**: copiar endpoint como cURL; exportar colección a JSON propio (para respaldo); exportar a Postman v2.1 (fase posterior).

---

## 14. Requisitos no funcionales

- Arranque en menos de 2 s con una base local de 50 colecciones / 5 000 endpoints.
- Cambiar de endpoint abierto en menos de 50 ms (sin red ni consultas pesadas).
- Árbol virtualizado a partir de 500 nodos.
- Sin telemetría. El único servicio remoto es Supabase.
- Interfaz en español neutro. Textos centralizados en `src/i18n/es.ts` para facilitar otro idioma después.
- Accesibilidad: navegación por teclado en sidebar, árbol y pestañas; roles ARIA; foco visible.
- Errores siempre con mensaje accionable (qué pasó y qué hacer).

---

## 15. Arquitectura y estructura del repositorio

```
moray/
├─ CLAUDE.md
├─ docs/
│  └─ SPEC.md                     ← este documento
├─ apps/
│  └─ desktop/
│     ├─ src/
│     │  ├─ core/                 ← lógica pura, sin React ni Tauri. 100% probada.
│     │  │  ├─ variables/         resolución, precedencia, detección de colisiones (§5)
│     │  │  ├─ url/               URL base, rutas, params ↔ query (§6)
│     │  │  ├─ auth/              herencia y aplicación de auth (§7)
│     │  │  ├─ request/           armado de la petición final y cURL
│     │  │  ├─ scripts/           API moray.*, expect, ejecución en worker (§8)
│     │  │  └─ importers/         curl, postman, openapi (§13)
│     │  ├─ data/
│     │  │  ├─ local/             SQLite: esquema, migraciones, repositorios
│     │  │  ├─ remote/            cliente Supabase, adaptador de sesión (llavero)
│     │  │  └─ sync/              motor de sincronización (§12)
│     │  ├─ state/                stores de zustand (sesión, pestañas, colección activa, borradores)
│     │  ├─ features/             auth, collections, sidebar, endpoint-editor, response,
│     │  │                        environments, variables, custom-variables, sharing, settings
│     │  ├─ ui/                   componentes base (botón, modal, tabla KV, editor, menú)
│     │  ├─ i18n/es.ts
│     │  └─ main.tsx
│     ├─ src-tauri/               cascarón Rust, plugins, comandos (llavero), capacidades
│     ├─ .env.example
│     └─ package.json
├─ supabase/
│  ├─ config.jsonc                ← lo genera `supabase init` (CLI 3.x)
│  ├─ migrations/                 esquema, RLS, RPC push_changes / pull_changes
│  ├─ tests/                      pgTAP (RLS y RPC)
│  └─ seed.sql
├─ package.json                   workspace de pnpm
└─ pnpm-workspace.yaml
```

Plugins de Tauri: `sql` (SQLite), `fs`, `dialog`, `opener`, `deep-link`, `single-instance`, `window-state` (opcional).

Comandos Rust propios (`src-tauri/src/`):
- `http/`: `http_send`, `http_cancel` con `reqwest` (sustitución de valores protegidos y enmascarado, §8.1).
- `vault/`: crear, abrir, bloquear y cambiar la bóveda; cifrar y descifrar valores. Crates `argon2`, `chacha20poly1305`, `zeroize` (borrar claves de memoria).
- `keychain/`: llavero del sistema con el crate `keyring` (sesión de Supabase y clave de la bóveda).
- `biometric/`: verificación con **Windows Hello** (`UserConsentVerifier`, crate `windows`) y **Touch ID** (LocalAuthentication). `tauri-plugin-biometric` es solo para móviles, por eso es propio.

Dependencias Rust obligatorias además de `tauri`: `serde` (con `derive`) y `serde_json`, porque `tauri::generate_context!` las requiere.

---

## 16. Plan por fases

Cada fase termina con la app funcionando y sus validaciones en verde.

### Fase 0 — Base del proyecto
- Monorepo pnpm, app Tauri + React + TS + Tailwind, vitest, ESLint/Prettier.
- Proyecto Supabase local (Supabase CLI como devDependency; `supabase init`, `supabase start`).
- Validación: `pnpm -C apps/desktop test` en verde · `pnpm -C apps/desktop tauri dev` abre la ventana · `supabase status` muestra los servicios.

### Fase 1 — Núcleo local (sin login)
- SQLite local, colecciones, carpetas, endpoints, ambientes con URL base, variables de colección y ambiente, variables personalizadas con destinos y advertencias.
- Pestañas de colección, sidebar con *Abiertos* y árbol, borradores persistentes, ambiente activo recordado.
- Editor completo, envío HTTP, panel de respuesta, herencia de auth.
- Validación: pruebas de `core/variables` (precedencia y colisiones), `core/url` (las tres reglas de §6.2), `core/auth`; manual: crear colección con dos ambientes con distinta URL base, alternar y comprobar la URL en "Enviada"; editar dos endpoints, cambiar entre ellos y reiniciar la app sin perder borradores.

### Fase 2 — Inicio de sesión
- Migraciones `profiles`, pantallas de login/registro/recuperación, OAuth Google y GitHub con deep link, sesión en el llavero, modo sin conexión con sesión guardada, base local por usuario.
- Validación: registrar con email y confirmar por enlace; entrar con Google y con GitHub; cerrar y reabrir la app sin pedir login; desconectar la red y abrir la app.

### Fase 3 — Sincronización
- Esquema completo en Supabase, RLS, RPC `push_changes`/`pull_changes`, `outbox`, motor de sync, reconciliación, conflictos, indicador.
- Validación: `supabase test db` en verde; pruebas del motor con un servidor simulado; manual: editar sin red, reconectar y ver el cambio en otro equipo; provocar un conflicto de endpoint y resolverlo.

### Fase 4 — Secretos por usuario
- Sincronización de `user_secret_values`: el valor secreto de cada variable sigue en `variables.value` local, viaja en su propia entrada de `outbox` y se recibe en `variables.value`; nunca va en la fila compartida. Gana el servidor si dos equipos lo editan a la vez, sin aviso en pantalla.
- Validación: pruebas pgTAP (un usuario nunca ve el secreto de otro) y del motor con servidor simulado; manual: escribir un secreto en un equipo y verlo en el otro.

### Fase 4b — Compartir (aplazada)
- Aplazada hasta que se necesite trabajo en equipo. El esquema, la RLS y las pruebas por rol de `collection_members` y `collection_invitations` ya existen desde la fase 3.
- Pendiente: RPC para invitar y aceptar, UI de compartir, roles, abandono, revocación e indicadores («Compartida por…»), y aprobación de scripts ajenos.
- Validación: pruebas pgTAP por rol; manual con dos cuentas: invitar como lector (no puede editar, sí definir su secreto), subir a editor, revocar.

### Fase 5 — Variables protegidas
- Bóveda (Argon2id + XChaCha20-Poly1305 en Rust), clave maestra, código de recuperación, Windows Hello / Touch ID, sesión de desbloqueo, comando `http_send` con sustitución y enmascarado.
- Validación: pruebas Rust (`cargo test`) de cifrado, descifrado, cambio de clave y recuperación; prueba de que un valor protegido no aparece en *Enviada*, cURL, consola ni respuesta; manual: abrir la bóveda en un segundo equipo con la clave maestra y luego con Windows Hello.

### Fase 6 — Scripts e importadores
- Scripts en Web Worker con la API `moray.*`, importadores cURL, Postman (colección y ambiente) y OpenAPI.
- Validación: pruebas de cada importador con archivos de ejemplo en `core/importers/__fixtures__`; script que guarda un token tras un login y lo usa el siguiente endpoint.

### Fase 7 — Pulido
- Ajustes, temas, atajos, panel de variables consolidado, rendimiento (árbol virtualizado), instalador (`pnpm tauri build`).

---

## 17. Fuera de alcance (por ahora)

Historial de peticiones · GraphQL · WebSocket/SSE/gRPC · runner de colecciones · mocks · documentación pública · exportar a Postman · cifrado de extremo a extremo de las variables secretas no protegidas (las protege RLS; quien necesite más seguridad usa variables protegidas) · Supabase Realtime · equipos/organizaciones.

---

## 18. Decisiones pendientes

| # | Tema | Propuesta actual |
|---|---|---|
| 1 | Herencia de auth colección → ambiente → endpoint (§7) | Asumida; confirmar |
| 2 | ¿Los valores secretos (no protegidos) deben cifrarse en el cliente? | No: para eso están las protegidas |
| 3 | ¿Se persiste la última respuesta por endpoint entre reinicios? | No en el MVP |
| 4 | Reglas de la clave maestra (largo, complejidad) y formato del código de recuperación | Mínimo 12 caracteres; código de 24 caracteres en grupos |
