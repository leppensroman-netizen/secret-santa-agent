import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/auth";
import { toBlindEventStatus } from "@/lib/events";
import { getStorage } from "@/lib/storage";

/**
 * GET /api/admin/events/[eventId]/status — Strictly BLIND status report.
 * Shows who opened their gift and how many wishlist items they added, NEVER who drew whom.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ eventId: string }> }
) {
  if (!isAdminRequest(req)) {
    return NextResponse.json(
      { error: "Ongeldig of ontbrekend admin-token." },
      { status: 401 }
    );
  }

  const { eventId } = await context.params;
  const storage = getStorage();
  const event = await storage.getEvent(eventId);
  if (!event) {
    return NextResponse.json(
      { error: "Secret Santa-event niet gevonden." },
      { status: 404 }
    );
  }

  const origin =
    process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, "") || req.nextUrl.origin;
  const status = toBlindEventStatus(event);

  return NextResponse.json({
    event: status,
    shareUrl: `${origin}${status.sharePath}`,
  });
}
