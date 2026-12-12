"use client";

import { useCallback, useEffect, useState } from "react";
import { Gift, Sparkles } from "lucide-react";
import { FairyLights } from "./FairyLights";
import { GiftReveal } from "./GiftReveal";
import { MemberDashboard } from "./MemberDashboard";
import { MemberSelectFlow } from "./MemberSelectFlow";
import { SnowCanvas } from "./SnowCanvas";
import type { MemberDashboardData, PublicEventInfo } from "@/lib/types";

interface EventClientProps {
  eventId: string;
}

export function EventClient({ eventId }: EventClientProps) {
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState<string | null>(null);
  const [publicEvent, setPublicEvent] = useState<PublicEventInfo | null>(null);
  const [dashboard, setDashboard] = useState<MemberDashboardData | null>(null);
  const [showRevealScreen, setShowRevealScreen] = useState(false);

  const loadDashboard = useCallback(
    async (forceShowReveal = false) => {
      const res = await fetch(`/api/events/${eventId}/me`, {
        cache: "no-store",
      });
      if (!res.ok) {
        setDashboard(null);
        return false;
      }
      const data = (await res.json()) as MemberDashboardData;
      setDashboard(data);
      if (forceShowReveal || !data.me.hasRevealed) {
        setShowRevealScreen(true);
      }
      return true;
    },
    [eventId]
  );

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setNotFoundError(null);
    try {
      const res = await fetch(`/api/events/${eventId}`, { cache: "no-store" });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setNotFoundError(
          json.error ||
            "Dit Secret Santa-feestje werd niet gevonden. Controleer de link uit de familiegroep."
        );
        return;
      }
      const json = (await res.json()) as {
        event: PublicEventInfo;
        session: { memberId: string; memberName: string } | null;
      };
      setPublicEvent(json.event);

      if (json.session) {
        await loadDashboard(false);
      }
    } catch {
      setNotFoundError("Kan geen verbinding maken met de Secret Santa-server.");
    } finally {
      setLoading(false);
    }
  }, [eventId, loadDashboard]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  const handleAuthenticated = async (isFirstClaim: boolean) => {
    await loadDashboard(isFirstClaim);
  };

  const handleRevealComplete = async () => {
    if (dashboard && !dashboard.me.hasRevealed) {
      await fetch(`/api/events/${eventId}/reveal`, { method: "POST" });
      await loadDashboard(false);
    }
    setShowRevealScreen(false);
  };

  const handleLogout = async () => {
    await fetch(`/api/events/${eventId}/auth`, { method: "DELETE" });
    setDashboard(null);
    setShowRevealScreen(false);
    await loadInitial();
  };

  return (
    <div className="relative min-h-dvh">
      <SnowCanvas />
      <FairyLights />

      {loading ? (
        <main className="relative z-10 flex min-h-[70dvh] flex-col items-center justify-center px-4 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-300/35 bg-amber-400/15">
            <Gift className="h-8 w-8 text-amber-200" aria-hidden="true" />
          </div>
          <p className="font-display text-xl font-bold text-amber-100">
            De Kerst-elf pakt de lijst erbij...
          </p>
        </main>
      ) : notFoundError ? (
        <main className="relative z-10 mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center px-4 text-center">
          <div className="rounded-3xl border border-amber-300/30 bg-[#0d2d23]/90 p-7 shadow-2xl">
            <span className="text-4xl" aria-hidden="true">
              🎄
            </span>
            <h1 className="font-display mt-3 text-2xl font-bold text-amber-50">
              Oeps, feestje niet gevonden
            </h1>
            <p className="mt-2 text-sm text-emerald-100/80">{notFoundError}</p>
            <p className="mt-4 inline-flex items-center gap-1.5 text-xs text-amber-200/80">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Vraag de organisator om de juiste familielink.
            </p>
          </div>
        </main>
      ) : dashboard && showRevealScreen ? (
        <GiftReveal
          myName={dashboard.me.name}
          targetName={dashboard.target.name}
          budgetEur={dashboard.event.budgetEur}
          onRevealComplete={handleRevealComplete}
        />
      ) : dashboard ? (
        <MemberDashboard
          data={dashboard}
          onRefresh={async () => {
            await loadDashboard(false);
          }}
          onReplayReveal={() => setShowRevealScreen(true)}
          onLogout={handleLogout}
        />
      ) : publicEvent ? (
        <MemberSelectFlow
          event={publicEvent}
          onAuthenticated={handleAuthenticated}
        />
      ) : null}
    </div>
  );
}
