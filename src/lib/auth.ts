import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import {
  createSessionToken,
  verifyAdminToken,
  verifySessionToken,
  type SessionPayload,
} from "./crypto";

export function getSessionCookieName(eventId: string): string {
  // Scope cookie per event so testing multiple events in one browser works cleanly
  const safeId = eventId.replace(/[^a-zA-Z0-9_-]/g, "");
  return `santa_session_${safeId}`;
}

export async function getAuthenticatedSession(
  eventId: string
): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(getSessionCookieName(eventId))?.value;
  const payload = verifySessionToken(token);
  if (!payload || payload.eventId !== eventId) return null;
  return payload;
}

export async function setAuthenticatedSession(
  eventId: string,
  memberId: string
): Promise<void> {
  const store = await cookies();
  const token = createSessionToken(eventId, memberId);
  store.set(getSessionCookieName(eventId), token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 60,
  });
}

export async function clearAuthenticatedSession(eventId: string): Promise<void> {
  const store = await cookies();
  store.delete(getSessionCookieName(eventId));
}

export function isAdminRequest(req: NextRequest): boolean {
  const authHeader = req.headers.get("authorization");
  if (authHeader?.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    return verifyAdminToken(token);
  }
  const headerToken = req.headers.get("x-santa-admin-token");
  return verifyAdminToken(headerToken);
}
