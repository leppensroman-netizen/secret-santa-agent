import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedSession } from "@/lib/auth";
import { decryptAssignment, generateId } from "@/lib/crypto";
import { updateEvent } from "@/lib/storage";
import type { AnonymousQuestion } from "@/lib/types";

const AskSchema = z.object({
  question: z
    .string()
    .trim()
    .min(3, "Typ een korte vraag (min. 3 tekens).")
    .max(280, "Maximaal 280 tekens."),
});

const AnswerSchema = z.object({
  questionId: z.string().min(1),
  answer: z
    .string()
    .trim()
    .min(1, "Typ een kort antwoord.")
    .max(350, "Maximaal 350 tekens."),
});

/**
 * POST /api/events/[eventId]/questions
 * Sends an anonymous question via the Kerst-elf to the authenticated buyer's
 * drawn target. Stored ONLY under questionsByRecipient[targetId] — zero asker ID stored!
 */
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
  const parsed = AskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Ongeldige vraag." },
      { status: 400 }
    );
  }

  let questionsForTarget: AnonymousQuestion[] = [];
  const updated = await updateEvent(eventId, (event) => {
    const me = event.members.find((m) => m.id === session.memberId);
    if (!me) return event;
    const targetId = decryptAssignment(event.id, me.id, me.encryptedReceiverId);
    const list = event.questionsByRecipient[targetId] ?? [];
    if (list.length >= 20) {
      throw new Error("Je hebt het maximum aantal vragen (20) bereikt.");
    }
    list.unshift({
      id: generateId("q", 6),
      question: parsed.data.question,
      askedAt: new Date().toISOString(),
    });
    event.questionsByRecipient[targetId] = list;
    questionsForTarget = list;
    return event;
  });

  if (!updated) {
    return NextResponse.json({ error: "Event niet gevonden." }, { status: 404 });
  }

  return NextResponse.json({ questionsAsked: questionsForTarget }, { status: 201 });
}

/**
 * PATCH /api/events/[eventId]/questions
 * Answers an incoming anonymous Kerst-elf question on the authenticated member's inbox.
 */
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
  const parsed = AnswerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Ongeldig antwoord." },
      { status: 400 }
    );
  }

  let incomingQuestions: AnonymousQuestion[] = [];
  let found = false;

  const updated = await updateEvent(eventId, (event) => {
    const list = event.questionsByRecipient[session.memberId] ?? [];
    const q = list.find((item) => item.id === parsed.data.questionId);
    if (q) {
      found = true;
      q.answer = parsed.data.answer;
      q.answeredAt = new Date().toISOString();
    }
    incomingQuestions = list;
    return event;
  });

  if (!updated || !found) {
    return NextResponse.json({ error: "Vraag niet gevonden." }, { status: 404 });
  }

  return NextResponse.json({ incomingQuestions });
}
