import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/auth";
import { updateEvent } from "@/lib/storage";

export async function POST(
  _req: Request,
  context: { params: Promise<{ eventId: string }> }
) {
  const { eventId } = await context.params;
  const session = await getAuthenticatedSession(eventId);
  if (!session) {
    return NextResponse.json({ error: "Niet ingelogd." }, { status: 401 });
  }

  const updated = await updateEvent(eventId, (event) => {
    const me = event.members.find((m) => m.id === session.memberId);
    if (me && !me.hasRevealed) {
      me.hasRevealed = true;
      me.revealedAt = new Date().toISOString();
    }
    return event;
  });

  if (!updated) {
    return NextResponse.json({ error: "Event niet gevonden." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
