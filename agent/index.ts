import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import type { BlindEventStatus } from "../src/lib/types";

// Load .env.local first, then .env
dotenv.config({ path: path.join(process.cwd(), ".env.local") });
dotenv.config({ path: path.join(process.cwd(), ".env") });

const MODEL_ID = "gemini-4-hydrogen";

function getServerUrl(): string {
  return (
    process.env.SANTA_SERVER_URL?.trim() ||
    process.env.NEXT_PUBLIC_BASE_URL?.trim() ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
}

function getAdminToken(): string {
  const fromEnv = process.env.SANTA_ADMIN_TOKEN?.trim();
  if (fromEnv) return fromEnv;

  const localSecretFile = path.join(
    process.cwd(),
    ".santa-data",
    ".local-secret"
  );
  if (fs.existsSync(localSecretFile)) {
    const parsed = JSON.parse(fs.readFileSync(localSecretFile, "utf8")) as {
      adminToken?: string;
    };
    if (parsed.adminToken) return parsed.adminToken;
  }

  throw new Error(
    "Geen SANTA_ADMIN_TOKEN gevonden. Start eerst de lokale server (`npm run dev`) of stel SANTA_ADMIN_TOKEN in via .env.local."
  );
}

async function apiCall<T>(
  endpoint: string,
  options: { method?: string; body?: unknown } = {}
): Promise<T> {
  const baseUrl = getServerUrl();
  const token = getAdminToken();
  const res = await fetch(`${baseUrl}${endpoint}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Serverfout (${res.status}) bij ${endpoint}`);
  }
  return data;
}

function copyTextToClipboard(text: string): { copied: boolean; note: string } {
  try {
    if (process.platform === "darwin") {
      execFileSync("pbcopy", [], { input: text });
      return {
        copied: true,
        note: "Bericht is direct naar je macOS-klembord gekopieerd! Plak met Cmd+V in de familiegroep.",
      };
    }
    return {
      copied: false,
      note: "Kopieer het bericht handmatig uit de terminal (pbcopy is alleen op macOS beschikbaar).",
    };
  } catch {
    return {
      copied: false,
      note: "Kon niet automatisch naar het klembord kopiëren; kopieer het bericht hierboven.",
    };
  }
}

function buildDefaultGroupMessage(
  ev: BlindEventStatus,
  shareUrl: string
): string {
  const lines = [
    `🎄🎁 Ho ho ho familie! Het is weer tijd voor ${ev.title}! 🎁🎄`,
    ``,
    `De Kerst-elf heeft alle lootjes volledig blind getrokken (zelfs ik als organisator weet echt niet wie wie heeft! 🤫).`,
    ``,
    `👉 Open onze geheime familielink:`,
    shareUrl,
    ``,
    `Zo werkt het in 1 minuut:`,
    `1️⃣ Tik op jouw eigen naam (niet spieken bij anderen! 😉)`,
    `2️⃣ Kies je eigen geheime 4-cijferige pincode`,
    `3️⃣ Pak je schuddende kerstcadeautje uit en ontdek wie jij getrokken hebt!`,
    `4️⃣ Zet via het tabje "Mijn Lijstje" alvast een paar leuke cadeau-ideeën erop`,
    ``,
    `💶 Richtbudget: €${ev.budgetEur}`,
  ];
  if (ev.eventDate) lines.push(`📅 Datum: ${ev.eventDate}`);
  if (ev.location) lines.push(`📍 Locatie: ${ev.location}`);
  lines.push(
    ``,
    `Tip: geen inspiratie? Pip de AI Kerst-elf op de site helpt je graag met €${ev.budgetEur}-ideetjes én kan anoniem vragen doorgeven! 🧝✨`,
    ``,
    `Veel voorpret allemaal! 🎅`
  );
  return lines.join("\n");
}

