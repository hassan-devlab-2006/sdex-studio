/**
 * Runs inside the disposable preview environment, never in the exported project.
 * The project's own anti-framing headers still protect its exported deployment; this
 * proxy changes only the temporary preview response so the requesting editor may embed it.
 */
import { CLICK_BRIDGE_RUNTIME } from "@/lib/linked/bridgeScript";

export const PROJECT_PREVIEW_PROXY = String.raw`
__SDEX_BRIDGE__

const http = require('node:http');
const net = require('node:net');
const [listenPort, targetPort, editorOrigin, listenHost, bridgeOrigin] = process.argv.slice(1);
const server = http.createServer((req, res) => {
  const upstream = http.request({ hostname: '127.0.0.1', port: Number(targetPort), method: req.method, path: req.url, headers: req.headers }, (response) => {
    const headers = { ...response.headers };
    delete headers['x-frame-options'];
    const csp = headers['content-security-policy'];
    const policies = csp ? (Array.isArray(csp) ? csp : [csp]) : [''];
    headers['content-security-policy'] = policies.map((policy) => {
      const directives = policy.split(';').map((part) => part.trim()).filter((part) => part && !/^frame-ancestors(?:\s|$)/i.test(part));
      directives.push('frame-ancestors ' + editorOrigin);
      return directives.join('; ');
    });
    // A linked project's page gets the click bridge: the only way a click inside another origin can
    // name the element it landed on. Everything else streams through untouched.
    const type = String(headers['content-type'] || '');
    if (bridgeOrigin && type.indexOf('text/html') !== -1 && (response.statusCode || 502) === 200) {
      delete headers['content-length'];
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => {
        const html = Buffer.concat(chunks).toString('utf8');
        const injected = Buffer.from(sdexInjectHtml(html, bridgeOrigin), 'utf8');
        headers['content-length'] = String(injected.length);
        res.writeHead(200, headers);
        res.end(injected);
      });
      response.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end('Preview server unavailable'); });
      return;
    }
    res.writeHead(response.statusCode || 502, headers);
    response.pipe(res);
  });
  upstream.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end('Preview server unavailable'); });
  req.pipe(upstream);
});
server.on('upgrade', (req, socket, head) => {
  const target = net.connect(Number(targetPort), '127.0.0.1', () => {
    const lines = [req.method + ' ' + req.url + ' HTTP/' + req.httpVersion];
    for (let i = 0; i < req.rawHeaders.length; i += 2) lines.push(req.rawHeaders[i] + ': ' + req.rawHeaders[i + 1]);
    target.write(lines.join('\r\n') + '\r\n\r\n');
    if (head.length) target.write(head);
    socket.pipe(target).pipe(socket);
  });
  target.on('error', () => socket.destroy());
  socket.on('error', () => target.destroy());
});
server.listen(Number(listenPort), listenHost);
`.replace("__SDEX_BRIDGE__", () => CLICK_BRIDGE_RUNTIME);
