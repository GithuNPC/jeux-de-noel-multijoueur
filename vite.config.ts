import { resolve } from 'node:path';
import { defineConfig, type Plugin, type Connect } from 'vite';

function playRouteRewriteMiddleware(): Connect.NextHandleFunction {
  return (req, _res, next) => {
    if (req.url) {
      const [pathname, query] = req.url.split('?');
      if (pathname === '/play' || pathname === '/play/') {
        req.url = query ? `/play/index.html?${query}` : '/play/index.html';
      }
    }
    next();
  };
}

function playRoutePlugin(): Plugin {
  return {
    name: 'play-route-rewrite',
    configureServer(server) {
      server.middlewares.use(playRouteRewriteMiddleware());
    },
    configurePreviewServer(server) {
      server.middlewares.use(playRouteRewriteMiddleware());
    },
  };
}

export default defineConfig({
  plugins: [playRoutePlugin()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        play: resolve(__dirname, 'play/index.html'),
      },
    },
  },
});
