import { GoogleGenAI } from "@google/genai";
import type { WishlistItem } from "./types";

export interface ElfGiftSuggestion {
  title: string;
  estimatedPriceEur: number;
  why: string;
  tip: string;
}

export interface ElfWishlistIdea {
  title: string;
  estimatedPriceEur: number;
  note: string;
}

export interface ElfResponse<T> {
  source: "gemini" | "fallback";
  elfGreeting: string;
  suggestions: T[];
}

const MODEL_ID = "gemini-4-hydrogen";

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

export async function generateGiftIdeas(params: {
  targetName: string;
  budgetEur: number;
  targetWishlist: WishlistItem[];
  buyerHint?: string;
}): Promise<ElfResponse<ElfGiftSuggestion>> {
  const client = getGeminiClient();
  const { targetName, budgetEur, targetWishlist, buyerHint } = params;

  if (!client) {
    return buildFallbackGiftIdeas(targetName, budgetEur, targetWishlist, buyerHint);
  }

  const wishlistSummary =
    targetWishlist.length > 0
      ? targetWishlist
          .map(
            (item, i) =>
              `${i + 1}. ${item.title}${item.priceEur ? ` (richtprijs €${item.priceEur})` : ""}${item.note ? ` — opmerking: ${item.note}` : ""}`
          )
          .join("\n")
      : "(Nog geen items op het verlanglijstje ingevuld)";

  const prompt = [
    `Je bent Pip de vrolijke AI Kerst-elf voor een Nederlandstalige familie Secret Santa.`,
    `De koper heeft ${targetName} getrokken. Het budget is €${budgetEur}.`,
    `Verlanglijstje van ${targetName}:\n${wishlistSummary}`,
    buyerHint?.trim()
      ? `Extra hint van de koper over ${targetName}: "${buyerHint.trim()}"`
      : "De koper heeft geen extra hints gegeven.",
    ``,
    `Geef exact 4 concrete, originele en realistische cadeau-ideeën rond of onder €${budgetEur} (in natuurlijk, warm Nederlands).`,
    `Als het verlanglijstje al items heeft, sluit daar slim op aan of stel toffe combinaties/verrassende alternatieven in dezelfde sfeer voor.`,
    `Als het lijstje nog leeg is, geef doordachte, breed geliefde maar originele kerstcadeaus rond €${budgetEur}.`,
  ].join("\n");

  try {
    const interaction = await client.interactions.create({
      model: MODEL_ID,
      input: prompt,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            elfGreeting: {
              type: "string",
              description: "Korte, warme kerstgroet van Pip de Kerst-elf in 1-2 zinnen.",
            },
            suggestions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string", description: "Concrete naam van het cadeau" },
                  estimatedPriceEur: {
                    type: "number",
                    description: "Geschatte prijs in euro (rond of onder het budget)",
                  },
                  why: {
                    type: "string",
                    description: "Waarom dit zo goed past bij de ontvanger (1-2 zinnen)",
                  },
                  tip: {
                    type: "string",
                    description: "Praktische koop- of inpaktip (1 korte zin)",
                  },
                },
                required: ["title", "estimatedPriceEur", "why", "tip"],
              },
            },
          },
          required: ["elfGreeting", "suggestions"],
        },
      },
    });

    const text = interaction.output_text;
    if (text) {
      const parsed = JSON.parse(text) as {
        elfGreeting?: string;
        suggestions?: ElfGiftSuggestion[];
      };
      if (Array.isArray(parsed.suggestions) && parsed.suggestions.length > 0) {
        return {
          source: "gemini",
          elfGreeting:
            parsed.elfGreeting ||
            `Ho ho ho! Ik heb een paar heerlijke cadeau-ideetjes rond €${budgetEur} voor ${targetName} bedacht!`,
          suggestions: parsed.suggestions.slice(0, 5),
        };
      }
    }
  } catch (err) {
    console.error("[Elf gift ideas fallback]", err instanceof Error ? err.message : err);
  }

  return buildFallbackGiftIdeas(targetName, budgetEur, targetWishlist, buyerHint);
}

export async function generateWishlistHelp(params: {
  memberName: string;
  budgetEur: number;
  interests?: string;
}): Promise<ElfResponse<ElfWishlistIdea>> {
  const client = getGeminiClient();
  const { memberName, budgetEur, interests } = params;

  if (!client) {
    return buildFallbackWishlistHelp(memberName, budgetEur, interests);
  }

  const prompt = [
    `Je bent Pip de vrolijke AI Kerst-elf voor een Nederlandstalige familie Secret Santa.`,
    `${memberName} wil inspiratie om eigen cadeaus op het verlanglijstje te zetten rond het budget van €${budgetEur}.`,
    interests?.trim()
      ? `Interesses / sfeer van ${memberName}: "${interests.trim()}"`
      : `Geen specifieke interesses ingevuld — kies 4 gevarieerde, populaire kerstcadeaus rond €${budgetEur}.`,
    `Geef exact 4 concrete verlanglijstje-items die ${memberName} met 1 klik op z'n lijstje kan zetten (in warm Nederlands).`,
  ].join("\n");

  try {
    const interaction = await client.interactions.create({
      model: MODEL_ID,
      input: prompt,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            elfGreeting: {
              type: "string",
              description: "Vrolijke korte zin van de Kerst-elf.",
            },
            suggestions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string", description: "Korte, duidelijke cadeautitel" },
                  estimatedPriceEur: { type: "number", description: "Richtprijs in euro" },
                  note: {
                    type: "string",
                    description: "Handige korte notitie (bv. voorkeur voor kleur, geur of variant)",
                  },
                },
                required: ["title", "estimatedPriceEur", "note"],
              },
            },
          },
          required: ["elfGreeting", "suggestions"],
        },
      },
    });

    const text = interaction.output_text;
    if (text) {
      const parsed = JSON.parse(text) as {
        elfGreeting?: string;
        suggestions?: ElfWishlistIdea[];
      };
      if (Array.isArray(parsed.suggestions) && parsed.suggestions.length > 0) {
        return {
          source: "gemini",
          elfGreeting:
            parsed.elfGreeting ||
            `Geen probleem ${memberName}! Hier zijn 4 leuke ideeën rond €${budgetEur} voor op je lijstje:`,
          suggestions: parsed.suggestions.slice(0, 5),
        };
      }
    }
  } catch (err) {
    console.error("[Elf wishlist help fallback]", err instanceof Error ? err.message : err);
  }

  return buildFallbackWishlistHelp(memberName, budgetEur, interests);
}

