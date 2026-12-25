import { exec } from 'node:child_process';
import { createApp } from './app.js';
import { db, dbFile } from './db.js';

const port = Number(process.env.PORT) || 8080;
// Sin inicio de sesión, por seguridad solo escucha en este equipo.
// Para abrirlo a la red local: HOST=0.0.0.0
const host = process.env.HOST || '127.0.0.1';
const localOnly = host === '127.0.0.1' || host === 'localhost';
const url = `http://localhost:${port}`;
const openBrowser = () => {
  if (process.env.KANBAN_OPEN && process.platform === 'win32') exec(`start "" "${url}"`);
};

const server = createApp({ localOnly }).listen(port, host, (err) => {
  if (err) {
    console.error(err.code === 'EADDRINUSE'
      ? `\nEl puerto ${port} ya está en uso. Si el kanban ya está abierto, entra a ${url}.\nSi es otro programa, ciérralo y vuelve a intentar.\n`
      : err);
    process.exit(1);
  }
  console.log(`\n  Kanban listo en ${url}\n  Base de datos: ${dbFile}\n  Para detenerlo: Ctrl + C\n`);
  openBrowser();
});

const stop = () => server.close(() => { db.close(); process.exit(0); }) && server.closeAllConnections();
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
