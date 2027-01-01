import { defineConfig } from 'vite';
import { createServer } from './server.mjs';

export default defineConfig({
  base: './',
  worker: { format: 'es' },
  build: { target: 'es2022' },
  plugins: [{
    name: 'artmap-local-tile-gateway',
    configureServer(server) {
      const handler=createServer().listeners('request')[0];
      server.middlewares.use((req,res,next)=>{
        if(req.url?.startsWith('/api/tiles/'))return handler(req,res);
        next();
      });
    }
  }]
});
