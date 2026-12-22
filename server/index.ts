// [GSA-SRV-B-ENTRY]
import 'dotenv/config';
import express from 'express';
import { registerRoutes } from './routes';
import path from 'path';
import fs from 'fs';
import zlib from 'zlib';
import cors from 'cors';

const app = express();
app.use(express.json());
app.use(cors());

// Built-in lightweight gzip compression for JSON APIs (cuts mobile payload ~75%)
app.use((req, res, next) => {
  if (!req.path.startsWith('/api') || !/\bgzip\b/i.test(req.headers['accept-encoding'] || '')) return next();
  const origJson = res.json.bind(res);
  res.json = (body: any) => {
    const raw = JSON.stringify(body);
    if (raw.length < 1024) return origJson(body);
    zlib.gzip(raw, (err, buf) => {
      if (err) return origJson(body);
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Vary', 'Accept-Encoding');
      res.send(buf);
    });
    return res;
  };
  next();
});

// [GSA-SRV-B-ENTRY-01: Health Check]
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// [GSA-SRV-B-ENTRY-02: Server Boot Initialization]
(async () => {
  try {
    const server = await registerRoutes(app);

    // Serve static client build in production
    const clientDist = path.resolve(process.cwd(), 'client/dist');
    if (fs.existsSync(clientDist)) {
      app.use(express.static(clientDist));
      app.get('*', (req, res) => {
        if (!req.path.startsWith('/api')) {
          res.sendFile(path.join(clientDist, 'index.html'));
        }
      });
    }
    
    const PORT = Number(process.env.PORT) || 5001;
    server.listen(PORT, "0.0.0.0", () => {
      console.log(`[API Server] Running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
})();