function buildDefaultReminderMessage(
  ev: BlindEventStatus,
  shareUrl: string
): string {
  const notOpened = ev.members.filter((m) => !m.hasRevealed).map((m) => m.name);
  const noWishlist = ev.members
    .filter((m) => m.wishlistCount === 0)
    .map((m) => m.name);

  const lines = [`🎄 Kleine kerst-update van de Kerst-elf voor ${ev.title}! 🧝✨`, ``];

  if (notOpened.length > 0) {
    lines.push(
      `🎁 Nog niet uitgepakt: ${notOpened.join(", ")} — vergeet niet op de link te tikken om je cadeautje te openen!`
    );
  }
  if (noWishlist.length > 0) {
    lines.push(
      `📝 Nog geen verlanglijstje ingevuld: ${noWishlist.join(", ")} — maak het jouw Secret Santa makkelijk (richtbudget €${ev.budgetEur})!`
    );
  }
  if (ev.totalUnansweredElfQuestions > 0) {
    lines.push(
      `✉️ Er ${ev.totalUnansweredElfQuestions === 1 ? "staat nog 1 geheime Elf-vraag" : `staan nog ${ev.totalUnansweredElfQuestions} geheime Elf-vragen`} klaar om beantwoord te worden — check dus even je eigen pagina!`
    );
  }
  if (
    notOpened.length === 0 &&
    noWishlist.length === 0 &&
    ev.totalUnansweredElfQuestions === 0
  ) {
    lines.push(
      `🌟 Iedereen heeft zijn lootje geopend én een verlanglijstje ingevuld! Veel winkelplezier allemaal!`
    );
  }

  lines.push(``, `🔗 Link: ${shareUrl}`);
  return lines.join("\n");
}

function formatBlindStatusTable(ev: BlindEventStatus, shareUrl: string): string {
  const rows = ev.members.map((m) => {
    const pinIcon = m.isClaimed ? "🔒" : "⬜";
    const openIcon = m.hasRevealed ? "🎁 geopend" : "⏳ nog dicht";
    const wishText = `${m.wishlistCount} ${m.wishlistCount === 1 ? "wens" : "wensen"}`;
    return `  - ${m.name}: ${pinIcon} ${openIcon} | 📝 ${wishText}`;
  });

  const elfLine =
    ev.totalUnansweredElfQuestions > 0
      ? `✉️ Openstaande anonieme Elf-vragen (totaal, niet per persoon zichtbaar): ${ev.totalUnansweredElfQuestions}`
      : `✉️ Geen openstaande anonieme Elf-vragen.`;

  return [
    `🎄 ${ev.title} (${ev.id}) — Budget €${ev.budgetEur}`,
    `🔗 Familielink: ${shareUrl}`,
    `📊 Overzicht: ${ev.revealedCount}/${ev.totalMembers} uitgepakt · ${ev.withWishlistCount}/${ev.totalMembers} met verlanglijstje`,
    elfLine,
    ...rows,
    `(Volledig blind: koppelingen zijn AES-256-GCM versleuteld en niet toegankelijk voor deze agent.)`,
  ].join("\n");
}

const SYSTEM_INSTRUCTION = `Je bent de vriendelijke, deskundige Nederlandstalige Secret Santa Organisatie-agent.
Je helpt de organisator bij het opzetten en opvolgen van een familie Secret Santa — terwijl de organisator 100% BLIND blijft over wie wie heeft getrokken.

Belangrijke spelregels:
- Standaardbudget is €50 (tenzij de organisator een ander bedrag noemt).
- Basisloting: niemand trekt zichzelf, iedereen trekt exact 1 persoon.
- Je hebt bewust GEEN toegang tot wie wie heeft getrokken. Herinner de organisator gerust dat de loting cryptografisch blind en versleuteld gebeurt.
- Wanneer je een event hebt aangemaakt met create_secret_santa_event, schrijf dan meteen een warm, enthousiast, kant-en-klaar WhatsApp/iMessage-groepsbericht met de exacte shareUrl, het budget en de korte uitleg (naam kiezen → 4-cijferige pincode → cadeautje uitpakken → verlanglijstje invullen), én kopieer dat bericht automatisch naar het klembord via copy_to_clipboard!
- Wanneer de organisator om status vraagt, toon dan helder wie z'n cadeautje al heeft uitgepakt, wie al een verlanglijstje heeft, en of er openstaande anonieme Elf-vragen zijn. Bied aan om een ludiek herinneringsbericht op te stellen als niet iedereen klaar is.
- Houd je antwoorden warm, helder en overzichtelijk in natuurlijk Nederlands.`;

