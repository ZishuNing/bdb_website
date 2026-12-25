import type { IncomingMessage, ServerResponse } from 'node:http';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

const API_ROUTES: Record<string, string> = {
  '/api/content': '/api/content.ts',
  '/api/upload': '/api/upload.ts',
  '/api/media': '/api/media.ts',
  '/api/auth/login': '/api/auth/login.ts',
  '/api/auth/logout': '/api/auth/logout.ts',
  '/api/auth/session': '/api/auth/session.ts',
};

type ApiHandler = (
  req: IncomingMessage,
  res: ServerResponse,
) => Promise<void> | void;

function bdbApiDevMiddleware(): Plugin {
  return {
    name: 'bdb-api-dev-middleware',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const rawUrl = req.url ?? '';
        const pathname = rawUrl.split('?')[0]?.replace(/\/+$/, '') ?? '';

        if (!pathname.startsWith('/api/')) {
          next();
          return;
        }

        const modulePath = API_ROUTES[pathname];
        if (!modulePath) {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'API route not found' }));
          return;
        }

        void (async () => {
          try {
            const mod = (await server.ssrLoadModule(modulePath)) as {
              default?: ApiHandler;
            };
            if (typeof mod.default !== 'function') {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(
                JSON.stringify({ error: `Missing handler for ${pathname}` }),
              );
              return;
            }
            await mod.default(req, res);
          } catch (err) {
            if (err instanceof Error) {
              server.ssrFixStacktrace(err);
            }
            if (!res.headersSent) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(
                JSON.stringify({
                  error:
                    err instanceof Error
                      ? err.message
                      : 'Internal server error',
                }),
              );
            }
          }
        })();
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  for (const [key, value] of Object.entries(env)) {
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }

  return {
    plugins: [react(), bdbApiDevMiddleware()],
  };
});
