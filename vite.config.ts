import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

let isRefreshing = false;

function championsRefreshPlugin(): Plugin {
  return {
    name: 'champions-refresh-data',
    configureServer(server) {
      server.middlewares.use('/api/refresh-data', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: 'Método no permitido' }));
          return;
        }

        if (isRefreshing) {
          res.statusCode = 409;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: 'Ya hay una actualización en curso' }));
          return;
        }

        isRefreshing = true;
        const startedAt = Date.now();
        const cwd = process.cwd();
        const scriptPath = path.join(cwd, 'scripts', 'fetch_data.py');
        const child = spawn('python3', [scriptPath], { cwd });

        let stdout = '';
        let stderr = '';
        child.stdout.on('data', (chunk) => {
          stdout += String(chunk);
        });
        child.stderr.on('data', (chunk) => {
          stderr += String(chunk);
        });

        child.on('error', (err) => {
          isRefreshing = false;
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: err.message }));
        });

        child.on('close', (code) => {
          isRefreshing = false;
          res.setHeader('Content-Type', 'application/json');
          if (code === 0) {
            let metadata: unknown = null;
            try {
              const raw = fs.readFileSync(path.join(cwd, 'data', 'metadata.json'), 'utf-8');
              metadata = JSON.parse(raw);
            } catch {
              metadata = null;
            }
            res.statusCode = 200;
            res.end(
              JSON.stringify({
                ok: true,
                durationMs: Date.now() - startedAt,
                metadata,
              })
            );
          } else {
            res.statusCode = 500;
            res.end(
              JSON.stringify({
                ok: false,
                error: stderr.trim() || stdout.trim() || `El script salió con código ${code}`,
              })
            );
          }
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), championsRefreshPlugin()],
  server: {
    port: 5173,
  },
});
