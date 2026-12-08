import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png" };
const port = Number(process.argv[2] ?? 4173);
const mount = process.argv[3] ?? "/";
if (!/^\/(?:[a-zA-Z0-9][a-zA-Z0-9_.-]*\/)*$/.test(mount)) {
  throw new Error("Use a mount path with a trailing slash, such as /mindstory/.");
}
const server = createServer(async (request, response) => {
  response.setHeader("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405).end();
    return;
  }
  try {
    const url = new URL(request.url, "http://127.0.0.1");
    const pathname = decodeURIComponent(url.pathname);
    if (mount !== "/" && pathname === mount.slice(0, -1)) {
      response.writeHead(308, { Location: mount + url.search }).end();
      return;
    }
    if (!pathname.startsWith(mount)) {
      response.writeHead(404).end();
      return;
    }
    const path = "/" + pathname.slice(mount.length);
    const file = resolve(root, path === "/" ? "index.html" : "." + path);
    const type = types[extname(file)];
    if (!file.startsWith(root + sep) || !type || !/^\/(?:index\.html$|styles\.css$|src\/|assets\/)/.test(path) && path !== "/") {
      response.writeHead(404).end();
      return;
    }
    const data = await readFile(file);
    response.writeHead(200, { "Content-Type": type });
    response.end(request.method === "HEAD" ? undefined : data);
  } catch {
    response.writeHead(404).end();
  }
});
server.listen(port, "127.0.0.1", () => console.log(`MindStory: http://127.0.0.1:${server.address().port}${mount}`));
