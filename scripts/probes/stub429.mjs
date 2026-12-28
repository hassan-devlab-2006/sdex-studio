import http from "node:http";
let n = 0;
http.createServer((req, res) => {
  n++;
  console.log("stub hit", n, req.url);
  if (n < 2) {
    res.writeHead(429, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: { message: "stub rate limit", code: "429" } }));
    return;
  }
  res.writeHead(200, { "content-type": "text/event-stream" });
  res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: "Retried and answered." } }] })}\n\n`);
  res.write("data: [DONE]\n\n");
  res.end();
}).listen(4100, () => console.log("stub on 4100"));
