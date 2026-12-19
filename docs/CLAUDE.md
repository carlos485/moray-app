# Moray

Cliente de APIs de escritorio (estilo Postman) con una pestaña por colección, endpoints abiertos en el sidebar, ambientes por colección, variables en tres niveles, login con Supabase, sincronización offline-first y colecciones compartidas.

**La especificación completa está en `docs/SPEC.md`. Léela antes de implementar cualquier funcionalidad y síguela.** Si algo no está claro o hace falta desviarse, pregunta o propón el cambio en `docs/SPEC.md` antes de codificar.

## Stack
- `apps/desktop`: Tauri 2 + React + TypeScript + Vite + zustand + Tailwind CSS + CodeMirror 6
- `supabase/`: Auth, PostgreSQL con RLS, RPC de sincronización, pruebas pgTAP
- Gestor de paquetes: **pnpm** (workspace). No usar npm ni yarn.

## Comandos
- `pnpm install`
- `pnpm -C apps/desktop test` — vitest
- `cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml` — pruebas Rust (bóveda, envío)
- `pnpm -C apps/desktop lint` / `typecheck`
- `pnpm -C apps/desktop tauri dev` — app completa
- `pnpm -C apps/desktop tauri build` — instalador
- `supabase start` / `supabase db reset` / `supabase test db` — backend local (requiere Docker)
- `supabase migration new <nombre>` — nueva migración

## Arquitectura (reglas)
- `src/core/` es lógica pura: sin React, sin Tauri, sin Supabase. Todo cambio en `core` lleva pruebas.
- La interfaz **solo lee y escribe en SQLite local** (`src/data/local`). Nunca llama a Supabase directamente; eso lo hace `src/data/sync`.
- Toda escritura local sincronizable va en una transacción junto con su entrada en `outbox`.
- IDs `uuid` generados en el cliente. Borrado lógico (`deleted_at`), nunca físico, en tablas sincronizables.
- Cada tabla nueva en Supabase: RLS activado, políticas y prueba pgTAP en la misma migración o PR.
- Nunca usar la clave `service_role` en la app. Variables de entorno en `apps/desktop/.env` (hay `.env.example`).
- Tokens de sesión en el llavero del sistema, no en `localStorage`.
- Scripts de usuario solo en Web Worker aislado (ver SPEC §8.3). No ejecutar código de usuario en el hilo principal.
- Todo permiso de Tauri nuevo se declara en `src-tauri/capabilities/`.
- **Variables protegidas (SPEC §5.6):** su valor en claro nunca entra al webview salvo para mostrarse durante una sesión de desbloqueo. El cifrado, la sustitución al enviar y el enmascarado viven en Rust (`src-tauri/src/vault`, `src-tauri/src/http`). Nunca registrar valores protegidos en logs ni errores, y borrar claves de memoria con `zeroize`.
- Todo cambio en `src-tauri/src/vault` lleva pruebas con `cargo test`.

## Diseño
- Referencia visual: capturas en `docs/design/*.png` (exportadas del lienzo de diseño). Respetar la disposición: pestañas de colección arriba, barra de herramientas vertical, sidebar con *Abiertos* y árbol, editor arriba y respuesta abajo, barra de estado.
- Estilo sobrio tipo IDE (IntelliJ), denso. Tema oscuro y claro desde el inicio, con tokens en variables CSS.
- Tipografía: Inter (interfaz) y JetBrains Mono (código, URLs, variables).
- Tokens oscuro: fondo `#1E1F22`, barras `#2B2D30`, sidebar `#26282B`, bordes `#393B40`, texto `#DFE1E5`, texto atenuado `#9A9EA6`, acento `#548AF7` (texto sobre acento `#0F1115`).
- Tokens claro: fondo `#FFFFFF`, barras `#F2F3F5`, sidebar `#F7F8FA`, bordes `#DFE1E5`, texto `#1E1F22`, atenuado `#5E6270`, acento `#3B6FD6` (texto sobre acento `#FFFFFF`).
- Métodos (oscuro/claro): GET `#5FB865`/`#2E7D32`, POST `#E0A84A`/`#A6620A`, PUT `#6AA3F7`/`#1F5FCC`, DELETE `#F07A72`/`#C62828`, PATCH `#B490E8`/`#7A3FC2`.
- Acuarela solo como detalle: logo (anillos concéntricos), trazo de pincel bajo la pestaña activa, mancha tenue al pie del sidebar, ícono de la bóveda y la ilustración del inicio de sesión. Paleta: siena `#C27C4E`, ocre `#D9A441`, salvia `#7FA38A`, ultramar `#3F63B8`. Se logra con SVG (`feTurbulence` + `feDisplacementMap`), sin imágenes.
- Contraste mínimo 4.5:1 en todo texto, también el atenuado.

## Lecciones del prototipo anterior
- `Cargo.toml` necesita `serde` (feature `derive`) y `serde_json`, o falla `tauri::generate_context!`.
- No enviar header `Origin` salvo que el usuario lo defina: filtros CORS como el de Spring Security responden 403 a `Origin: tauri://localhost`.
- `prompt()`/`confirm()` no son fiables en el webview: usar diálogos propios.
- Los tests de scripts deben reportarse en orden de declaración.
- `StrictMode` ejecuta los efectos dos veces: proteger inicializaciones (sesión, sync) contra doble ejecución.

## Convenciones
- Interfaz y mensajes en **español neutro**; textos en `src/i18n/es.ts`.
- Código, nombres de archivos y commits en inglés. Commits con **Conventional Commits** (`feat:`, `fix:`, `refactor:`…).
- Clean code y SOLID; funciones pequeñas; sin lógica de negocio en componentes.
- Mensajes de error accionables: qué pasó y qué hacer.

## Forma de trabajo
- Implementar por fases (SPEC §16). Al cerrar una fase, ejecutar sus validaciones y reportar el resultado.
- Antes de dar algo por terminado: `test`, `typecheck` y `lint` en verde; si hubo cambios en `supabase/`, también `supabase db reset` y `supabase test db`.
- Si una decisión de §18 "Decisiones pendientes" afecta la tarea, preguntar antes de asumir.
