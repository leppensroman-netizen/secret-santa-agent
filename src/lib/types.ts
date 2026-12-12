export interface WishlistItem {
  id: string;
  title: string;
  url?: string;
  priceEur?: number;
  note?: string;
  createdAt: string;
}

/**
 * Stored ONLY under recipientId — never stores askerId anywhere so
 * inspecting storage can never reveal who drew whom.
 */
export interface AnonymousQuestion {
  id: string;
  question: string;
  answer?: string;
  askedAt: string;
  answeredAt?: string;
}

export interface StoredMember {
  id: string;
  name: string;
  pinHash?: string;
  pinAttempts: number;
  pinLockedUntil?: number;
  hasRevealed: boolean;
  claimedAt?: string;
  revealedAt?: string;
  /** AES-256-GCM ciphertext bound with AAD = `${eventId}:${memberId}` */
  encryptedReceiverId: string;
  wishlist: WishlistItem[];
}

export interface StoredEvent {
  id: string;
  title: string;
  budgetEur: number;
  eventDate?: string;
  location?: string;
  organizerNote?: string;
  createdAt: string;
  members: StoredMember[];
  /** Keyed by recipient member.id — zero asker references stored */
  questionsByRecipient: Record<string, AnonymousQuestion[]>;
}

/** Safe public view returned to anyone opening the shared family link */
export interface PublicMemberInfo {
  id: string;
  name: string;
  isClaimed: boolean;
}

export interface PublicEventInfo {
  id: string;
  title: string;
  budgetEur: number;
  eventDate?: string;
  location?: string;
  organizerNote?: string;
  members: PublicMemberInfo[];
}

/** Strictly blind status returned to the Organisatie-agent */
export interface BlindMemberStatus {
  id: string;
  name: string;
  isClaimed: boolean;
  hasRevealed: boolean;
  wishlistCount: number;
}

export interface BlindEventStatus {
  id: string;
  title: string;
  budgetEur: number;
  eventDate?: string;
  location?: string;
  createdAt: string;
  sharePath: string;
  totalMembers: number;
  claimedCount: number;
  revealedCount: number;
  withWishlistCount: number;
  /** Aggregate only — never tied to a single member to prevent timing side-channels! */
  totalUnansweredElfQuestions: number;
  members: BlindMemberStatus[];
}

/** Private dashboard returned ONLY to an authenticated member via HttpOnly cookie */
export interface MemberDashboardData {
  event: {
    id: string;
    title: string;
    budgetEur: number;
    eventDate?: string;
    location?: string;
    organizerNote?: string;
  };
  me: {
    id: string;
    name: string;
    hasRevealed: boolean;
    wishlist: WishlistItem[];
    incomingQuestions: AnonymousQuestion[];
  };
  target: {
    id: string;
    name: string;
    wishlist: WishlistItem[];
    /** Questions I anonymously asked my target via the Kerst-elf */
    questionsAsked: AnonymousQuestion[];
  };
}
