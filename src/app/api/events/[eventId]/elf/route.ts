import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedSession } from "@/lib/auth";
import { generateGiftIdeas, generateWishlistHelp } from "@/lib/elf";
import { toMemberDashboardData } from "@/lib/events";
import { getStorage } from "@/lib/storage";

const ElfRequestSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("gift_ideas"),
    hint: z.string().trim().max(250).optional(),
  }),
  z.object({
    mode: z.literal("wishlist_help"),
    interests: z.string().trim().max(250).optional(),
  }),
]);

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ eventId: string }> }
) {
  const { eventId } = await context.params;
  const session = await getAuthenticatedSession(eventId);
  if (!session) {
    return NextResponse.json({ error: "Niet ingelogd." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = ElfRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Ongeldig verzoek aan de Kerst-elf." },
      { status: 400 }
    );
  }

  const storage = getStorage();
  const event = await storage.getEvent(eventId);
  if (!event) {
    return NextResponse.json({ error: "Event niet gevonden." }, { status: 404 });
  }

  const dashboard = toMemberDashboardData(event, session.memberId);

  if (parsed.data.mode === "gift_ideas") {
    const result = await generateGiftIdeas({
      targetName: dashboard.target.name,
      budgetEur: dashboard.event.budgetEur,
      targetWishlist: dashboard.target.wishlist,
      buyerHint: parsed.data.hint,
    });
    return NextResponse.json(result);
  }

  const result = await generateWishlistHelp({
    memberName: dashboard.me.name,
    budgetEur: dashboard.event.budgetEur,
    interests: parsed.data.interests,
  });
  return NextResponse.json(result);
}
