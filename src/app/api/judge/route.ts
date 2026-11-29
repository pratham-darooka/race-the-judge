import { choice, noul, TypeSafeClient } from "@typesafe-ai/sdk";
import type { NextRequest } from "next/server";

export const maxDuration = 10;

const NOUL_INSTRUCTIONS =
  "Within 3 seconds, do any two of the balls touch each other?";
const CHOICE_INSTRUCTIONS =
  "Within 3 seconds, which of these ball pairs touches first?";

const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 120;

const buckets = new Map<string, { count: number; resetAt: number }>();

function limited(ip: string): boolean {
  const now = Date.now();
  const bucket = buckets.get(ip);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  bucket.count += 1;
  if (bucket.count > MAX_PER_WINDOW) return true;
  if (buckets.size > 10_000) buckets.clear();
  return false;
}

let client: TypeSafeClient | null = null;
function getClient(): TypeSafeClient | null {
  if (!process.env.TYPESAFE_API_KEY) return null;
  if (!client) {
    client = new TypeSafeClient({ retry: { maxRetries: 0 }, timeout: 4000 });
  }
  return client;
}

export async function GET() {
  return Response.json({
    ok: true,
    keyConfigured: Boolean(process.env.TYPESAFE_API_KEY),
  });
}

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (limited(ip)) {
    return Response.json(
      { ok: false, code: "RATE_LIMITED", error: "Slow down." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json(
      { ok: false, code: "BAD_REQUEST", error: "Body is not JSON." },
      { status: 400 }
    );
  }

  const b = body as {
    stateText?: unknown;
    kind?: unknown;
    options?: unknown;
  };
  if (
    typeof b.stateText !== "string" ||
    b.stateText.length < 10 ||
    b.stateText.length > 6000
  ) {
    return Response.json(
      { ok: false, code: "BAD_REQUEST", error: "Invalid stateText." },
      { status: 400 }
    );
  }
  const kind = b.kind;
  if (kind !== "noul" && kind !== "choice") {
    return Response.json(
      { ok: false, code: "BAD_REQUEST", error: "Invalid kind." },
      { status: 400 }
    );
  }

  let options: { id: string; description: string }[] = [];
  if (kind === "choice") {
    if (
      !Array.isArray(b.options) ||
      b.options.length < 2 ||
      b.options.length > 8
    ) {
      return Response.json(
        { ok: false, code: "BAD_REQUEST", error: "Invalid options." },
        { status: 400 }
      );
    }
    options = b.options.map((o) => {
      const item = o as { id?: unknown; description?: unknown };
      return {
        id: String(item.id ?? "").slice(0, 20),
        description: String(item.description ?? "").slice(0, 300),
      };
    });
    if (options.some((o) => !o.id || !o.description)) {
      return Response.json(
        { ok: false, code: "BAD_REQUEST", error: "Invalid option entry." },
        { status: 400 }
      );
    }
  }

  const c = getClient();
  if (!c) {
    return Response.json(
      { ok: false, code: "NO_KEY", error: "TYPESAFE_API_KEY is not set." },
      { status: 503 }
    );
  }

  const started = Date.now();
  try {
    if (kind === "choice") {
      const criteria: Record<string, string> = {};
      for (const o of options) criteria[o.id] = o.description;
      const result = await c.systemOne(
        {
          state: b.stateText,
          questions: { pick: choice(CHOICE_INSTRUCTIONS, criteria) },
        },
        { timeout: 4000, retry: { maxRetries: 0 } }
      );
      const a = result.answers.pick;
      return Response.json({
        ok: true,
        jevMs: Date.now() - started,
        choice: a.choice,
        confidence: a.confidence,
        probabilities: a.probabilities,
      });
    }
    const result = await c.systemOne(
      {
        state: b.stateText,
        questions: {
          hit: noul(NOUL_INSTRUCTIONS, {
            true: "at least two balls touch",
            false: "no two balls touch",
          }),
        },
      },
      { timeout: 4000, retry: { maxRetries: 0 } }
    );
    const a = result.answers.hit;
    return Response.json({
      ok: true,
      jevMs: Date.now() - started,
      noul: a.noul,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message.slice(0, 200) : "Unknown upstream error";
    return Response.json(
      { ok: false, code: "UPSTREAM_ERROR", error: message },
      { status: 502 }
    );
  }
}
