import { Gift, Heart, ShieldCheck, Sparkles, Terminal } from "lucide-react";
import { FairyLights } from "@/components/FairyLights";
import { SnowCanvas } from "@/components/SnowCanvas";

export default function HomePage() {
  return (
    <div className="relative min-h-dvh">
      <SnowCanvas />
      <FairyLights />

      <main className="relative z-10 mx-auto max-w-2xl px-4 pt-10 pb-24">
        <header className="text-center">
          <div className="mx-auto mb-4 inline-flex h-20 w-20 items-center justify-center rounded-3xl border border-amber-300/45 bg-gradient-to-b from-[#a61c32] to-[#680e1c] shadow-2xl">
            <Gift className="h-10 w-10 text-amber-200" aria-hidden="true" />
          </div>
          <p className="text-xs font-semibold tracking-[0.2em] text-amber-200/90 uppercase">
            Blinde AI Secret Santa
          </p>
          <h1 className="font-display mt-2 text-4xl font-bold text-amber-50 sm:text-5xl">
            Familie Secret Santa 🎄
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-base text-emerald-100/85">
            Eén gedeelde link voor de hele familiegroep, een magische
            uitpak-animatie, persoonlijke verlanglijstjes en Pip de AI
            Kerst-elf — terwijl zelfs de organisator niet weet wie wie heeft
            getrokken.
          </p>
        </header>

        <section className="mt-10 grid gap-4 sm:grid-cols-3">
          <div className="rounded-3xl border border-amber-300/25 bg-[#0d2d23]/85 p-5 backdrop-blur-md">
            <ShieldCheck className="h-6 w-6 text-amber-300" aria-hidden="true" />
            <h2 className="font-display mt-3 text-lg font-bold text-amber-50">
              100% Blind
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-emerald-100/80">
              Lootjes worden cryptografisch getrokken en met AES-256-GCM
              versleuteld opgeslagen. Niemand kan spieken.
            </p>
          </div>

          <div className="rounded-3xl border border-amber-300/25 bg-[#0d2d23]/85 p-5 backdrop-blur-md">
            <Heart className="h-6 w-6 text-rose-300" aria-hidden="true" />
            <h2 className="font-display mt-3 text-lg font-bold text-amber-50">
              Verlanglijstjes
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-emerald-100/80">
              Iedereen stelt via dezelfde link in 1 minuut een verlanglijstje op
              met richtprijs, link en maat/kleur.
            </p>
          </div>

          <div className="rounded-3xl border border-amber-300/25 bg-[#0d2d23]/85 p-5 backdrop-blur-md">
            <Sparkles className="h-6 w-6 text-amber-300" aria-hidden="true" />
            <h2 className="font-display mt-3 text-lg font-bold text-amber-50">
              Pip de Kerst-elf
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-emerald-100/80">
              Helpt familieleden met €50-cadeautips en bezorgt anonieme vragen
              tussen koper en getrokken persoon.
            </p>
          </div>
        </section>

        <section className="mt-8 rounded-3xl border border-amber-300/35 bg-[#0b261d]/90 p-6 shadow-xl backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <Terminal className="h-5 w-5 text-amber-300" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-amber-50">
              Voor de organisator
            </h2>
          </div>
          <p className="mt-2 text-sm text-emerald-100/80">
            Heb je een link gekregen in de familiegroep? Open die directe link
            om jouw eigen cadeautje uit te pakken!
          </p>
          <p className="mt-3 text-sm text-emerald-100/80">
            Wil je een nieuw Secret Santa-feestje blind aanmaken, status
            opvragen of een kant-en-klaar WhatsApp-bericht laten schrijven?
            Start de <strong>Organisatie-agent</strong> in je terminal:
          </p>
          <pre className="mt-3 overflow-x-auto rounded-2xl border border-amber-300/25 bg-[#061812] px-4 py-3 text-sm font-semibold text-amber-200">
            <code>npm run agent</code>
          </pre>
        </section>
      </main>
    </div>
  );
}
