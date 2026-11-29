# HoDow IA Desk

Versión de escritorio para Windows (Windows 10 y Windows 11) de **HoDow IA**, creada por **THE MASTER FF207 (Yokendry)**.

## Características principales

- **Arquitectura Multi-Modelo Real**: Motor principal **Cohere (`north-mini-code-1.0`)** con respaldo automático a **Google Gemini (`gemini-2.5-flash`)** para texto, visión de imágenes y análisis de documentos.
- **HoDow Vision Engine & Estudio de Imágenes**:
  - Generación de imágenes sin marcas externas (Gemini Native Image Gen, Imagen 3, AI Horde y Pollinations FLUX con auditoría visual).
  - Edición con IA por instrucciones, ajustes visuales en tiempo real (brillo, contraste, saturación, rotación 90°) y pila de historial con Deshacer / Rehacer / Revertir.
  - Marca de agua Crystal-Blur `"HoDow IA"`, marca invisible 2D-Haar DWT + 2D-DCT y metadatos C2PA/XMP firmados al exportar JPEG.
- **Documentos e Imágenes**: Adjunta imágenes y documentos (`.pdf`, `.docx`, `.xlsx`, `.txt`, `.md`, `.csv`, `.json`) con extracción local y análisis multimodal.
- **Gráficas y Encuestas Interactivas**: Renderizado en tiempo real de bloques `chart` y `poll` interactivos.
- **Fuentes de Wikipedia**: Conversión automática de `WIKI_SOURCE:` a enlaces verificables de Wikipedia.
- **Voz y Audio**: 3 voces femeninas (`Nicole`, `Sarah`, `Elena`) con soporte para servidor local Kokoro TTS (`kokoro_server.py`) y respaldo automático con síntesis de voz de Windows, además de dictado por micrófono.
- **Seguridad y Persistencia**: Almacenamiento local persistente de sesiones, mensajes y feedback, y cifrado de Clave API mediante Windows DPAPI (`safeStorage`).

## Desarrollo y Compilación

### Requisitos
- Node.js 20+ y npm

### Ejecutar en modo desarrollo
```bash
npm install
npm run dev
```

### Verificar tipos y compilar
```bash
npm run typecheck
npm run build
```

### Generar ejecutable e instalador de Windows (.exe)
```bash
npm run dist
```
El instalador (`HoDow-IA-Desk-Setup-1.0.0.exe`) y el ejecutable empaquetado (`release/win-unpacked/HoDow IA Desk.exe`) se generan en la carpeta `release/`.

## Arquitectura Segura (Sin Claves API en el Cliente)

Para evitar que cualquier usuario extraiga claves API del paquete Electron (`app.asar`), todas las credenciales reales (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GEMINI_API_KEY`, `COHERE_API_KEY`, `SESSION_SECRET`) viven exclusivamente en el backend serverless de **Cloudflare Workers** (`server/`).

### 1. Desplegar el Servidor Gratuito en Cloudflare Workers
```bash
cd server
npm install
npx wrangler login
npx wrangler secret put GOOGLE_CLIENT_ID
npx wrangler secret put GOOGLE_CLIENT_SECRET
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put COHERE_API_KEY
npx wrangler secret put SESSION_SECRET
npm run deploy
```
Al finalizar, Wrangler mostrará tu URL pública (ej. `https://hodow-ia-api.tu-usuario.workers.dev`).

### 2. Configurar Google Cloud Console
En **APIs y servicios → Credenciales → Cliente OAuth 2.0**, agrega como **URI de redireccionamiento autorizado**:
```text
https://hodow-ia-api.tu-usuario.workers.dev/auth/google/callback
```
Luego actualiza `BACKEND_URL` en `electron/config.ts` (o define `HODOW_BACKEND_URL`) con esa URL y compila la app.

### 3. Actualizaciones Automáticas (GitHub Releases)
1. En `package.json`, cambia `build.publish[0].owner` y `repo` por tu repositorio público de GitHub.
2. Incrementa `"version"` en `package.json`, ejecuta `npm run dist` y sube los archivos generados en `release/` (incluyendo `latest.yml` y el `.exe`) a un nuevo Release en GitHub.
3. Los usuarios verán el botón de nueva actualización directamente en la barra superior de la app.