function buildFallbackGiftIdeas(
  targetName: string,
  budgetEur: number,
  targetWishlist: WishlistItem[],
  buyerHint?: string
): ElfResponse<ElfGiftSuggestion> {
  const hintLabel = buyerHint?.trim()
    ? ` met oog op "${buyerHint.trim()}"`
    : "";
  const firstWish = targetWishlist[0];

  const suggestions: ElfGiftSuggestion[] = [
    firstWish
      ? {
          title: `Luxe cadeaupakket rond "${firstWish.title}"`,
          estimatedPriceEur: Math.min(budgetEur, firstWish.priceEur ?? budgetEur),
          why: `Sluit direct aan bij het verlanglijstje van ${targetName} en voelt extra feestelijk onder de kerstboom.`,
          tip: "Voeg een kleine persoonlijke traktatie of handgeschreven kerstkaart toe om het af te maken.",
        }
      : {
          title: "Luxe winterborrel- of koffie/theeproeverij pakket",
          estimatedPriceEur: Math.min(budgetEur, 45),
          why: `Een smaakvol verwenpakket doet het altijd goed bij ${targetName}${hintLabel} — gezellig én direct te gebruiken tijdens de feestdagen.`,
          tip: "Kies voor lokale speciaalzaak-producten in plaats van supermarktspullen voor een wow-effect.",
        },
    {
      title: "Strategisch of gezellig bordspel / kaartspel (deluxe editie)",
      estimatedPriceEur: Math.min(budgetEur, 40),
      why: "Zorgt voor gezellige avonden met familie of vrienden en past perfect bij de kerstsfeer.",
      tip: "Denk aan moderne toppers zoals Azul, Wingspan-uitbreiding, Codenames of Ticket to Ride.",
    },
    {
      title: "Zachte merinowollen sjaal, plaid of wellness-set (Rituals / Marie-Stella-Maris)",
      estimatedPriceEur: Math.min(budgetEur, 48),
      why: "Een beetje dagelijkse luxe die mensen niet zo snel voor zichzelf kopen binnen dit budget.",
      tip: "Kies neutrale, warme tinten (bosgroen, beige, bordeaux) als je niet zeker bent van de lievelingskleur.",
    },
    {
      title: "Belevingscadeau: bioscoopavond, kookboek + speciaal ingrediënt, of museum/wijnproeverij",
      estimatedPriceEur: budgetEur,
      why: "Een mooie ervaring of creatief pakket blijft veel langer bij dan een standaard cadeau.",
      tip: "Verpak het creatief (bijvoorbeeld een goed kookboek samen met een fles top-olijfolie of kruidenmix).",
    },
  ];

  return {
    source: "fallback",
    elfGreeting: `Ho ho ho! Hier zijn 4 warme kerstideeën rond €${budgetEur} voor ${targetName}${hintLabel} (voeg GEMINI_API_KEY toe voor live AI-maatwerk van de Kerst-elf!).`,
    suggestions,
  };
}

function buildFallbackWishlistHelp(
  memberName: string,
  budgetEur: number,
  interests?: string
): ElfResponse<ElfWishlistIdea> {
  const hint = interests?.trim();
  return {
    source: "fallback",
    elfGreeting: `Geen inspiratie, ${memberName}? Klik hieronder op een idee rond €${budgetEur} om het direct op je verlanglijstje te zetten!${hint ? ` (Met knipoog naar: ${hint})` : ""}`,
    suggestions: [
      {
        title: "Gezellig bordspel of puzzel (1000 stukjes)",
        estimatedPriceEur: Math.min(budgetEur, 35),
        note: "Verrassing mag — liefst iets om met meerdere mensen te spelen",
      },
      {
        title: "Luxe geurkaars of verzorgingsset",
        estimatedPriceEur: Math.min(budgetEur, 45),
        note: "Warme winterse of frisse geuren (geen te zoete geuren)",
      },
      {
        title: "Mooi kookboek of speciaalbier-/wijnpakket",
        estimatedPriceEur: Math.min(budgetEur, 48),
        note: "Altijd leuk om iets nieuws uit te proberen",
      },
      {
        title: "Warme wollen sokken + thermosbeker voor onderweg",
        estimatedPriceEur: Math.min(budgetEur, 45),
        note: "Neutrale kleuren of donkergroen",
      },
    ],
  };
}
