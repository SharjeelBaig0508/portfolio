import { defineConfig } from 'astro/config';
import { handleRollup } from './src/lib/rollup.js';

// In production Cloudflare Pages runs functions/api/rollup.js. This serves the same handler in `astro dev`.
const devApi = {
  name: 'dev-api',
  configureServer(server) {
    server.middlewares.use('/api/rollup', async (req, res) => {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const hasBody = !['GET', 'HEAD'].includes(req.method);
      const response = await handleRollup(
        new Request('http://localhost/api/rollup', {
          method: req.method,
          body: hasBody ? Buffer.concat(chunks) : undefined,
        }),
      );
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(await response.text());
    });
  },
};

export default defineConfig({
  devToolbar: { enabled: false },
  vite: { plugins: [devApi] },
});
