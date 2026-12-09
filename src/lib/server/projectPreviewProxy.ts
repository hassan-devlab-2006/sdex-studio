/**
 * Runs inside the disposable preview environment, never in the exported project.
 * The project's own anti-framing headers still protect its exported deployment; this
 * proxy changes only the temporary preview response so the requesting editor may embed it.
 */
export const PROJECT_PREVIEW_PROXY = String.raw`
const http = require('node:http');
const net = require('node:net');
const [listenPort, targetPort, editorOrigin, listenHost] = process.argv.slice(1);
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
`;
