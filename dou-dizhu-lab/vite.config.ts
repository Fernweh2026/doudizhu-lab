import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * 本地开发微型落盘中间件：
 * 将每局结束的对局记录以 JSONL（每局一行）追加到 ../match-logs/YYYY-MM-DD.jsonl
 * 既无浏览器 5MB 上限，也方便随时读取复盘与统计分析。
 */
function matchLogPlugin(): Plugin {
  const logDir = path.resolve(process.cwd(), '..', 'match-logs');

  const ensureDir = () => {
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }
  };

  return {
    name: 'ddz-match-log-api',
    configureServer(server) {
      server.middlewares.use('/api/matches', (req, res, next) => {
        if (req.method === 'GET') {
          try {
            ensureDir();
            const files = fs
              .readdirSync(logDir)
              .filter((f) => f.endsWith('.jsonl'))
              .sort()
              .reverse();
            const records: unknown[] = [];
            let totalBytes = 0;

            for (const f of files) {
              const fp = path.join(logDir, f);
              totalBytes += fs.statSync(fp).size;
              const content = fs.readFileSync(fp, 'utf-8');
              const lines = content.split(/\r?\n/).filter((l) => l.trim().length > 0);
              for (const line of lines) {
                try {
                  records.push(JSON.parse(line));
                } catch {
                  // skip corrupt line
                }
              }
            }

            records.sort((a, b) => {
              const ta = (a as { playedAt?: string }).playedAt ?? '';
              const tb = (b as { playedAt?: string }).playedAt ?? '';
              return tb.localeCompare(ta);
            });

            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ records, totalBytes, fileCount: files.length, storage: 'disk', logDir }));
          } catch (err) {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: String(err) }));
          }
          return;
        }

        if (req.method === 'POST') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk;
          });
          req.on('end', () => {
            try {
              ensureDir();
              const parsed = JSON.parse(body);
              const dateStr = new Date().toISOString().slice(0, 10);
              const filePath = path.join(logDir, `${dateStr}.jsonl`);
              fs.appendFileSync(filePath, `${JSON.stringify(parsed)}\n`, 'utf-8');
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, file: path.basename(filePath) }));
            } catch (err) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: String(err) }));
            }
          });
          return;
        }

        if (req.method === 'DELETE' && (req.url === '/' || req.url === '' || !req.url)) {
          try {
            ensureDir();
            const files = fs.readdirSync(logDir).filter((f) => f.endsWith('.jsonl'));
            for (const f of files) {
              fs.unlinkSync(path.join(logDir, f));
            }
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ ok: true, deletedFiles: files.length }));
          } catch (err) {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: String(err) }));
          }
          return;
        }

        if (req.method === 'DELETE' && req.url && req.url.startsWith('/')) {
          const id = decodeURIComponent(req.url.slice(1)).trim();
          if (!id) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'missing id' }));
            return;
          }
          try {
            ensureDir();
            const files = fs.readdirSync(logDir).filter((f) => f.endsWith('.jsonl'));
            for (const f of files) {
              const fp = path.join(logDir, f);
              const lines = fs.readFileSync(fp, 'utf-8').split(/\r?\n/).filter((l) => l.trim().length > 0);
              const kept = lines.filter((l) => {
                try {
                  return (JSON.parse(l) as { id?: string }).id !== id;
                } catch {
                  return true;
                }
              });
              if (kept.length !== lines.length) {
                fs.writeFileSync(fp, kept.length > 0 ? `${kept.join('\n')}\n` : '', 'utf-8');
              }
            }
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ ok: true }));
          } catch (err) {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: String(err) }));
          }
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), matchLogPlugin()],
  server: {
    port: 5173,
    open: false,
  },
});
