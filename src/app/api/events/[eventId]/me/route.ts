import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/auth";
import { toMemberDashboardData } from "@/lib/events";
import { getStorage } from "@/lib/storage";

export async function GET(
  _req: Request,
  context: { params: Promise<{ eventId: string }> }
) {
  const { eventId } = await context.params;
  const session = await getAuthenticatedSession(eventId);
  if (!session) {
    return NextResponse.json(
      { error: "Niet ingelogd. Kies je naam en pincode." },
      { status: 401 }
    );
  }

  const storage = getStorage();
  const event = await storage.getEvent(eventId);
  if (!event) {
    return NextResponse.json(
      { error: "Secret Santa-event niet gevonden." },
      { status: 404 }
    );
  }

  try {
    const dashboard = toMemberDashboardData(event, session.memberId);
    return NextResponse.json(dashboard);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Kon gegevens niet laden." },
      { status: 404 }
    );
  }
}
