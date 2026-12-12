import {
  decryptAssignment,
  encryptAssignment,
  generateDerangement,
  generateEventSlug,
  generateId,
} from "./crypto";
import { getStorage } from "./storage";
import type {
  BlindEventStatus,
  MemberDashboardData,
  PublicEventInfo,
  StoredEvent,
  StoredMember,
} from "./types";

export interface CreateBlindEventInput {
  title: string;
  participants: string[];
  budgetEur?: number;
  eventDate?: string;
  location?: string;
  organizerNote?: string;
}

/**
 * Creates a Secret Santa event and performs a strictly blind 1-to-1 derangement draw.
 * Returns ONLY the blind status summary — never any assignment pairing!
 */
export async function createBlindEvent(
  input: CreateBlindEventInput
): Promise<BlindEventStatus> {
  const cleanedNames = input.participants
    .map((n) => n.trim())
    .filter((n) => n.length > 0);

  if (cleanedNames.length < 3) {
    throw new Error("Geef minstens 3 deelnemers op voor Secret Santa.");
  }

  // Case-insensitive duplicate check
  const seen = new Set<string>();
  for (const name of cleanedNames) {
    const lower = name.toLowerCase();
    if (seen.has(lower)) {
      throw new Error(`De naam "${name}" komt dubbel voor. Geef iedereen een unieke naam.`);
    }
    seen.add(lower);
  }

  const eventId = generateEventSlug();
  const memberShells = cleanedNames.map((name) => ({
    id: generateId("m", 6),
    name,
  }));

  // Cryptographically uniform derangement — nobody draws themselves, 1-to-1 bijection
  const assignmentMap = generateDerangement(memberShells.map((m) => m.id));

  const members: StoredMember[] = memberShells.map((m) => {
    const receiverId = assignmentMap.get(m.id);
    if (!receiverId || receiverId === m.id) {
      throw new Error("Interne fout bij loting.");
    }
    return {
      id: m.id,
      name: m.name,
      pinAttempts: 0,
      hasRevealed: false,
      encryptedReceiverId: encryptAssignment(eventId, m.id, receiverId),
      wishlist: [],
    };
  });

  const event: StoredEvent = {
    id: eventId,
    title: input.title.trim() || "Familie Secret Santa",
    budgetEur:
      typeof input.budgetEur === "number" && input.budgetEur > 0
        ? Math.round(input.budgetEur)
        : 50,
    eventDate: input.eventDate?.trim() || undefined,
    location: input.location?.trim() || undefined,
    organizerNote: input.organizerNote?.trim() || undefined,
    createdAt: new Date().toISOString(),
    members,
    questionsByRecipient: {},
  };

  const storage = getStorage();
  await storage.saveEvent(event);

  return toBlindEventStatus(event);
}

/**
 * Strictly blind status view — mathematically impossible to infer pairings,
 * including preventing timing side-channels on anonymous Elf questions.
 */
export function toBlindEventStatus(event: StoredEvent): BlindEventStatus {
  let totalUnansweredElfQuestions = 0;
  const members = event.members.map((m) => {
    const questions = event.questionsByRecipient[m.id] ?? [];
    totalUnansweredElfQuestions += questions.filter((q) => !q.answer).length;
    return {
      id: m.id,
      name: m.name,
      isClaimed: Boolean(m.pinHash),
      hasRevealed: m.hasRevealed,
      wishlistCount: m.wishlist.length,
    };
  });

  return {
    id: event.id,
    title: event.title,
    budgetEur: event.budgetEur,
    eventDate: event.eventDate,
    location: event.location,
    createdAt: event.createdAt,
    sharePath: `/e/${event.id}`,
    totalMembers: members.length,
    claimedCount: members.filter((m) => m.isClaimed).length,
    revealedCount: members.filter((m) => m.hasRevealed).length,
    withWishlistCount: members.filter((m) => m.wishlistCount > 0).length,
    totalUnansweredElfQuestions,
    members,
  };
}

/**
 * Public view for anyone who opens the shared family link before logging in.
 */
export function toPublicEventInfo(event: StoredEvent): PublicEventInfo {
  return {
    id: event.id,
    title: event.title,
    budgetEur: event.budgetEur,
    eventDate: event.eventDate,
    location: event.location,
    organizerNote: event.organizerNote,
    members: event.members.map((m) => ({
      id: m.id,
      name: m.name,
      isClaimed: Boolean(m.pinHash),
    })),
  };
}

/**
 * Authenticated private view for ONE specific family member.
 * Decrypts ONLY that member's own assignment.
 */
export function toMemberDashboardData(
  event: StoredEvent,
  memberId: string
): MemberDashboardData {
  const me = event.members.find((m) => m.id === memberId);
  if (!me) {
    throw new Error("Deelnemer niet gevonden.");
  }

  const targetId = decryptAssignment(event.id, me.id, me.encryptedReceiverId);
  const target = event.members.find((m) => m.id === targetId);
  if (!target) {
    throw new Error("Gekoppeld lootje niet gevonden.");
  }

  return {
    event: {
      id: event.id,
      title: event.title,
      budgetEur: event.budgetEur,
      eventDate: event.eventDate,
      location: event.location,
      organizerNote: event.organizerNote,
    },
    me: {
      id: me.id,
      name: me.name,
      hasRevealed: me.hasRevealed,
      wishlist: me.wishlist,
      incomingQuestions: event.questionsByRecipient[me.id] ?? [],
    },
    target: {
      id: target.id,
      name: target.name,
      wishlist: target.wishlist,
      questionsAsked: event.questionsByRecipient[target.id] ?? [],
    },
  };
}
