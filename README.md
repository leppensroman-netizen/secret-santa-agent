# 🎄 Familie Secret Santa AI-Agent & Kerst-Webapp

Een complete, **100% blinde** Secret Santa-oplossing bestaande uit:
1. **Organisatie-agent (`npm run agent`)** — Interactieve Nederlandstalige Gemini-agent (`gemini-4-hydrogen`) die voor jou blind de loting start, een kant-en-klaar WhatsApp/iMessage-groepsbericht opstelt (direct naar je klembord gekopieerd!), blinde statuschecks doet en vergeten pincodes blind reset.
2. **Mobiele Kerst-webapp (Next.js + Tailwind)** — Eén gedeelde link voor de familiegroep met naamkeuze, anti-spiek bevestigingsdialoog, 4-cijferige pincode, schuddend kerstcadeau met confetti & optioneel kerstbelletje, persoonlijk verlanglijstje, anonieme Elf-vragen én **Pip de AI Kerst-elf** voor €50-cadeautips.

## Snel lokaal testen (met neppe namen)

1. Installeer dependencies (al gedaan als je dit vanuit Antigravity gebruikt):
   ```bash
   npm install
   ```
2. Kopieer optioneel `.env.example` naar `.env.local` en vul je `GEMINI_API_KEY` in (zonder sleutel werkt alles ook direct lokaal via de ingebouwde fallback!).
3. Start de webapp:
   ```bash
   npm run dev
   ```
4. Open een tweede terminal en start de **Organisatie-agent**:
   ```bash
   npm run agent
   ```
5. Maak een test-feestje aan, open de gedeelde link in je browser en test de volledige kerstflow!

## Live zetten voor de echte familie

Zie [DEPLOY.md](./DEPLOY.md) voor de 5-minuten handleiding op **Vercel + gratis Upstash Redis**.