// Tool definitions for Gemini Interactions API (strictly blind tools only!)
const AGENT_TOOLS = [
  {
    type: "function" as const,
    name: "create_secret_santa_event",
    description:
      "Maakt een nieuw Secret Santa-feestje aan en voert direct een cryptografisch blinde loting uit (niemand trekt zichzelf, 1-op-1). Geeft de gedeelde familielink en blinde deelnemerslijst terug, nooit koppelingen.",
    parameters: {
      type: "object",
      properties: {
        title: {
          type: "string",
          description: "Naam van het feestje, bijv. 'Familie Kerst 2026'",
        },
        participants: {
          type: "array",
          items: { type: "string" },
          description: "Lijst met unieke voornamen van alle deelnemers (minstens 3).",
        },
        budgetEur: {
          type: "number",
          description: "Richtbudget in euro (standaard 50).",
        },
        eventDate: {
          type: "string",
          description: "Optionele datum/tijd, bijv. '25 december om 18:00'.",
        },
        location: {
          type: "string",
          description: "Optionele locatie, bijv. 'Bij oma en opa'.",
        },
        organizerNote: {
          type: "string",
          description: "Optioneel kort welkomstberichtje dat bovenaan de site verschijnt.",
        },
      },
      required: ["title", "participants"],
    },
  },
  {
    type: "function" as const,
    name: "list_events",
    description:
      "Haalt de blinde lijst op van alle bestaande Secret Santa-feestjes op de server.",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  {
    type: "function" as const,
    name: "get_blind_status",
    description:
      "Haalt de strikt blinde status van een event op: wie heeft al een pincode, wie heeft het cadeautje uitgepakt, hoeveel verlanglijst-items heeft elk familielid en hoeveel onbeantwoorde Elf-vragen staan er open.",
    parameters: {
      type: "object",
      properties: {
        eventId: {
          type: "string",
          description: "Het ID van het event, bijv. 'kerst-a1b2c3d4e5'.",
        },
      },
      required: ["eventId"],
    },
  },
  {
    type: "function" as const,
    name: "reset_member_pin",
    description:
      "Reset blind de 4-cijferige pincode van een familielid dat de code vergeten is, zonder ooit het getrokken lootje te tonen of aan te passen.",
    parameters: {
      type: "object",
      properties: {
        eventId: {
          type: "string",
          description: "Het event-ID.",
        },
        memberName: {
          type: "string",
          description: "De naam van het familielid.",
        },
      },
      required: ["eventId", "memberName"],
    },
  },
  {
    type: "function" as const,
    name: "copy_to_clipboard",
    description:
      "Kopieert een kant-en-klaar groepsbericht of herinnering direct naar het klembord van de organisator (pbcopy op macOS) zodat die met Cmd+V kan plakken in WhatsApp/iMessage/Signal.",
    parameters: {
      type: "object",
      properties: {
        text: {
          type: "string",
          description: "De exacte tekst van het bericht om te kopiëren.",
        },
      },
      required: ["text"],
    },
  },
];

async function executeBlindTool(
  name: string,
  args: Record<string, unknown>
): Promise<unknown> {
  switch (name) {
    case "create_secret_santa_event": {
      return await apiCall("/api/admin/events", {
        method: "POST",
        body: {
          title: String(args.title || "Familie Secret Santa"),
          participants: Array.isArray(args.participants)
            ? args.participants.map(String)
            : [],
          budgetEur:
            typeof args.budgetEur === "number" ? args.budgetEur : 50,
          eventDate: args.eventDate ? String(args.eventDate) : undefined,
          location: args.location ? String(args.location) : undefined,
          organizerNote: args.organizerNote
            ? String(args.organizerNote)
            : undefined,
        },
      });
    }
    case "list_events": {
      return await apiCall("/api/admin/events");
    }
    case "get_blind_status": {
      const eventId = encodeURIComponent(String(args.eventId || ""));
      return await apiCall(`/api/admin/events/${eventId}/status`);
    }
    case "reset_member_pin": {
      const eventId = encodeURIComponent(String(args.eventId || ""));
      return await apiCall(`/api/admin/events/${eventId}/reset-pin`, {
        method: "POST",
        body: { memberName: String(args.memberName || "") },
      });
    }
    case "copy_to_clipboard": {
      return copyTextToClipboard(String(args.text || ""));
    }
    default:
      return { error: `Onbekende tool: ${name}` };
  }
}

async function runGeminiAgentLoop(oneShotPrompt?: string) {
  const apiKey =
    process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim();
  if (!apiKey) {
    await runDirectMenuFallback();
    return;
  }

  const ai = new GoogleGenAI({ apiKey });
  let previousInteractionId: string | undefined;

  const sendTurn = async (userMessage: string) => {
    let response = await ai.interactions.create({
      model: MODEL_ID,
      input: userMessage,
      previous_interaction_id: previousInteractionId,
      system_instruction: SYSTEM_INSTRUCTION,
      tools: AGENT_TOOLS,
    });
    previousInteractionId = response.id;

    // Handle multi-step tool calls cleanly
    for (let guard = 0; guard < 8; guard++) {
      const steps = response.steps ?? [];
      const calls = steps.filter(
        (s): s is Extract<(typeof steps)[number], { type: "function_call" }> =>
          s.type === "function_call"
      );

      if (calls.length === 0) break;

      const results = [];
      for (const call of calls) {
        const callArgs =
          (call.arguments as Record<string, unknown> | undefined) ?? {};
        console.log(`  🛠️  [Agent voert uit: ${call.name}]`);
        try {
          const out = await executeBlindTool(call.name, callArgs);
          results.push({
            type: "function_result" as const,
            name: call.name,
            call_id: call.id,
            result: JSON.stringify(out),
          });
        } catch (err) {
          results.push({
            type: "function_result" as const,
            name: call.name,
            call_id: call.id,
            result: JSON.stringify({
              error: err instanceof Error ? err.message : String(err),
            }),
          });
        }
      }

      response = await ai.interactions.create({
        model: MODEL_ID,
        previous_interaction_id: previousInteractionId,
        system_instruction: SYSTEM_INSTRUCTION,
        tools: AGENT_TOOLS,
        input: results,
      });
      previousInteractionId = response.id;
    }

    if (response.output_text) {
      console.log(`\n🎅 Agent:\n${response.output_text}\n`);
    }
  };

  console.log("🎄 Secret Santa Organisatie-Agent (Gemini 4 Hydrogen · 100% Blind)");
  console.log(`🌐 Verbonden met server: ${getServerUrl()}`);
  console.log('Typ je vraag of opdracht (of "stop" om af te sluiten).\n');

  if (oneShotPrompt) {
    await sendTurn(oneShotPrompt);
    return;
  }

  const rl = readline.createInterface({ input, output });
  let closed = false;
  rl.on("close", () => {
    closed = true;
  });
  const ask = async (prompt: string): Promise<string | null> => {
    if (closed) return null;
    try {
      return await rl.question(prompt);
    } catch {
      return null;
    }
  };
  try {
    while (!closed) {
      const rawLine = await ask("Jij > ");
      if (rawLine === null) break;
      const line = rawLine.trim();
      if (!line) continue;
      if (["stop", "exit", "quit", "q"].includes(line.toLowerCase())) {
        console.log("Fijne kerstvoorbereidingen! 🎄");
        break;
      }
      await sendTurn(line);
    }
  } finally {
    rl.close();
  }
}

/**
 * Interactive guided CLI fallback when GEMINI_API_KEY is not yet configured,
 * so the organizer can still run blind draws, copy WhatsApp messages, check status,
 * and reset PINs immediately!
 */
async function runDirectMenuFallback() {
  console.log("🎄 Secret Santa Organisatie-Agent (Lokale Direct-Modus · 100% Blind)");
  console.log(`🌐 Server: ${getServerUrl()}`);
  console.log(
    "💡 Tip: voeg GEMINI_API_KEY toe in .env.local om in vrije taal met de AI-agent te chatten!\n"
  );

  const rl = readline.createInterface({ input, output });
  let closed = false;
  rl.on("close", () => {
    closed = true;
  });
  const ask = async (prompt: string): Promise<string | null> => {
    if (closed) return null;
    try {
      return await rl.question(prompt);
    } catch {
      return null;
    }
  };
  try {
    while (!closed) {
      console.log("Kies een actie:");
      console.log("  1) Nieuw Secret Santa-feestje blind aanmaken + WhatsApp-bericht");
      console.log("  2) Blinde status bekijken (wie heeft al uitgepakt / lijstje?)");
      console.log("  3) Herinneringsbericht maken & kopiëren naar klembord");
      console.log("  4) Pincode van een familielid blind resetten");
      console.log("  5) Afsluiten");

      const rawChoice = await ask("\nKeuze (1-5) > ");
      if (rawChoice === null) break;
      const choice = rawChoice.trim();
      console.log("");

      if (choice === "1") {
        const title =
          (await rl.question("Titel (Enter = 'Familie Kerst 2026'): ")).trim() ||
          "Familie Kerst 2026";
        const namesRaw = await rl.question(
          "Namen gescheiden door komma's (min. 3, bv. Mama, Papa, Emma, Noah, Oma): "
        );
        const participants = namesRaw
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        const budgetRaw = (
          await rl.question("Budget in € (Enter = 50): ")
        ).trim();
        const budgetEur = budgetRaw ? Number(budgetRaw) : 50;
        const eventDate = (
          await rl.question("Datum (optioneel, bv. 25 december): ")
        ).trim();
        const location = (
          await rl.question("Locatie (optioneel, bv. Bij mama & papa): ")
        ).trim();

        try {
          const res = await apiCall<{
            event: BlindEventStatus;
            shareUrl: string;
          }>("/api/admin/events", {
            method: "POST",
            body: {
              title,
              participants,
              budgetEur: Number.isFinite(budgetEur) && budgetEur > 0 ? budgetEur : 50,
              eventDate: eventDate || undefined,
              location: location || undefined,
            },
          });

          const msg = buildDefaultGroupMessage(res.event, res.shareUrl);
          const clip = copyTextToClipboard(msg);

          console.log("\n✅ Blinde loting geslaagd! (Niemand, ook jij niet, kan zien wie wie heeft.)");
          console.log(`🆔 Event-ID: ${res.event.id}`);
          console.log(`🔗 Familielink: ${res.shareUrl}\n`);
          console.log("─── Kant-en-klaar groepsbericht ───");
          console.log(msg);
          console.log("───────────────────────────────────");
          console.log(`📋 ${clip.note}\n`);
        } catch (err) {
          console.error(`❌ ${err instanceof Error ? err.message : err}\n`);
        }
      } else if (choice === "2" || choice === "3") {
        try {
          const list = await apiCall<{ events: BlindEventStatus[] }>(
            "/api/admin/events"
          );
          if (list.events.length === 0) {
            console.log("Nog geen Secret Santa-feestjes gevonden.\n");
            continue;
          }
          const latest = list.events[0];
          const detail = await apiCall<{
            event: BlindEventStatus;
            shareUrl: string;
          }>(`/api/admin/events/${encodeURIComponent(latest.id)}/status`);

          if (choice === "2") {
            console.log(formatBlindStatusTable(detail.event, detail.shareUrl));
            console.log("");
          } else {
            const reminder = buildDefaultReminderMessage(
              detail.event,
              detail.shareUrl
            );
            const clip = copyTextToClipboard(reminder);
            console.log("─── Herinneringsbericht ───");
            console.log(reminder);
            console.log("───────────────────────────");
            console.log(`📋 ${clip.note}\n`);
          }
        } catch (err) {
          console.error(`❌ ${err instanceof Error ? err.message : err}\n`);
        }
      } else if (choice === "4") {
        try {
          const list = await apiCall<{ events: BlindEventStatus[] }>(
            "/api/admin/events"
          );
          if (list.events.length === 0) {
            console.log("Nog geen Secret Santa-feestjes gevonden.\n");
            continue;
          }
          const latest = list.events[0];
          console.log(
            `Deelnemers in ${latest.title}: ${latest.members.map((m) => m.name).join(", ")}`
          );
          const memberName = (
            await rl.question("Voor wie wil je de pincode blind resetten? ")
          ).trim();
          const res = await apiCall<{ message: string }>(
            `/api/admin/events/${encodeURIComponent(latest.id)}/reset-pin`,
            {
              method: "POST",
              body: { memberName },
            }
          );
          console.log(`\n✅ ${res.message}\n`);
        } catch (err) {
          console.error(`❌ ${err instanceof Error ? err.message : err}\n`);
        }
      } else if (choice === "5" || choice.toLowerCase() === "q") {
        console.log("Fijne kerstvoorbereidingen! 🎄");
        break;
      }
    }
  } finally {
    rl.close();
  }
}

async function main() {
  const oneShot = process.argv.slice(2).join(" ").trim();
  await runGeminiAgentLoop(oneShot || undefined);
}

main().catch((err) => {
  console.error("Fout in Organisatie-agent:", err instanceof Error ? err.message : err);
  process.exit(1);
});
