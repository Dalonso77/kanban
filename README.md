# Kanban

Tablero kanban con Node.js, React y SQLite. Se abre en http://localhost:8080

## Abrirlo

Haz doble clic en `iniciar.bat`. La primera vez instala Express (necesita internet) y luego abre el navegador.
Requiere Node.js 22.13 o posterior.

Para dejarlo corriendo sin ventana: `levantar.bat`. Para apagarlo: `detener.bat`.

Desde una terminal: `npm install` y `npm start`.

## Atajos

| Tecla | Acción |
| --- | --- |
| C | Crear tarea |
| / | Buscar |
| Espacio sobre una tarea | Levantarla; flechas para moverla y espacio para soltarla |
| Esc | Cerrar la ventana abierta |

## Estructura (MVC)

| Carpeta | Contenido |
| --- | --- |
| `server/models` | Modelos: consultas a SQLite |
| `server/services` | Reglas del negocio, compartidas con el servidor MCP |
| `server/controllers` | Controladores: peticiones, validación y respuestas |
| `server/routes` | Rutas de la API (`/api/...`) |
| `client/src` | Vista: interfaz en React |
| `public` | Interfaz compilada, la que sirve Express |
| `data/kanban.db` | Tus datos |

## Datos y copias de seguridad

Cierra el kanban y copia la carpeta `data`. Antes de eliminar una tarea o un proyecto se guarda sola una copia en `data/respaldos` (las 30 más recientes).

## Agentes

El servidor MCP está en la carpeta vecina `kanban-mcp`. Usa los archivos de `server`, así que no muevas ni renombres esta carpeta.

## Configuración

Variables de entorno: `PORT` (8080), `HOST` (127.0.0.1) y `KANBAN_DB` (ruta de la base de datos).

El sistema no tiene inicio de sesión, así que solo acepta conexiones desde este equipo.
Con `HOST=0.0.0.0` queda abierto a la red: cualquiera que llegue al puerto podrá ver, editar y borrar todo.

## Cambiar la interfaz

`npm install`, luego `npm start` en una terminal y `npm run dev` en otra (http://localhost:5173).
Al terminar, `npm run build`. Pruebas de la API: `npm test`.
