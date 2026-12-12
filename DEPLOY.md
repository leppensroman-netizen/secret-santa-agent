# Live zetten op Vercel + Gratis Upstash Redis (100% Blind) 🚀🎄

Met deze handleiding zet je de Secret Santa-webapp gratis online zodat je hele familie de link op hun telefoon kan openen — terwijl de échte loting **rechtstreeks op de server in de cloud** gebeurt en jij als organisator nooit kunt zien wie wie heeft getrokken.

---

## Stap 1 — Gratis Upstash Redis-database aanmaken (2 min)

1. Maak een gratis account aan op [upstash.com](https://upstash.com) (of rechtstreeks via de Vercel Marketplace → **Upstash Redis**).
2. Maak één Redis-database aan (kies een Europese regio zoals `eu-west-1` of `eu-central-1`; de gratis tier is ruim voldoende).
3. Scroll op de database-pagina naar **REST API** en kopieer de twee waarden:
   - `UPSTASH_REDIS_REST_URL` (begint met `https://...upstash.io`)
   - `UPSTASH_REDIS_REST_TOKEN` (lange geheime tekenreeks)

---

## Stap 2 — Geheime sleutels voorbereiden & deployen op Vercel (5 min)

### 2A. Genereer je 2 geheime sleutels + Gemini API-sleutel

Open **Terminal** op je Mac en plak dit commando:

```bash
echo "SANTA_ENCRYPTION_KEY=$(openssl rand -hex 32)"
echo "SANTA_ADMIN_TOKEN=$(openssl rand -hex 24)"
```

Je krijgt twee willekeurige geheime codes te zien. Wat doen ze precies?
- **`SANTA_ENCRYPTION_KEY`** *(64 tekens)*: de versleutelingssleutel waarmee Vercel alle lootjes met AES-256-GCM vergrendelt voordat ze naar Upstash gaan. **Deze hoef je na het invullen in Vercel nooit meer te gebruiken** (en je mag hem gerust weer vergeten zodra hij in Vercel staat — dat maakt je nog blinder!).
- **`SANTA_ADMIN_TOKEN`** *(48 tekens)*: het wachtwoord waarmee alleen jouw Organisatie-agent nieuwe feestjes mag aanmaken of blinde status mag opvragen. **Bewaar deze wél even veilig** (bv. in je wachtwoordmanager of notitie) voor Stap 3.
- **`GEMINI_API_KEY`** *(optioneel, maar sterk aanbevolen)*:
  1. Ga naar [aistudio.google.com/apikey](https://aistudio.google.com/apikey) en log in met je Google-account.
  2. Klik op **Create API key** en kopieer de sleutel.
  3. Hiermee werken zowel de **AI-chat in je Organisatie-agent** als **Pip de AI Kerst-elf** op de website op maat. *(Zonder deze sleutel werkt de website óók gewoon met ingebouwde standaard-cadeautips en een keuzemenu in de terminal.)*

---

### 2B. Het project op Vercel zetten (kies Optie A of Optie B)

#### Optie A — Zonder GitHub, rechtstreeks vanaf je Mac (snelst!)

1. Maak een gratis account aan op [vercel.com](https://vercel.com) (bijv. via GitHub, Google of e-mail).
2. Open **Terminal** en ga naar de projectmap:
   ```bash
   cd /Users/romanleppens/.gemini/antigravity/scratch/secret-santa-agent
   ```
3. Start de eerste deploy via `npx` (je hoeft niets permanent te installeren):
   ```bash
   npx vercel
   ```
4. De CLI opent je browser om in te loggen bij Vercel en stelt daarna een paar korte vragen. Kies deze antwoorden:
   - *Set up and deploy...?* → **Y** (Enter)
   - *Which scope?* → kies je eigen account (Enter)
   - *Link to existing project?* → **N** (Enter)
   - *What's your project's name?* → bv. `familie-secret-santa` (Enter)
   - *In which directory is your code located?* → `./` (Enter)
   - *Want to modify these settings?* → **N** (Enter)
5. Vercel bouwt het project en geeft je een URL, bv. `https://familie-secret-santa.vercel.app`. *(Nog niet schrikken als de site of API nu nog een fout geeft: de omgevingsvariabelen vullen we in Stap 2C in!)*

#### Optie B — Via GitHub + Vercel Website (alles met knoppen)

1. Maak op [github.com/new](https://github.com/new) een nieuwe **Private** repository aan (bv. `secret-santa-agent`) zonder README.
2. Push je map vanuit Terminal:
   ```bash
   cd /Users/romanleppens/.gemini/antigravity/scratch/secret-santa-agent
   git init
   git add .
   git commit -m "Secret Santa agent & kerst-webapp"
   git branch -M main
   git remote add origin https://github.com/JOUW-GEBRUIKERSNAAM/secret-santa-agent.git
   git push -u origin main
   ```
   *(Je lokale `.env.local` en `.santa-data/` worden door `.gitignore` automatisch overgeslagen en nooit naar GitHub gestuurd.)*
3. Ga naar [vercel.com/new](https://vercel.com/new), kies je repository `secret-santa-agent` en klik op **Import**.
4. Je kunt nu alvast direct de variabelen uit **Stap 2C** invullen onder het kopje **Environment Variables**, en daarna op **Deploy** klikken!

---

### 2C. Alle 6 Environment Variables invullen in Vercel

Ga in het Vercel-dashboard naar jouw project → tabblad **Settings** (bovenaan) → menu links: **Environment Variables**.

Voeg één voor één deze **6 variabelen** toe (laat de vinkjes **Production**, **Preview** en **Development** gewoon aangevinkt):

| Name (exact zo typen) | Value (jouw waarde) | Waarvoor dient het? |
|---|---|---|
| `SANTA_ENCRYPTION_KEY` | De 64-tekens hex uit Stap 2A | Versleutelt elk lootje met AES-256-GCM |
| `SANTA_ADMIN_TOKEN` | De 48-tekens hex uit Stap 2A | Beveiligt de blinde admin-routes voor jouw agent |
| `GEMINI_API_KEY` | Jouw sleutel uit Google AI Studio | Laat Pip de Kerst-elf op de site slimme €50-tips bedenken |
| `UPSTASH_REDIS_REST_URL` | Je Upstash REST URL uit Stap 1 | Koppelt de gratis cloud-database |
| `UPSTASH_REDIS_REST_TOKEN` | Je Upstash REST Token uit Stap 1 | Wachtwoord voor de cloud-database |
| `NEXT_PUBLIC_BASE_URL` | Jouw live Vercel-URL, **zonder** `/` op het einde, bv. `https://familie-secret-santa.vercel.app` | Zorgt dat de gedeelde familielink het juiste internetadres gebruikt |

> **Belangrijk!** Nadat je deze variabelen hebt opgeslagen, moet Vercel ze één keer meenemen in een nieuwe productie-build:
> - **Als je Optie A (CLI) gebruikte:** run in Terminal één keer `npx vercel --prod`
> - **Als je Optie B (Website) gebruikte:** ga naar het tabblad **Deployments** → klik op de drie puntjes `⋯` naast de bovenste deployment → klik op **Redeploy** (vink *"Use existing Build Cache"* uit) → **Redeploy**.

### 2D. Snelle controle (30 sec)

Open jouw live URL (`https://jouw-app.vercel.app`) op je telefoon of laptop:
- Zie je de donkergroene **Familie Secret Santa 🎄** welkomstpagina met vallende sneeuw en kerstlichtjes?
- Dan staat de hele website live en klaar voor de echte loting!

---

## Stap 3 — De échte familieloting 100% blind starten vanaf je Mac (2 min)

Nu laat je jouw lokale **Organisatie-agent** praten met je **live Vercel-server**. De loting wordt uitgevoerd op Vercel (niet op je Mac!) en versleuteld opgeslagen in Upstash.

### 3A. Optioneel: zet je `GEMINI_API_KEY` ook in `.env.local`

Wil je in vrije taal kunnen chatten met de Organisatie-agent (in plaats van het genummerde keuzemenu)? Zorg dan dat `.env.local` in je projectmap jouw Gemini-sleutel bevat:

```bash
cd /Users/romanleppens/.gemini/antigravity/scratch/secret-santa-agent
echo 'GEMINI_API_KEY="JOUW_GEMINI_SLEUTEL"' >> .env.local
```

### 3B. Start de Organisatie-agent gekoppeld aan je LIVE website

Plak dit commando in je Terminal (vervang de twee waarden tussen aanhalingstekens door jouw eigen Vercel-URL en `SANTA_ADMIN_TOKEN`):

```bash
cd /Users/romanleppens/.gemini/antigravity/scratch/secret-santa-agent

SANTA_SERVER_URL="https://jouw-app.vercel.app" \
SANTA_ADMIN_TOKEN="jouw-admin-token-uit-stap-2a" \
npm run agent
```

> **Controleer de eerste regel die in je terminal verschijnt!**
> Er moet staan: `🌐 Verbonden met server: https://jouw-app.vercel.app` (en dus **niet** `http://localhost:3000`).

### 3C. Laat de agent blind loten & het groepsbericht maken

- **In AI-chatmodus (met `GEMINI_API_KEY`):** typ gewoon in normaal Nederlands, bijvoorbeeld:
  > *Maak een nieuw Secret Santa-feestje aan met titel "Familie Kerst 2026", budget 50 euro, op 25 december bij oma, voor: Mama, Papa, Jan, Marie, Oma, Opa, Roman.*
- **In Direct-modus (zonder `GEMINI_API_KEY`):** kies optie **1**, vul de titel, namen (gescheiden door komma's), budget (`50`) en optionele datum/locatie in.

Wat er nu automatisch gebeurt:
1. De agent roept `POST https://jouw-app.vercel.app/api/admin/events` aan.
2. Vercel trekt cryptografisch blind de lootjes (niemand trekt zichzelf, 1-op-1) en slaat ze AES-256-GCM versleuteld op in Upstash.
3. De agent krijgt **alleen** de gedeelde familielink terug (bv. `https://jouw-app.vercel.app/e/kerst-8f3a1c9b2e`) — **nooit wie wie heeft getrokken!**
4. De agent schrijft direct een gezellig kerstbericht met uitleg én kopieert het automatisch naar je macOS-klembord.

### 3D. Verstuur in de familiegroep

1. Open WhatsApp / iMessage / Signal en ga naar jullie familiegroep.
2. Druk op **`Cmd + V`** om het kant-en-klaar geschreven kerstbericht te plakken.
3. Lees het even snel na, verstuur — en open de link zelf ook als deelnemer om jouw eigen naam te kiezen, je 4-cijferige pincode in te stellen en je schuddende kerstcadeau uit te pakken! 🎁

---

## Stap 4 — Later opvolgen, herinneren & pincode blind resetten

Start op elk later moment opnieuw hetzelfde commando uit **Stap 3B** en vraag bijvoorbeeld:
- **Blinde status bekijken:** *"Wie heeft zijn cadeautje nog niet geopend of nog geen verlanglijstje ingevuld?"*
  *(Je ziet per persoon alleen: pincode gekozen / cadeautje geopend / aantal wensen, en het totaal aantal openstaande Elf-vragen zonder namen — dus 0% kans op spoilers!)*
- **Ludieke herinnering voor de groep:** *"Schrijf een gezellige herinnering voor in de familiegroep en kopieer die naar mijn klembord."*
- **Vergeten pincode oplossen:** *"Oma is haar pincode vergeten, reset haar pincode blind."*
  *(Oma kan via dezelfde link een nieuwe 4-cijferige pincode kiezen; haar getrokken lootje én verlanglijstje blijven intact en onzichtbaar voor jou.)*

---

## Veelvoorkomende problemen (Troubleshooting)

| Melding / probleem | Oorzaak & oplossing |
|---|---|
| `401 Ongeldig of ontbrekend admin-token` | De `SANTA_ADMIN_TOKEN` in je terminal-commando komt niet exact overeen met die in Vercel → Settings → Environment Variables (let op spaties/aanhalingstekens). |
| `500 SANTA_ENCRYPTION_KEY en SANTA_ADMIN_TOKEN zijn verplicht in productie` | Je hebt de variabelen in Vercel toegevoegd maar nog niet opnieuw gedeployed. Klik op **Redeploy** (of run `npx vercel --prod`). |
| Familielink toont `http://localhost:3000/e/...` in plaats van `https://...vercel.app/e/...` | `NEXT_PUBLIC_BASE_URL` ontbreekt in Vercel of de agent was nog verbonden met `localhost` (vergeet `SANTA_SERVER_URL="..."` voor `npm run agent` niet). |
| Verlanglijstjes verdwijnen na een tijdje op Vercel | `UPSTASH_REDIS_REST_URL` of `UPSTASH_REDIS_REST_TOKEN` staat nog niet (goed) in Vercel, waardoor Vercel niet naar Upstash kan schrijven. Vul beide in en redeploy. |
| Oeps, ik ben iemand vergeten in de namenlijst! | Zolang je de link nog niet gedeeld hebt (of nog niemand heeft gekeken), maak je via de agent gewoon een **nieuw feestje** aan met de volledige lijst en deel je die nieuwe link. |
