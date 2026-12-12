import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedSession } from "@/lib/auth";
import { generateId, sanitizeWishlistUrl } from "@/lib/crypto";
import { updateEvent } from "@/lib/storage";
import type { WishlistItem } from "@/lib/types";

const AddWishlistSchema = z.object({
  title: z.string().trim().min(1, "Geef een titel voor je wens op.").max(120),
  url: z.string().trim().max(500).optional(),
  priceEur: z.number().min(0).max(10000).optional(),
  note: z.string().trim().max(300).optional(),
});

const UpdateWishlistSchema = z.object({
  itemId: z.string().min(1),
  title: z.string().trim().min(1).max(120),
  url: z.string().trim().max(500).optional(),
  priceEur: z.number().min(0).max(10000).optional(),
  note: z.string().trim().max(300).optional(),
});

const DeleteWishlistSchema = z.object({
  itemId: z.string().min(1),
});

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
  const parsed = AddWishlistSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Vul minstens een cadeautitel in (max. 120 tekens)." },
      { status: 400 }
    );
  }

  const sanitizedUrl = sanitizeWishlistUrl(parsed.data.url);
  if (parsed.data.url && parsed.data.url.trim() && !sanitizedUrl) {
    return NextResponse.json(
      { error: "Die webshoplink lijkt geen geldige URL (gebruik bv. https://...)." },
      { status: 400 }
    );
  }

  const newItem: WishlistItem = {
    id: generateId("w", 6),
    title: parsed.data.title,
    url: sanitizedUrl,
    priceEur:
      typeof parsed.data.priceEur === "number" && !Number.isNaN(parsed.data.priceEur)
        ? Math.round(parsed.data.priceEur * 100) / 100
        : undefined,
    note: parsed.data.note || undefined,
    createdAt: new Date().toISOString(),
  };

  let wishlist: WishlistItem[] = [];
  const updated = await updateEvent(eventId, (event) => {
    const me = event.members.find((m) => m.id === session.memberId);
    if (!me) return event;
    if (me.wishlist.length >= 25) {
      throw new Error("Je kunt maximaal 25 wensen op je verlanglijstje zetten.");
    }
    me.wishlist.unshift(newItem);
    wishlist = me.wishlist;
    return event;
  });

  if (!updated) {
    return NextResponse.json({ error: "Event niet gevonden." }, { status: 404 });
  }

  return NextResponse.json({ item: newItem, wishlist }, { status: 201 });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ eventId: string }> }
) {
  const { eventId } = await context.params;
  const session = await getAuthenticatedSession(eventId);
  if (!session) {
    return NextResponse.json({ error: "Niet ingelogd." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = UpdateWishlistSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Ongeldige wijziging." }, { status: 400 });
  }

  const sanitizedUrl = sanitizeWishlistUrl(parsed.data.url);
  if (parsed.data.url && parsed.data.url.trim() && !sanitizedUrl) {
    return NextResponse.json(
      { error: "Die webshoplink lijkt geen geldige URL." },
      { status: 400 }
    );
  }

  let wishlist: WishlistItem[] = [];
  let found = false;

  const updated = await updateEvent(eventId, (event) => {
    const me = event.members.find((m) => m.id === session.memberId);
    if (!me) return event;
    const item = me.wishlist.find((w) => w.id === parsed.data.itemId);
    if (item) {
      found = true;
      item.title = parsed.data.title;
      item.url = sanitizedUrl;
      item.priceEur =
        typeof parsed.data.priceEur === "number" && !Number.isNaN(parsed.data.priceEur)
          ? Math.round(parsed.data.priceEur * 100) / 100
          : undefined;
      item.note = parsed.data.note || undefined;
    }
    wishlist = me.wishlist;
    return event;
  });

  if (!updated || !found) {
    return NextResponse.json({ error: "Item niet gevonden." }, { status: 404 });
  }

  return NextResponse.json({ wishlist });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ eventId: string }> }
) {
  const { eventId } = await context.params;
  const session = await getAuthenticatedSession(eventId);
  if (!session) {
    return NextResponse.json({ error: "Niet ingelogd." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = DeleteWishlistSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Ongeldig item-ID." }, { status: 400 });
  }

  let wishlist: WishlistItem[] = [];
  const updated = await updateEvent(eventId, (event) => {
    const me = event.members.find((m) => m.id === session.memberId);
    if (!me) return event;
    me.wishlist = me.wishlist.filter((w) => w.id !== parsed.data.itemId);
    wishlist = me.wishlist;
    return event;
  });

  if (!updated) {
    return NextResponse.json({ error: "Event niet gevonden." }, { status: 404 });
  }

  return NextResponse.json({ wishlist });
}
