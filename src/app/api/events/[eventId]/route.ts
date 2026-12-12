import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/auth";
import { toPublicEventInfo } from "@/lib/events";
import { getStorage } from "@/lib/storage";

/**
 * GET /api/events/[eventId]
 * Returns public event details (names, budget, date) + whether the caller
 * already has a valid signed session cookie for one of the members.
 */
export async function GET(
  _req: Request,
  context: { params: Promise<{ eventId: string }> }
) {
  const { eventId } = await context.params;
  const storage = getStorage();
  const event = await storage.getEvent(eventId);

  if (!event) {
    return NextResponse.json(
      { error: "Dit Secret Santa-feestje bestaat niet (of de link is onvolledig)." },
      { status: 404 }
    );
  }

  const session = await getAuthenticatedSession(eventId);
  const currentMember = session
    ? event.members.find((m) => m.id === session.memberId)
    : undefined;

  return NextResponse.json({
    event: toPublicEventInfo(event),
    session: currentMember
      ? { memberId: currentMember.id, memberName: currentMember.name }
      : null,
  });
}
