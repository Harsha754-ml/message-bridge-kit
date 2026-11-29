// Static website + own backend proxy pattern:
// Your static HTML/JS frontend calls /proxy/messages on your own backend;
// your backend attaches the secret API key and forwards to MessageBridge Gateway.
import http from 'node:http';

const GATEWAY_URL = process.env.MBK_GATEWAY_URL || 'http://127.0.0.1:4000';
const API_KEY = process.env.MBK_API_KEY || '';

http
  .createServer(async (req, res) => {
    if (req.url === '/proxy/conversations' && req.method === 'GET') {
      const upstream = await fetch(`${GATEWAY_URL}/v1/conversations`, {
        headers: { Authorization: `Bearer ${API_KEY}` },
      });
      const body = await upstream.text();
      res.writeHead(upstream.status, { 'Content-Type': 'application/json' });
      res.end(body);
      return;
    }
    res.writeHead(404);
    res.end('Not found');
  })
  .listen(5002, () => console.log('Static proxy example on http://127.0.0.1:5002'));
