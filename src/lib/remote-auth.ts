import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

function sha256Buffer(value: string): Buffer {
  return crypto.createHash("sha256").update(value, "utf8").digest();
}

export function verifyRemoteApiSecret(request: NextRequest): NextResponse | null {
  const expectedSecret = process.env.REMOTE_API_SECRET?.trim();
  if (!expectedSecret) {
    return NextResponse.json(
      { ok: false, error: "REMOTE_API_SECRET no configurado en el servidor." },
      { status: 503 }
    );
  }

  const authHeader = request.headers.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const providedToken = match?.[1]?.trim();

  if (!providedToken) {
    return NextResponse.json(
      { ok: false, error: "Token de autorización requerido." },
      { status: 401 }
    );
  }

  const expectedDigest = sha256Buffer(expectedSecret);
  const providedDigest = sha256Buffer(providedToken);

  if (!crypto.timingSafeEqual(expectedDigest, providedDigest)) {
    return NextResponse.json(
      { ok: false, error: "Token de autorización inválido." },
      { status: 401 }
    );
  }

  return null;
}
