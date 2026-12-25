import express from 'express';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import routes from './routes/index.js';

const publicDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');

export function createApp({ localOnly = true } = {}) {
  const app = express();
  app.disable('x-powered-by');

  // En modo local solo se aceptan peticiones dirigidas a este equipo,
  // para que otra web abierta en el navegador no pueda usar la API.
  if (localOnly) {
    app.use((req, res, next) =>
      ['localhost', '127.0.0.1', '[::1]'].includes(req.hostname) ? next() : res.status(403).send('Acceso solo local.'));
  }

  app.use('/api', express.json({ limit: '200kb' }), routes);
  app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }));

  app.use('/assets', express.static(join(publicDir, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
  app.use(express.static(publicDir));
  app.get('/{*path}', (req, res) => res.sendFile(join(publicDir, 'index.html')));

  app.use((err, req, res, next) => {
    const status = err.status || 500;
    if (status >= 500) console.error(err);
    res.status(status).json({
      error: status >= 500 ? 'Falló el servidor. Revisa la ventana donde se está ejecutando.' : err.type === 'entity.parse.failed' ? 'JSON no válido.' : err.message,
    });
  });
  return app;
}
