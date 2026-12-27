import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../..");
const distDir = path.join(root, "dist");
const publicDir = path.join(root, "public");
// index.html and sw.js exactly as they were last deployed with the
// hand-written service worker. The bundle that index.html points at is
// deliberately absent: that is the state a real install ends up in once a
// newer deploy has replaced it.
const legacyDir = path.join(root, "tests/fixtures/legacy");

const BASE = "/fastrack/";

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

/**
 * What the server is currently "deployed" with.
 * - legacy: the old hand-written service worker
 * - current: the build in dist/
 * - next: the same build made to look like a newer deploy
 * - offline: every connection is dropped
 */
export type Deploy = "legacy" | "current" | "next" | "offline";

export interface DeployServer {
  url: string;
  deploy: Deploy;
  close: () => Promise<void>;
}

function readWithin(dir: string, relativePath: string): Buffer | null {
  const file = path.resolve(dir, relativePath);
  if (!file.startsWith(dir + path.sep)) return null;
  try {
    return fs.readFileSync(file);
  } catch {
    return null;
  }
}

function asNextDeploy(relativePath: string, body: Buffer): Buffer {
  if (relativePath === "index.html") {
    return Buffer.from(
      body.toString().replace("<head>", '<head><meta name="deploy" content="next" />'),
    );
  }
  if (relativePath === "sw.js") {
    const before = body.toString();
    const after = before.replace(
      /\{url:"index\.html",revision:"[^"]+"\}/,
      '{url:"index.html",revision:"next"}',
    );
    if (after === before) {
      throw new Error("sw.js no longer lists index.html the way this test expects");
    }
    return Buffer.from(after);
  }
  return body;
}

function resolve(deploy: Deploy, relativePath: string): Buffer | null {
  if (deploy === "legacy") {
    return (
      readWithin(legacyDir, relativePath) ?? readWithin(publicDir, relativePath)
    );
  }
  const body = readWithin(distDir, relativePath);
  if (body && deploy === "next") return asNextDeploy(relativePath, body);
  return body;
}

export async function startDeployServer(): Promise<DeployServer> {
  if (!fs.existsSync(path.join(distDir, "index.html"))) {
    throw new Error("dist/ is missing: run `bun run build` first");
  }

  const state = { deploy: "current" as Deploy };

  const server = http.createServer((request, response) => {
    if (state.deploy === "offline") {
      request.socket.destroy();
      return;
    }
    const { pathname } = new URL(request.url ?? "/", "http://localhost");
    const relativePath = pathname.startsWith(BASE)
      ? decodeURIComponent(pathname.slice(BASE.length)) || "index.html"
      : null;
    const body = relativePath ? resolve(state.deploy, relativePath) : null;
    // no-store keeps the browser's HTTP cache out of the picture, so a test
    // only passes if the service worker itself does the right thing.
    if (!body || !relativePath) {
      response.writeHead(404, {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
      });
      response.end("<h1>404</h1>");
      return;
    }
    response.writeHead(200, {
      "content-type":
        CONTENT_TYPES[path.extname(relativePath)] ?? "application/octet-stream",
      "cache-control": "no-store",
    });
    response.end(body);
  });

  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const { port } = server.address() as AddressInfo;

  return {
    url: `http://127.0.0.1:${port}${BASE}`,
    get deploy() {
      return state.deploy;
    },
    set deploy(value: Deploy) {
      state.deploy = value;
    },
    close: () =>
      new Promise<void>((done) => {
        server.closeAllConnections();
        server.close(() => done());
      }),
  };
}
