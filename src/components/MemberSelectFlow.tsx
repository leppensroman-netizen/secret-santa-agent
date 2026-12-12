"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  Eye,
  EyeOff,
  Gift,
  Lock,
  MapPin,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import type { PublicEventInfo, PublicMemberInfo } from "@/lib/types";

interface MemberSelectFlowProps {
  event: PublicEventInfo;
  onAuthenticated: (isFirstClaim: boolean) => void;
}

export function MemberSelectFlow({
  event,
  onAuthenticated,
}: MemberSelectFlowProps) {
  const [pendingMember, setPendingMember] = useState<PublicMemberInfo | null>(
    null
  );
  const [selectedMember, setSelectedMember] = useState<PublicMemberInfo | null>(
    null
  );
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const pinInputRef = useRef<HTMLInputElement | null>(null);
  const dialogTitleId = useId();
  const pinId = useId();
  const confirmPinId = useId();
  const pinHelpId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (pendingMember) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [pendingMember]);

  useEffect(() => {
    if (selectedMember) {
      // Focus the PIN field once member confirms their identity
      window.setTimeout(() => {
        pinInputRef.current?.focus();
      }, 40);
    }
  }, [selectedMember]);

  const handleSelectName = (member: PublicMemberInfo) => {
    setError(null);
    setPin("");
    setConfirmPin("");
    setPendingMember(member);
  };

  const handleDialogClose = () => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const result = dialog.returnValue;
    dialog.returnValue = "";

    if (result === "confirm" && pendingMember) {
      setSelectedMember(pendingMember);
    }
    setPendingMember(null);
  };

  const handleSubmitPin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedMember) return;
    setError(null);

    const cleanedPin = pin.trim();
    if (!/^\d{4}$/.test(cleanedPin)) {
      setError("Vul een pincode van exact 4 cijfers in (bijv. 2412).");
      pinInputRef.current?.focus();
      return;
    }

    const mode = selectedMember.isClaimed ? "login" : "claim";
    if (mode === "claim" && confirmPin.trim() !== cleanedPin) {
      setError("De twee pincodes komen niet overeen. Typ ze even opnieuw.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/events/${event.id}/auth`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberId: selectedMember.id,
          pin: cleanedPin,
          mode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.alreadyClaimed) {
          setSelectedMember({ ...selectedMember, isClaimed: true });
        }
        setError(data.error || "Inloggen mislukt. Probeer opnieuw.");
        return;
      }
      onAuthenticated(Boolean(data.isFirstClaim));
    } catch {
      setError("Geen verbinding met de server. Probeer het nog een keer.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="relative z-10 mx-auto max-w-lg px-4 pt-6 pb-20">
      {/* Festive Event Header */}
      <header className="mb-7 text-center">
        <div className="mx-auto mb-3 inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-300/40 bg-gradient-to-b from-[#99162b] to-[#680e1c] shadow-lg shadow-black/40">
          <Gift className="h-8 w-8 text-amber-200" aria-hidden="true" />
        </div>

        <h1 className="font-display text-3xl font-bold tracking-tight text-amber-50 sm:text-4xl">
          {event.title}
        </h1>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-medium text-amber-100/90">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-1">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            Budget: €{event.budgetEur}
          </span>
          {event.eventDate && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/25 bg-emerald-950/60 px-3 py-1">
              <Calendar className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              {event.eventDate}
            </span>
          )}
          {event.location && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/25 bg-emerald-950/60 px-3 py-1">
              <MapPin className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              {event.location}
            </span>
          )}
        </div>

        {event.organizerNote && (
          <p className="mx-auto mt-4 max-w-md rounded-2xl border border-amber-300/20 bg-emerald-950/50 px-4 py-3 text-sm text-emerald-100/90">
            “{event.organizerNote}”
          </p>
        )}
      </header>

      {!selectedMember ? (
        /* Step 1: Choose your own name */
        <section
          aria-labelledby="choose-name-heading"
          className="rounded-3xl border border-amber-300/30 bg-[#0d2d23]/85 p-5 shadow-2xl backdrop-blur-md sm:p-6"
        >
          <h2
            id="choose-name-heading"
            className="font-display text-xl font-bold text-amber-100"
          >
            Wie ben jij? 🎄
          </h2>
          <p className="mt-1 text-sm text-emerald-100/80">
            Tik alleen op <strong>jouw eigen naam</strong> om je geheime lootje
            te bekijken en je verlanglijstje in te vullen.
          </p>

          <ul className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {event.members.map((member) => (
              <li key={member.id}>
                <button
                  type="button"
                  onClick={() => handleSelectName(member)}
                  className="group flex min-h-14 w-full cursor-pointer items-center justify-between rounded-2xl border border-amber-200/25 bg-[#123c30]/90 px-4 py-3 text-left transition-all hover:border-amber-300/70 hover:bg-[#174a3b] active:scale-[0.99]"
                >
                  <span className="text-base font-semibold text-amber-50">
                    {member.name}
                  </span>
                  {member.isClaimed ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/30 bg-amber-400/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-200">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      Pincode
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/30 bg-emerald-400/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200">
                      Nieuw ✨
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>

          <p className="mt-5 flex items-center justify-center gap-2 text-center text-xs text-emerald-200/70">
            <ShieldCheck className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
            <span>
              Zelfs de organisator kan niet zien wie wie heeft getrokken.
            </span>
          </p>
        </section>
      ) : (
        /* Step 2: Set or enter 4-digit PIN (single accessible numeric input) */
        <section
          aria-labelledby="pin-heading"
          className="rounded-3xl border border-amber-300/35 bg-[#0d2d23]/90 p-5 shadow-2xl backdrop-blur-md sm:p-6"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-1 text-sm font-semibold text-amber-100">
              <UserCheck className="h-4 w-4 text-amber-300" aria-hidden="true" />
              {selectedMember.name}
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedMember(null);
                setError(null);
                setPin("");
                setConfirmPin("");
              }}
              className="min-h-11 rounded-xl px-3 text-xs font-medium text-emerald-200/80 underline-offset-4 hover:text-amber-200 hover:underline"
            >
              Niet {selectedMember.name}? Terug
            </button>
          </div>

          <h2 id="pin-heading" className="font-display text-xl font-bold text-amber-50">
            {selectedMember.isClaimed
              ? "Vul je 4-cijferige pincode in"
              : "Kies een geheime pincode van 4 cijfers"}
          </h2>
          <p id={pinHelpId} className="mt-1 text-sm text-emerald-100/80">
            {selectedMember.isClaimed
              ? "Zo blijft jouw lootje veilig vergrendeld voor de rest van de familie."
              : "Met deze pincode blijft jouw lootje en verlanglijstje privé voor anderen. Onthoud hem goed!"}
          </p>

          <form onSubmit={handleSubmitPin} method="POST" className="mt-5 space-y-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor={pinId}
                  className="text-sm font-semibold text-amber-100"
                >
                  Pincode (4 cijfers) <span aria-hidden="true">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowPin((s) => !s)}
                  aria-pressed={showPin}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-amber-200/90 hover:bg-emerald-900/60"
                >
                  {showPin ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      Verberg
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      Toon cijfers
                    </>
                  )}
                </button>
              </div>
              <input
                ref={pinInputRef}
                id={pinId}
                name="pin"
                type={showPin ? "text" : "password"}
                inputMode="numeric"
                pattern="\d{4}"
                maxLength={4}
                required
                autoComplete={
                  selectedMember.isClaimed ? "current-password" : "new-password"
                }
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint={selectedMember.isClaimed ? "done" : "next"}
                aria-describedby={pinHelpId}
                aria-invalid={error ? "true" : undefined}
                value={pin}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
                  setPin(digits);
                  if (error) setError(null);
                }}
                placeholder="••••"
                className="min-h-13 w-full rounded-2xl border border-amber-300/35 bg-[#082018] px-4 py-3 text-center text-2xl tracking-[0.5em] text-amber-50 placeholder:text-emerald-200/30"
              />
            </div>

            {!selectedMember.isClaimed && (
              <div>
                <label
                  htmlFor={confirmPinId}
                  className="mb-1.5 block text-sm font-semibold text-amber-100"
                >
                  Herhaal je pincode <span aria-hidden="true">*</span>
                </label>
                <input
                  id={confirmPinId}
                  name="confirmPin"
                  type={showPin ? "text" : "password"}
                  inputMode="numeric"
                  pattern="\d{4}"
                  maxLength={4}
                  required
                  autoComplete="new-password"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="done"
                  value={confirmPin}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
                    setConfirmPin(digits);
                    if (error) setError(null);
                  }}
                  placeholder="••••"
                  className="min-h-13 w-full rounded-2xl border border-amber-300/35 bg-[#082018] px-4 py-3 text-center text-2xl tracking-[0.5em] text-amber-50 placeholder:text-emerald-200/30"
                />
              </div>
            )}

            {error && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-start gap-2 rounded-2xl border border-rose-400/40 bg-rose-950/60 px-3.5 py-3 text-sm text-rose-100"
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-rose-300"
                  aria-hidden="true"
                />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-13 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-amber-400 px-5 py-3.5 text-base font-bold text-emerald-950 shadow-lg transition-transform hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Gift className="h-5 w-5" aria-hidden="true" />
              <span>
                {submitting
                  ? "Even geduld..."
                  : selectedMember.isClaimed
                    ? "Open mijn Secret Santa"
                    : "Pincode opslaan & cadeautje openen"}
              </span>
            </button>
          </form>

          {selectedMember.isClaimed && (
            <p className="mt-4 text-center text-xs text-emerald-200/70">
              Pincode vergeten? Vraag de organisator om een blinde reset — die
              ziet daarbij jouw lootje niet.
            </p>
          )}
        </section>
      )}

      {/* Native <dialog> anti-spiek confirmation (no role="dialog" or aria-modal needed) */}
      <dialog
        ref={dialogRef}
        aria-labelledby={dialogTitleId}
        onClose={handleDialogClose}
      >
        {pendingMember && (
          <div className="p-6 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-amber-300/40 bg-amber-400/15 text-2xl">
              🎅
            </div>
            <h1
              id={dialogTitleId}
              className="font-display text-2xl font-bold text-amber-50"
            >
              Ben jij echt {pendingMember.name}?
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-emerald-100/85">
              {pendingMember.isClaimed
                ? `Alleen ${pendingMember.name} mag hier inloggen. Niet stiekem bij iemand anders spieken!`
                : `Als jij ${pendingMember.name} bent, stel je hierna je persoonlijke 4-cijferige pincode in en pak je jouw geheime cadeau uit. Niet klikken als jij iemand anders bent!`}
            </p>

            <form method="dialog" className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row">
              <button
                value="cancel"
                autoFocus
                className="min-h-12 flex-1 cursor-pointer rounded-xl border border-emerald-200/25 bg-emerald-950/70 px-4 py-3 text-sm font-semibold text-emerald-100 hover:bg-emerald-900"
              >
                Nee, terug
              </button>
              <button
                value="confirm"
                className="min-h-12 flex-1 cursor-pointer rounded-xl bg-gradient-to-r from-amber-400 to-amber-300 px-4 py-3 text-sm font-bold text-emerald-950 shadow-md hover:brightness-105"
              >
                Ja, ik ben {pendingMember.name}
              </button>
            </form>
          </div>
        )}
      </dialog>
    </main>
  );
}
