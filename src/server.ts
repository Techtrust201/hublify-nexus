import { consumeLastCapturedError } from "./lib/error-capture";
import { poserCacheVitrine } from "./lib/cache-vitrine";
import { poserEntetesSecurite } from "./lib/entetes-securite";
import { reponseRedirectionHttps } from "./lib/https-redirect";
import { captureException, wrapFetchWithSentry } from "@sentry/tanstackstart-react";

import { initSentryServer } from "./instrument.server";
import { renderErrorPage } from "./lib/error-page";

initSentryServer();

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

function reportServerError(error: unknown) {
  captureException(error);
  console.error(error);
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  reportServerError(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

const serverEntry = wrapFetchWithSentry({
  async fetch(request: Request, env?: unknown, ctx?: unknown) {
    try {
      const redirection = reponseRedirectionHttps(request);
      if (redirection) return poserEntetesSecurite(redirection, true);
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return poserEntetesSecurite(
        poserCacheVitrine(request, await normalizeCatastrophicSsrResponse(response)),
        process.env["NODE_ENV"] === "production",
      );
    } catch (error) {
      reportServerError(error);
      return poserEntetesSecurite(
        new Response(renderErrorPage(), {
          status: 500,
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
        process.env["NODE_ENV"] === "production",
      );
    }
  },
});

export default serverEntry;
