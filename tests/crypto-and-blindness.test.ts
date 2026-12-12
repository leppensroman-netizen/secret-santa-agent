import assert from "node:assert/strict";
import test from "node:test";
import {
  createSessionToken,
  decryptAssignment,
  encryptAssignment,
  generateDerangement,
  hashPin,
  sanitizeWishlistUrl,
  verifyPin,
  verifySessionToken,
} from "../src/lib/crypto";
import { toBlindEventStatus, toPublicEventInfo } from "../src/lib/events";
import type { StoredEvent } from "../src/lib/types";

test("generateDerangement produces 1000 valid 1-to-1 derangements for sizes 3, 5, 12", () => {
  for (const size of [3, 5, 12]) {
    const ids = Array.from({ length: size }, (_, i) => `m_${i}`);
    for (let run = 0; run < 1000; run++) {
      const map = generateDerangement(ids);
      assert.equal(map.size, size);

      const receivers = new Set<string>();
      for (const giver of ids) {
        const receiver = map.get(giver);
        assert.ok(receiver, "Every giver must have a receiver");
        assert.notEqual(giver, receiver, "Nobody may draw themselves");
        receivers.add(receiver);
      }
      assert.equal(
        receivers.size,
        size,
        "Every participant must be drawn by exactly 1 person"
      );
    }
  }
});

test("generateDerangement rejects fewer than 3 participants or duplicates", () => {
  assert.throws(() => generateDerangement(["a", "b"]));
  assert.throws(() => generateDerangement(["a", "b", "a"]));
});

test("AES-256-GCM assignment encryption hides receiver and binds AAD", () => {
  const ct = encryptAssignment("kerst-abc", "m_alice", "m_bob");
  assert.ok(!ct.includes("m_bob"), "Ciphertext must not leak receiver ID");
  assert.equal(decryptAssignment("kerst-abc", "m_alice", ct), "m_bob");

  // Swapping giverId or eventId must fail authentication
  assert.throws(() => decryptAssignment("kerst-abc", "m_charlie", ct));
  assert.throws(() => decryptAssignment("kerst-other", "m_alice", ct));
});

test("4-digit PIN hashing uses per-user salt and verifies accurately", () => {
  const h1 = hashPin("2412");
  const h2 = hashPin("2412");
  assert.notEqual(h1, h2, "Identical PINs must get different random salts");
  assert.equal(verifyPin("2412", h1), true);
  assert.equal(verifyPin("0000", h1), false);
  assert.equal(verifyPin("123", h1), false);
  assert.throws(() => hashPin("abcd"));
});

test("HMAC session tokens verify cleanly and reject tampering", () => {
  const token = createSessionToken("kerst-123", "m_emma");
  const payload = verifySessionToken(token);
  assert.ok(payload);
  assert.equal(payload.eventId, "kerst-123");
  assert.equal(payload.memberId, "m_emma");

  const tampered = `${token.slice(0, -2)}xx`;
  assert.equal(verifySessionToken(tampered), null);
});

test("sanitizeWishlistUrl normalizes valid web URLs and blocks XSS protocols", () => {
  assert.equal(
    sanitizeWishlistUrl("bol.com/nl/p/kookboek"),
    "https://bol.com/nl/p/kookboek"
  );
  assert.equal(
    sanitizeWishlistUrl("https://www.coolblue.nl/item"),
    "https://www.coolblue.nl/item"
  );
  assert.equal(sanitizeWishlistUrl("javascript:alert(1)"), undefined);
  assert.equal(sanitizeWishlistUrl("data:text/html,<script>"), undefined);
  assert.equal(sanitizeWishlistUrl("   "), undefined);
});

test("Blind status and public event views NEVER leak assignments or PIN hashes", () => {
  const mockEvent: StoredEvent = {
    id: "kerst-blindtest",
    title: "Test Kerst",
    budgetEur: 50,
    createdAt: new Date().toISOString(),
    members: [
      {
        id: "m_1",
        name: "Emma",
        pinHash: hashPin("1111"),
        pinAttempts: 0,
        hasRevealed: true,
        encryptedReceiverId: encryptAssignment("kerst-blindtest", "m_1", "m_2"),
        wishlist: [
          {
            id: "w_1",
            title: "Kookboek",
            createdAt: new Date().toISOString(),
          },
        ],
      },
      {
        id: "m_2",
        name: "Noah",
        pinAttempts: 0,
        hasRevealed: false,
        encryptedReceiverId: encryptAssignment("kerst-blindtest", "m_2", "m_3"),
        wishlist: [],
      },
      {
        id: "m_3",
        name: "Oma",
        pinAttempts: 0,
        hasRevealed: false,
        encryptedReceiverId: encryptAssignment("kerst-blindtest", "m_3", "m_1"),
        wishlist: [],
      },
    ],
    questionsByRecipient: {
      m_2: [
        {
          id: "q_1",
          question: "Welke maat sokken heb je?",
          askedAt: new Date().toISOString(),
        },
      ],
    },
  };

  const blindJson = JSON.stringify(toBlindEventStatus(mockEvent));
  const publicJson = JSON.stringify(toPublicEventInfo(mockEvent));

  for (const serialized of [blindJson, publicJson]) {
    assert.ok(!serialized.includes("encryptedReceiverId"));
    assert.ok(!serialized.includes("pinHash"));
    assert.ok(!serialized.includes("receiverId"));
    assert.ok(!serialized.includes("target"));
  }

  const blind = toBlindEventStatus(mockEvent);
  assert.equal(blind.revealedCount, 1);
  assert.equal(blind.withWishlistCount, 1);
  assert.equal(blind.totalUnansweredElfQuestions, 1);
  assert.equal("unansweredElfQuestions" in blind.members[1], false);
});
