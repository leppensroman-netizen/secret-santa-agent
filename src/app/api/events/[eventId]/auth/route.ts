import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { clearAuthenticatedSession, setAuthenticatedSession } from "@/lib/auth";
import { hashPin, isValidPinFormat, verifyPin } from "@/lib/crypto";
import { getStorage, updateEvent } from "@/lib/storage";

const AuthSchema = z.object({
  memberId: z.string().min(1),
  pin: z.string().regex(/^\d{4}$/, "Pincode moet exact 4 cijfers zijn."),
  mode: z.enum(["claim", "login"]),
});

const MAX_PIN_ATTEMPTS = 5;
const LOCKOUT_MS = 5 * 60 * 1000; // 5 minutes

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ eventId: string }> }
) {
  const { eventId } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = AuthSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Vul een geldige pincode van exact 4 cijfers in." },
      { status: 400 }
    );
  }

  const { memberId, pin, mode } = parsed.data;
  if (!isValidPinFormat(pin)) {
    return NextResponse.json(
      { error: "Pincode moet exact 4 cijfers zijn." },
      { status: 400 }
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

  const member = event.members.find((m) => m.id === memberId);
  if (!member) {
    return NextResponse.json(
      { error: "Naam niet gevonden in dit feestje." },
      { status: 404 }
    );
  }

  if (mode === "claim") {
    if (member.pinHash) {
      return NextResponse.json(
        {
          error:
            "Deze naam heeft al een pincode. Log in met je eigen 4-cijferige pincode.",
          alreadyClaimed: true,
        },
        { status: 409 }
      );
    }

    const pinHash = hashPin(pin);
    await updateEvent(eventId, (ev) => {
      const m = ev.members.find((x) => x.id === memberId);
      if (m && !m.pinHash) {
        m.pinHash = pinHash;
        m.pinAttempts = 0;
        m.pinLockedUntil = undefined;
        m.claimedAt = new Date().toISOString();
      }
      return ev;
    });

    await setAuthenticatedSession(eventId, memberId);
    return NextResponse.json({
      ok: true,
      memberId: member.id,
      memberName: member.name,
      isFirstClaim: true,
    });
  }

  // Login mode
  if (!member.pinHash) {
    return NextResponse.json(
      {
        error: "Je hebt nog geen pincode gekozen. Kies eerst een eigen 4-cijferige pincode.",
        needsClaim: true,
      },
      { status: 400 }
    );
  }

  const now = Date.now();
  if (member.pinLockedUntil && member.pinLockedUntil > now) {
    const minutesLeft = Math.ceil((member.pinLockedUntil - now) / 60000);
    return NextResponse.json(
      {
        error: `Te veel foute pogingen. Wacht even (${minutesLeft} min.) of vraag de organisator om een blinde pincode-reset.`,
      },
      { status: 429 }
    );
  }

  const valid = verifyPin(pin, member.pinHash);
  if (!valid) {
    let remaining = 0;
    await updateEvent(eventId, (ev) => {
      const m = ev.members.find((x) => x.id === memberId);
      if (!m) return ev;
      m.pinAttempts = (m.pinAttempts ?? 0) + 1;
      if (m.pinAttempts >= MAX_PIN_ATTEMPTS) {
        m.pinLockedUntil = now + LOCKOUT_MS;
        m.pinAttempts = 0;
        remaining = 0;
      } else {
        remaining = MAX_PIN_ATTEMPTS - m.pinAttempts;
      }
      return ev;
    });

    return NextResponse.json(
      {
        error:
          remaining > 0
            ? `Onjuiste pincode. Nog ${remaining} ${remaining === 1 ? "poging" : "pogingen"} over.`
            : "Te veel foute pogingen. Probeer over 5 minuten opnieuw of vraag de organisator om een blinde reset.",
      },
      { status: 401 }
    );
  }

  // Successful login — reset failed attempts
  if (member.pinAttempts > 0 || member.pinLockedUntil) {
    await updateEvent(eventId, (ev) => {
      const m = ev.members.find((x) => x.id === memberId);
      if (m) {
        m.pinAttempts = 0;
        m.pinLockedUntil = undefined;
      }
      return ev;
    });
  }

  await setAuthenticatedSession(eventId, memberId);
  return NextResponse.json({
    ok: true,
    memberId: member.id,
    memberName: member.name,
    isFirstClaim: false,
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ eventId: string }> }
) {
  const { eventId } = await context.params;
  await clearAuthenticatedSession(eventId);
  return NextResponse.json({ ok: true });
}
