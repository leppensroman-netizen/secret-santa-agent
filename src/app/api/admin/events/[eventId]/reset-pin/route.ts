import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAdminRequest } from "@/lib/auth";
import { updateEvent } from "@/lib/storage";

const ResetPinSchema = z.object({
  memberName: z.string().min(1).max(60),
});

/**
 * POST /api/admin/events/[eventId]/reset-pin
 * Blindly resets a participant's 4-digit PIN if they forgot it.
 * Never reveals or modifies their Secret Santa assignment.
 */
export async function POST(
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
  const body = await req.json().catch(() => null);
  const parsed = ResetPinSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Geef de naam van het familielid op (memberName)." },
      { status: 400 }
    );
  }

  const targetName = parsed.data.memberName.trim().toLowerCase();
  let matchedName: string | null = null;

  const updated = await updateEvent(eventId, (event) => {
    const member = event.members.find(
      (m) => m.name.trim().toLowerCase() === targetName
    );
    if (!member) return event;
    matchedName = member.name;
    member.pinHash = undefined;
    member.pinAttempts = 0;
    member.pinLockedUntil = undefined;
    return event;
  });

  if (!updated) {
    return NextResponse.json(
      { error: "Secret Santa-event niet gevonden." },
      { status: 404 }
    );
  }

  if (!matchedName) {
    return NextResponse.json(
      { error: `Geen deelnemer gevonden met de naam "${parsed.data.memberName}".` },
      { status: 404 }
    );
  }

  return NextResponse.json({
    ok: true,
    message: `De pincode van ${matchedName} is blind gereset. ${matchedName} kan via de familielink een nieuwe 4-cijferige pincode kiezen (het getrokken lootje blijft ongewijzigd en geheim).`,
  });
}
