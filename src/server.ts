import { createServer as createHttpServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRouter, type Router } from "./api/router.js";
import { createSeededStore } from "./api/seed.js";

const MAX_BODY_BYTES = 64 * 1024;

class PayloadTooLargeError extends Error {}

async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.from(chunk as Uint8Array);
    size += buffer.length;
    if (size > MAX_BODY_BYTES) {
      throw new PayloadTooLargeError("Request body exceeds 64 KB");
    }
    chunks.push(buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function send(response: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(payload),
  });
  response.end(payload);
}

async function handle(router: Router, request: IncomingMessage, response: ServerResponse): Promise<void> {
  let body: unknown;
  try {
    const raw = await readBody(request);
    body = raw.length > 0 ? JSON.parse(raw) : undefined;
  } catch (error) {
    if (error instanceof PayloadTooLargeError) {
      send(response, 413, { error: "payload_too_large", message: error.message });
    } else {
      send(response, 400, { error: "invalid_json", message: "Request body is not valid JSON" });
    }
    return;
  }
  const result = router({ method: request.method ?? "GET", path: request.url ?? "/", body });
  send(response, result.status, result.body);
}

/** Wraps a router in a node:http server; the caller decides when and where to listen. */
export function createServer(router: Router): Server {
  return createHttpServer((request, response) => {
    handle(router, request, response).catch(() => {
      send(response, 500, { error: "internal_error", message: "Unexpected server error" });
    });
  });
}

const isMain = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const port = Number(process.env.PORT ?? 3000);
  const host = process.env.HOST ?? "127.0.0.1";
  const server = createServer(createRouter(createSeededStore()));
  server.listen(port, host, () => {
    console.log(`Dispatch listening on http://${host}:${port}`);
  });
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.on(signal, () => server.close(() => process.exit(0)));
  }
}
