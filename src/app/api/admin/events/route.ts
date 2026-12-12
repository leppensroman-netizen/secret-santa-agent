import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAdminRequest } from "@/lib/auth";
import { createBlindEvent, toBlindEventStatus } from "@/lib/events";
import { getStorage } from "@/lib/storage";

const CreateEventSchema = z.object({
  title: z.string().min(1).max(100).default("Familie Secret Santa"),
  participants: z.array(z.string().min(1).max(60)).min(3).max(50),
  budgetEur: z.number().min(1).max(10000).optional().default(50),
  eventDate: z.string().max(80).optional(),
  location: z.string().max(120).optional(),
  organizerNote: z.string().max(400).optional(),
});

/**
 * GET /api/admin/events — Strictly BLIND list of all Secret Santa events.
 * Never returns any encrypted or decrypted assignments.
 */
export async function GET(req: NextRequest) {
  if (!isAdminRequest(req)) {
    return NextResponse.json(
      { error: "Ongeldig of ontbrekend admin-token." },
      { status: 401 }
    );
  }

  const storage = getStorage();
  const ids = await storage.listEventIds();
  const statuses = [];
  for (const id of ids) {
    const ev = await storage.getEvent(id);
    if (ev) {
      statuses.push(toBlindEventStatus(ev));
    }
  }
  statuses.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return NextResponse.json({
    storageMode: storage.mode,
    events: statuses,
  });
}

/**
 * POST /api/admin/events — Creates a new event and runs a cryptographically blind draw.
 * Returns ONLY the blind status + shareable family link.
 */
export async function POST(req: NextRequest) {
  if (!isAdminRequest(req)) {
    return NextResponse.json(
      { error: "Ongeldig of ontbrekend admin-token." },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const parsed = CreateEventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Ongeldige invoer. Geef minstens 3 unieke namen op.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const blindStatus = await createBlindEvent(parsed.data);
    const origin =
      process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, "") ||
      req.nextUrl.origin;

    return NextResponse.json(
      {
        event: blindStatus,
        shareUrl: `${origin}${blindStatus.sharePath}`,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Kon event niet aanmaken." },
      { status: 400 }
    );
  }
}
