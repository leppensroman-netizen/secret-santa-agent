import path from "node:path";
import dotenv from "dotenv";
import { createBlindEvent } from "../src/lib/events";

dotenv.config({ path: path.join(process.cwd(), ".env.local") });
dotenv.config({ path: path.join(process.cwd(), ".env") });

async function main() {
  const baseUrl = (
    process.env.NEXT_PUBLIC_BASE_URL?.trim() || "http://localhost:3000"
  ).replace(/\/$/, "");

  const event = await createBlindEvent({
    title: "Test Familie Kerst 2026",
    participants: ["Emma", "Noah", "Sofie", "Lucas", "Oma Miep"],
    budgetEur: 50,
    eventDate: "25 december om 18:00",
    location: "Bij Oma Miep",
    organizerNote:
      "Welkom bij onze test-loting! Kies een testnaam, stel een 4-cijferige pincode in en pak het cadeautje uit.",
  });

  const shareUrl = `${baseUrl}${event.sharePath}`;

  console.log("✅ Blind demo-feestje aangemaakt (met testnamen)!");
  console.log(`🆔 Event-ID: ${event.id}`);
  console.log(`🔗 Familielink: ${shareUrl}`);
  console.log(`👥 Deelnemers: ${event.members.map((m) => m.name).join(", ")}`);
  console.log(`💶 Budget: €${event.budgetEur}`);
  console.log(
    "🔒 Alle lootjes zijn AES-256-GCM versleuteld — ook dit script weet niet wie wie heeft!"
  );
}

main().catch((err) => {
  console.error("Kon demo-event niet aanmaken:", err);
  process.exit(1);
});
