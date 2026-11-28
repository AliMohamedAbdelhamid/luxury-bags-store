import { toNextJsHandler } from "better-auth/next-js";
import { getServerAuth } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

async function handleAuthRequest(request: Request): Promise<Response> {
  const auth = await getServerAuth();
  const handlers = toNextJsHandler(auth);

  if (request.method === "GET") {
    return handlers.GET(request);
  }
  if (request.method === "POST") {
    return handlers.POST(request);
  }

  return new Response("Method Not Allowed", { status: 405 });
}

export async function GET(request: Request): Promise<Response> {
  return handleAuthRequest(request);
}

export async function POST(request: Request): Promise<Response> {
  return handleAuthRequest(request);
}
