"use client";

import { useId, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Gift,
  Heart,
  LogOut,
  MessageCircleQuestion,
  Pencil,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import type {
  ElfGiftSuggestion,
  ElfResponse,
  ElfWishlistIdea,
} from "@/lib/elf";
import type {
  AnonymousQuestion,
  MemberDashboardData,
  WishlistItem,
} from "@/lib/types";

interface MemberDashboardProps {
  data: MemberDashboardData;
  onRefresh: () => Promise<void>;
  onReplayReveal: () => void;
  onLogout: () => Promise<void>;
}

export function MemberDashboard({
  data,
  onRefresh,
  onReplayReveal,
  onLogout,
}: MemberDashboardProps) {
  const [activeTab, setActiveTab] = useState<"lootje" | "verlanglijstje">(
    "lootje"
  );
  const [hideTargetName, setHideTargetName] = useState(false);

  // Wishlist form state
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [wishTitle, setWishTitle] = useState("");
  const [wishUrl, setWishUrl] = useState("");
  const [wishPrice, setWishPrice] = useState("");
  const [wishNote, setWishNote] = useState("");
  const [wishFormKey, setWishFormKey] = useState(0);
  const [wishSaving, setWishSaving] = useState(false);
  const [wishFeedback, setWishFeedback] = useState<string | null>(null);

  // Anonymous Elf Q&A state (buyer -> target)
  const [newQuestion, setNewQuestion] = useState("");
  const [askingQuestion, setAskingQuestion] = useState(false);
  const [questionFeedback, setQuestionFeedback] = useState<string | null>(null);

  // Answering incoming Elf questions (target inbox)
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [answeringId, setAnsweringId] = useState<string | null>(null);

  // AI Kerst-elf gift ideas (Tab 1)
  const [buyerHint, setBuyerHint] = useState("");
  const [loadingGiftElf, setLoadingGiftElf] = useState(false);
  const [giftElfResult, setGiftElfResult] =
    useState<ElfResponse<ElfGiftSuggestion> | null>(null);

  // AI Kerst-elf wishlist help (Tab 2)
  const [showWishlistElf, setShowWishlistElf] = useState(false);
  const [myInterests, setMyInterests] = useState("");
  const [loadingWishlistElf, setLoadingWishlistElf] = useState(false);
  const [wishlistElfResult, setWishlistElfResult] =
    useState<ElfResponse<ElfWishlistIdea> | null>(null);
  const [addedIdeaTitles, setAddedIdeaTitles] = useState<Set<string>>(
    () => new Set()
  );

  const wishTitleId = useId();
  const wishPriceId = useId();
  const wishUrlId = useId();
  const wishNoteId = useId();
  const questionInputId = useId();
  const hintInputId = useId();
  const interestsInputId = useId();

  const unansweredCount = data.me.incomingQuestions.filter(
    (q) => !q.answer
  ).length;

  const resetWishForm = () => {
    setEditingItemId(null);
    setWishTitle("");
    setWishUrl("");
    setWishPrice("");
    setWishNote("");
    setWishFormKey((k) => k + 1);
  };

  const handleSaveWishlistItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wishTitle.trim()) return;
    setWishSaving(true);
    setWishFeedback(null);

    const parsedPrice = wishPrice.trim()
      ? Number(wishPrice.replace(",", "."))
      : undefined;

    try {
      const res = await fetch(`/api/events/${data.event.id}/wishlist`, {
        method: editingItemId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingItemId ? { itemId: editingItemId } : {}),
          title: wishTitle.trim(),
          url: wishUrl.trim() || undefined,
          priceEur:
            parsedPrice !== undefined && !Number.isNaN(parsedPrice)
              ? parsedPrice
              : undefined,
          note: wishNote.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setWishFeedback(json.error || "Opslaan mislukt.");
        return;
      }
      resetWishForm();
      setWishFeedback(
        editingItemId
          ? "Wens bijgewerkt! ✨"
          : "Toegevoegd aan je verlanglijstje! ✨"
      );
      await onRefresh();
    } catch {
      setWishFeedback("Geen verbinding. Probeer opnieuw.");
    } finally {
      setWishSaving(false);
    }
  };

  const handleStartEdit = (item: WishlistItem) => {
    setEditingItemId(item.id);
    setWishTitle(item.title);
    setWishUrl(item.url ?? "");
    setWishPrice(item.priceEur !== undefined ? String(item.priceEur) : "");
    setWishNote(item.note ?? "");
    setWishFeedback(null);
  };

  const handleDeleteWishlistItem = async (itemId: string) => {
    await fetch(`/api/events/${data.event.id}/wishlist`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId }),
    });
    if (editingItemId === itemId) resetWishForm();
    await onRefresh();
  };

  const handleAskAnonymousQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newQuestion.trim().length < 3) return;
    setAskingQuestion(true);
    setQuestionFeedback(null);

    try {
      const res = await fetch(`/api/events/${data.event.id}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: newQuestion.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setQuestionFeedback(json.error || "Kon vraag niet versturen.");
        return;
      }
      setNewQuestion("");
      setQuestionFeedback(
        `Verstuurd! De Kerst-elf bezorgt je vraag anoniem bij ${data.target.name}.`
      );
      await onRefresh();
    } finally {
      setAskingQuestion(false);
    }
  };

  const handleAnswerQuestion = async (q: AnonymousQuestion) => {
    const draft = (answerDrafts[q.id] ?? "").trim();
    if (!draft) return;
    setAnsweringId(q.id);
    try {
      const res = await fetch(`/api/events/${data.event.id}/questions`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: q.id, answer: draft }),
      });
      if (res.ok) {
        setAnswerDrafts((prev) => {
          const copy = { ...prev };
          delete copy[q.id];
          return copy;
        });
        await onRefresh();
      }
    } finally {
      setAnsweringId(null);
    }
  };

  const handleAskGiftElf = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingGiftElf(true);
    try {
      const res = await fetch(`/api/events/${data.event.id}/elf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "gift_ideas",
          hint: buyerHint.trim() || undefined,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as ElfResponse<ElfGiftSuggestion>;
        setGiftElfResult(json);
      }
    } finally {
      setLoadingGiftElf(false);
    }
  };

  const handleAskWishlistElf = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingWishlistElf(true);
    try {
      const res = await fetch(`/api/events/${data.event.id}/elf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "wishlist_help",
          interests: myInterests.trim() || undefined,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as ElfResponse<ElfWishlistIdea>;
        setWishlistElfResult(json);
      }
    } finally {
      setLoadingWishlistElf(false);
    }
  };

  const handleQuickAddElfIdea = async (idea: ElfWishlistIdea) => {
    const res = await fetch(`/api/events/${data.event.id}/wishlist`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: idea.title,
        priceEur: idea.estimatedPriceEur,
        note: idea.note,
      }),
    });
    if (res.ok) {
      setAddedIdeaTitles((prev) => new Set(prev).add(idea.title));
      setWishFeedback(`"${idea.title}" staat op je verlanglijstje! ✨`);
      await onRefresh();
    }
  };

  return (
    <main className="relative z-10 mx-auto max-w-2xl px-4 pt-4 pb-24">
      {/* Top Bar */}
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/25 bg-[#0b271e]/85 px-4 py-3 backdrop-blur-md">
        <div>
          <p className="text-xs font-medium text-amber-200/80">
            {data.event.title} · Budget €{data.event.budgetEur}
          </p>
          <p className="font-display text-lg font-bold text-amber-50">
            Welkom, {data.me.name} 🎄
          </p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-200/20 bg-emerald-950/70 px-3.5 py-2 text-xs font-semibold text-emerald-100/90 hover:border-amber-300/40 hover:text-amber-100"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Ander familielid</span>
        </button>
      </header>

      {/* Incoming Elf Question Alert if on Tab 1 */}
      {unansweredCount > 0 && activeTab === "lootje" && (
        <button
          type="button"
          onClick={() => setActiveTab("verlanglijstje")}
          className="mb-5 flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-amber-300/60 bg-gradient-to-r from-[#8b1a2b]/90 to-[#6d1220]/90 px-4 py-3.5 text-left shadow-lg transition-transform hover:scale-[1.01]"
        >
          <div className="flex items-center gap-3">
            <span className="text-2xl" aria-hidden="true">
              🧝
            </span>
            <div>
              <p className="text-sm font-bold text-amber-100">
                De Kerst-elf heeft {unansweredCount === 1 ? "een geheime vraag" : `${unansweredCount} geheime vragen`} voor jou!
              </p>
              <p className="text-xs text-amber-100/80">
                Tik hier om anoniem te antwoorden aan degene die jou getrokken heeft.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-amber-300 px-2.5 py-1 text-xs font-bold text-emerald-950">
            Bekijk
          </span>
        </button>
      )}

      {/* Mobile-first 2-tab switcher */}
      <div
        role="tablist"
        aria-label="Secret Santa secties"
        className="mb-6 grid grid-cols-2 gap-2 rounded-2xl border border-amber-300/25 bg-[#0a231b]/90 p-1.5 backdrop-blur-md"
      >
        <button
          role="tab"
          id="tab-lootje"
          aria-selected={activeTab === "lootje"}
          aria-controls="panel-lootje"
          type="button"
          onClick={() => setActiveTab("lootje")}
          className={`flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-bold transition-all ${
            activeTab === "lootje"
              ? "bg-gradient-to-r from-amber-400 to-amber-300 text-emerald-950 shadow-md"
              : "text-emerald-100/85 hover:bg-emerald-900/50"
          }`}
        >
          <Gift className="h-4 w-4" aria-hidden="true" />
          <span>Mijn Lootje</span>
        </button>

        <button
          role="tab"
          id="tab-verlanglijstje"
          aria-selected={activeTab === "verlanglijstje"}
          aria-controls="panel-verlanglijstje"
          type="button"
          onClick={() => setActiveTab("verlanglijstje")}
          className={`relative flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-bold transition-all ${
            activeTab === "verlanglijstje"
              ? "bg-gradient-to-r from-amber-400 to-amber-300 text-emerald-950 shadow-md"
              : "text-emerald-100/85 hover:bg-emerald-900/50"
          }`}
        >
          <Heart className="h-4 w-4" aria-hidden="true" />
          <span>Mijn Lijstje ({data.me.wishlist.length})</span>
          {unansweredCount > 0 && (
            <span
              aria-label={`${unansweredCount} onbeantwoorde vragen`}
              className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[11px] font-bold text-white"
            >
              {unansweredCount}
            </span>
          )}
        </button>
      </div>

      {/* TAB 1: MIJN LOOTJE */}
      <div
        role="tabpanel"
        id="panel-lootje"
        aria-labelledby="tab-lootje"
        hidden={activeTab !== "lootje"}
        className="space-y-6"
      >
        {/* Drawn Person Card with Anti-Shoulder-Surfing Hide Toggle */}
        <section className="relative overflow-hidden rounded-3xl border border-amber-300/50 bg-gradient-to-br from-[#164436] via-[#103227] to-[#0b231b] p-6 shadow-2xl">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold tracking-wider text-amber-200/85 uppercase">
                Jouw geheime lootje
              </p>
              <h1 className="font-display mt-1 text-3xl font-bold text-amber-50 sm:text-4xl">
                {hideTargetName ? "••••••••" : data.target.name}
              </h1>
              <p className="mt-1 text-xs text-emerald-100/75">
                Richtbudget: <strong className="text-amber-200">€{data.event.budgetEur}</strong>
                {data.event.eventDate ? ` · ${data.event.eventDate}` : ""}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setHideTargetName((h) => !h)}
                aria-pressed={hideTargetName}
                className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-amber-300/30 bg-emerald-950/60 px-3 py-2 text-xs font-semibold text-amber-100 hover:border-amber-300/60"
              >
                {hideTargetName ? (
                  <>
                    <Eye className="h-4 w-4" aria-hidden="true" />
                    <span>Toon naam</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                    <span>Verberg</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onReplayReveal}
                title="Bekijk de uitpak-animatie nog een keer"
                aria-label="Bekijk de uitpak-animatie nog een keer"
                className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border border-amber-300/30 bg-emerald-950/60 text-amber-200 hover:border-amber-300/60"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        {/* Target's Live Wishlist */}
        <section className="rounded-3xl border border-amber-200/25 bg-[#fcf7eb] p-5 text-stone-900 shadow-xl sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-emerald-950">
              Verlanglijstje van {hideTargetName ? "je lootje" : data.target.name}
            </h2>
            <span className="rounded-full bg-emerald-900/10 px-3 py-1 text-xs font-semibold text-emerald-900">
              {data.target.wishlist.length}{" "}
              {data.target.wishlist.length === 1 ? "wens" : "wensen"}
            </span>
          </div>

          {data.target.wishlist.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-amber-700/30 bg-amber-50/70 p-5 text-center">
              <p className="text-sm font-semibold text-stone-800">
                Nog geen wensen ingevuld!
              </p>
              <p className="mt-1 text-xs text-stone-600">
                Kom later nog eens terug (dit wordt live bijgewerkt), stel
                hieronder anoniem een vraag via de Kerst-elf, of vraag Pip om
                €{data.event.budgetEur}-cadeautips!
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {data.target.wishlist.map((item) => (
                <li
                  key={item.id}
                  className="rounded-2xl border border-amber-900/15 bg-white p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="text-base font-bold text-stone-900">
                      {item.title}
                    </h3>
                    {item.priceEur !== undefined && (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                        ~€{item.priceEur}
                      </span>
                    )}
                  </div>
                  {item.note && (
                    <p className="mt-1.5 text-sm text-stone-600">{item.note}</p>
                  )}
                  {item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2.5 inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-emerald-800 underline decoration-emerald-600/40 underline-offset-4 hover:text-emerald-950"
                    >
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      <span>Bekijk link / webshop</span>
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Anonymous Questions via Kerst-elf */}
        <section className="rounded-3xl border border-amber-300/30 bg-[#0d2d23]/85 p-5 shadow-xl backdrop-blur-md sm:p-6">
          <div className="mb-3 flex items-center gap-2.5">
            <MessageCircleQuestion
              className="h-5 w-5 text-amber-300"
              aria-hidden="true"
            />
            <h2 className="font-display text-xl font-bold text-amber-50">
              Stel anoniem een vraag via de Kerst-elf
            </h2>
          </div>
          <p className="text-sm text-emerald-100/80">
            Twijfel je over een maat, kleur of smaak? Stuur een anonieme vraag —
            de Kerst-elf bezorgt hem bij{" "}
            <strong>{hideTargetName ? "je lootje" : data.target.name}</strong>{" "}
            zonder ooit te verklappen wie jij bent.
          </p>

          <form
            onSubmit={handleAskAnonymousQuestion}
            method="POST"
            className="mt-4 space-y-3"
          >
            <label htmlFor={questionInputId} className="visually-hidden">
              Jouw anonieme vraag
            </label>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <input
                id={questionInputId}
                name="question"
                type="text"
                maxLength={280}
                value={newQuestion}
                onChange={(e) => setNewQuestion(e.target.value)}
                placeholder="Bijv. Welke maat trui draag je of welke geur vind je lekker?"
                className="min-h-12 flex-1 rounded-xl border border-amber-300/30 bg-[#071f17] px-3.5 py-2.5 text-sm text-amber-50 placeholder:text-emerald-200/45"
              />
              <button
                type="submit"
                disabled={askingQuestion || newQuestion.trim().length < 3}
                className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-300 px-4 py-2.5 text-sm font-bold text-emerald-950 transition-colors hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>{askingQuestion ? "Versturen..." : "Stuur anoniem"}</span>
              </button>
            </div>
            {questionFeedback && (
              <p
                role="status"
                aria-live="polite"
                className="text-xs font-medium text-amber-200"
              >
                {questionFeedback}
              </p>
            )}
          </form>

          {data.target.questionsAsked.length > 0 && (
            <ul className="mt-5 space-y-3">
              {data.target.questionsAsked.map((q) => (
                <li
                  key={q.id}
                  className="rounded-2xl border border-emerald-200/15 bg-[#082018]/80 p-4"
                >
                  <p className="text-xs font-semibold text-amber-200/80">
                    Jouw anonieme vraag:
                  </p>
                  <p className="mt-0.5 text-sm text-amber-50">{q.question}</p>
                  {q.answer ? (
                    <div className="mt-3 rounded-xl border border-emerald-400/25 bg-emerald-950/80 p-3">
                      <p className="text-xs font-semibold text-emerald-300">
                        Antwoord van {hideTargetName ? "je lootje" : data.target.name}:
                      </p>
                      <p className="mt-0.5 text-sm text-emerald-50">
                        “{q.answer}”
                      </p>
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-emerald-200/60 italic">
                      ⏳ Wacht op antwoord via de Kerst-elf...
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* AI Kerst-elf €50 Gift Ideas */}
        <section className="rounded-3xl border border-amber-300/35 bg-gradient-to-b from-[#173a2f]/95 to-[#0d271f]/95 p-5 shadow-xl sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl" aria-hidden="true">
              🧝
            </span>
            <div>
              <h2 className="font-display text-xl font-bold text-amber-100">
                Pip de AI Kerst-elf · €{data.event.budgetEur} Cadeautips
              </h2>
              <p className="text-xs text-emerald-100/75">
                Krijg originele cadeau-ideeën op maat van het verlanglijstje (of
                geef zelf een extra hint!).
              </p>
            </div>
          </div>

          <form onSubmit={handleAskGiftElf} method="POST" className="mt-4 space-y-3">
            <div>
              <label
                htmlFor={hintInputId}
                className="mb-1 block text-xs font-semibold text-amber-100/90"
              >
                Optionele extra hint (bv. hobby&apos;s, smaak of stijl)
              </label>
              <input
                id={hintInputId}
                name="hint"
                type="text"
                maxLength={250}
                value={buyerHint}
                onChange={(e) => setBuyerHint(e.target.value)}
                placeholder="Bijv. houdt van Italiaans koken, wandelen en goeie koffie"
                className="min-h-12 w-full rounded-xl border border-amber-300/30 bg-[#071f17] px-3.5 py-2.5 text-sm text-amber-50 placeholder:text-emerald-200/45"
              />
            </div>

            <button
              type="submit"
              disabled={loadingGiftElf}
              className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#a61c32] to-[#8b1a2b] px-4 py-3 text-sm font-bold text-amber-50 shadow-md ring-1 ring-amber-300/40 transition-transform hover:scale-[1.01] disabled:opacity-60"
            >
              <Wand2 className="h-4 w-4 text-amber-200" aria-hidden="true" />
              <span>
                {loadingGiftElf
                  ? "Pip denkt na in de werkplaats..."
                  : `Vraag Pip om €${data.event.budgetEur}-cadeautips`}
              </span>
            </button>
          </form>

          {giftElfResult && (
            <div className="mt-5 space-y-3" role="status" aria-live="polite">
              <p className="rounded-2xl border border-amber-300/25 bg-[#082018]/80 p-3.5 text-sm text-amber-100">
                🧝 {giftElfResult.elfGreeting}
              </p>

              <div className="grid gap-3">
                {giftElfResult.suggestions.map((s, idx) => (
                  <article
                    key={idx}
                    className="rounded-2xl border border-amber-200/20 bg-[#fcf7eb] p-4 text-stone-900"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="min-w-0 flex-1 text-base font-bold text-emerald-950">
                        {s.title}
                      </h3>
                      <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                        ~€{s.estimatedPriceEur}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-stone-700">{s.why}</p>
                    <p className="mt-2 rounded-lg bg-emerald-950/5 px-3 py-2 text-xs font-medium text-emerald-900">
                      💡 <strong>Elf-tip:</strong> {s.tip}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* TAB 2: MIJN VERLANGLIJSTJE */}
      <div
        role="tabpanel"
        id="panel-verlanglijstje"
        aria-labelledby="tab-verlanglijstje"
        hidden={activeTab !== "verlanglijstje"}
        className="space-y-6"
      >
        {/* Incoming Anonymous Questions from My Secret Santa */}
        {data.me.incomingQuestions.length > 0 && (
          <section className="rounded-3xl border border-amber-300/50 bg-gradient-to-b from-[#7f1627]/90 to-[#590d1a]/90 p-5 shadow-xl sm:p-6">
            <div className="mb-3 flex items-center gap-2.5">
              <span className="text-2xl" aria-hidden="true">
                🧝✉️
              </span>
              <div>
                <h2 className="font-display text-xl font-bold text-amber-50">
                  Geheime post van de Kerst-elf!
                </h2>
                <p className="text-xs text-amber-100/80">
                  Degene die jou heeft getrokken vroeg anoniem iets via de elf:
                </p>
              </div>
            </div>

            <ul className="space-y-3">
              {data.me.incomingQuestions.map((q) => (
                <li
                  key={q.id}
                  className="rounded-2xl border border-amber-200/30 bg-[#2a0910]/65 p-4"
                >
                  <p className="text-sm font-semibold text-amber-50">
                    “{q.question}”
                  </p>

                  {q.answer ? (
                    <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-emerald-950/60 px-3 py-2 text-xs text-emerald-100">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300"
                        aria-hidden="true"
                      />
                      <span>
                        <strong>Jouw antwoord:</strong> {q.answer}
                      </span>
                    </div>
                  ) : (
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                      <label htmlFor={`ans-${q.id}`} className="visually-hidden">
                        Antwoord op vraag: {q.question}
                      </label>
                      <input
                        id={`ans-${q.id}`}
                        type="text"
                        maxLength={350}
                        value={answerDrafts[q.id] ?? ""}
                        onChange={(e) =>
                          setAnswerDrafts((prev) => ({
                            ...prev,
                            [q.id]: e.target.value,
                          }))
                        }
                        placeholder="Typ je antwoord..."
                        className="min-h-11 flex-1 rounded-xl border border-amber-200/35 bg-black/30 px-3 py-2 text-sm text-amber-50 placeholder:text-amber-100/45"
                      />
                      <button
                        type="button"
                        disabled={
                          answeringId === q.id ||
                          !(answerDrafts[q.id] ?? "").trim()
                        }
                        onClick={() => handleAnswerQuestion(q)}
                        className="min-h-11 cursor-pointer rounded-xl bg-amber-300 px-4 py-2 text-sm font-bold text-emerald-950 hover:bg-amber-200 disabled:opacity-50"
                      >
                        {answeringId === q.id ? "Opslaan..." : "Verstuur antwoord"}
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Add / Edit Wishlist Item Card */}
        <section className="rounded-3xl border border-amber-300/30 bg-[#0d2d23]/90 p-5 shadow-xl backdrop-blur-md sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-amber-50">
                {editingItemId
                  ? "Wens bewerken"
                  : "Zet iets op je verlanglijstje"}
              </h2>
              <p className="text-xs text-emerald-100/75">
                Richtbudget is €{data.event.budgetEur}. Alleen degene die jou
                heeft getrokken ziet dit lijstje!
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowWishlistElf((s) => !s)}
              aria-expanded={showWishlistElf}
              className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-amber-300/40 bg-amber-400/15 px-3 py-2 text-xs font-bold text-amber-200 hover:bg-amber-400/25"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Geen inspiratie?</span>
            </button>
          </div>

          {/* Optional AI Kerst-elf Wishlist Inspiration Drawer */}
          {showWishlistElf && (
            <div className="mb-5 rounded-2xl border border-amber-300/35 bg-[#082018] p-4">
              <p className="text-sm font-bold text-amber-200">
                🧝 Pip helpt je met verlanglijstje-ideeën rond €{data.event.budgetEur}!
              </p>
              <form
                onSubmit={handleAskWishlistElf}
                method="POST"
                className="mt-3 flex flex-col gap-2 sm:flex-row"
              >
                <label htmlFor={interestsInputId} className="visually-hidden">
                  Jouw interesses of stijl
                </label>
                <input
                  id={interestsInputId}
                  type="text"
                  maxLength={250}
                  value={myInterests}
                  onChange={(e) => setMyInterests(e.target.value)}
                  placeholder="Waar word jij blij van? (bijv. lezen, sport, koken, interieur)"
                  className="min-h-11 flex-1 rounded-xl border border-amber-300/30 bg-[#0d2d23] px-3 py-2 text-sm text-amber-50 placeholder:text-emerald-200/45"
                />
                <button
                  type="submit"
                  disabled={loadingWishlistElf}
                  className="min-h-11 cursor-pointer rounded-xl bg-amber-300 px-4 py-2 text-sm font-bold text-emerald-950 hover:bg-amber-200 disabled:opacity-60"
                >
                  {loadingWishlistElf ? "Even denken..." : "Geef ideeën"}
                </button>
              </form>

              {wishlistElfResult && (
                <div className="mt-4 space-y-2.5">
                  <p className="text-xs text-amber-100/90">
                    {wishlistElfResult.elfGreeting}
                  </p>
                  {wishlistElfResult.suggestions.map((idea, i) => {
                    const alreadyAdded = addedIdeaTitles.has(idea.title);
                    return (
                      <div
                        key={i}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200/15 bg-[#103429] p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-amber-50">
                            {idea.title}{" "}
                            <span className="text-xs font-normal text-amber-200">
                              (~€{idea.estimatedPriceEur})
                            </span>
                          </p>
                          <p className="text-xs text-emerald-100/75">
                            {idea.note}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={alreadyAdded}
                          onClick={() => handleQuickAddElfIdea(idea)}
                          className="inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-lg bg-amber-300 px-3 py-1.5 text-xs font-bold text-emerald-950 hover:bg-amber-200 disabled:bg-emerald-700 disabled:text-emerald-100"
                        >
                          {alreadyAdded ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Toegevoegd
                            </>
                          ) : (
                            <>
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              Zet op lijstje
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Main Wishlist Form */}
          <form key={wishFormKey} onSubmit={handleSaveWishlistItem} method="POST" className="space-y-3.5">
            <div>
              <label
                htmlFor={wishTitleId}
                className="mb-1 block text-sm font-semibold text-amber-100"
              >
                Wat wens je? <span aria-hidden="true">*</span>
              </label>
              <input
                id={wishTitleId}
                name="title"
                type="text"
                required
                maxLength={120}
                value={wishTitle}
                onChange={(e) => setWishTitle(e.target.value)}
                placeholder="Bijv. Kookboek Ottolenghi, warme wollen sjaal of Lego bloemen"
                className="min-h-12 w-full rounded-xl border border-amber-300/30 bg-[#071f17] px-3.5 py-2.5 text-sm text-amber-50 placeholder:text-emerald-200/45"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor={wishPriceId}
                  className="mb-1 block text-xs font-semibold text-amber-100/90"
                >
                  Richtprijs in € (optioneel)
                </label>
                <input
                  id={wishPriceId}
                  name="priceEur"
                  type="text"
                  inputMode="decimal"
                  value={wishPrice}
                  onChange={(e) =>
                    setWishPrice(e.target.value.replace(/[^0-9.,]/g, ""))
                  }
                  placeholder="Bijv. 35"
                  className="min-h-12 w-full rounded-xl border border-amber-300/30 bg-[#071f17] px-3.5 py-2.5 text-sm text-amber-50 placeholder:text-emerald-200/45"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor={wishUrlId}
                  className="mb-1 block text-xs font-semibold text-amber-100/90"
                >
                  Webshoplink (optioneel)
                </label>
                <input
                  id={wishUrlId}
                  name="url"
                  type="url"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={wishUrl}
                  onChange={(e) => setWishUrl(e.target.value)}
                  placeholder="https://www.bol.com/..."
                  className="min-h-12 w-full rounded-xl border border-amber-300/30 bg-[#071f17] px-3.5 py-2.5 text-sm text-amber-50 placeholder:text-emerald-200/45"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor={wishNoteId}
                className="mb-1 block text-xs font-semibold text-amber-100/90"
              >
                Opmerking: maat, kleur of voorkeur (optioneel)
              </label>
              <input
                id={wishNoteId}
                name="note"
                type="text"
                maxLength={300}
                value={wishNote}
                onChange={(e) => setWishNote(e.target.value)}
                placeholder="Bijv. Maat M, liefst in donkergroen of beige"
                className="min-h-12 w-full rounded-xl border border-amber-300/30 bg-[#071f17] px-3.5 py-2.5 text-sm text-amber-50 placeholder:text-emerald-200/45"
              />
            </div>

            {wishFeedback && (
              <p
                role="status"
                aria-live="polite"
                className="text-xs font-semibold text-amber-200"
              >
                {wishFeedback}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={wishSaving}
                className="inline-flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-300 px-5 py-3 text-sm font-bold text-emerald-950 shadow-md hover:brightness-105 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>
                  {wishSaving
                    ? "Opslaan..."
                    : editingItemId
                      ? "Wijziging opslaan"
                      : "Toevoegen aan verlanglijstje"}
                </span>
              </button>

              {editingItemId && (
                <button
                  type="button"
                  onClick={resetWishForm}
                  className="min-h-12 cursor-pointer rounded-xl border border-emerald-200/25 px-4 py-3 text-sm font-semibold text-emerald-100 hover:bg-emerald-900"
                >
                  Annuleren
                </button>
              )}
            </div>
          </form>
        </section>

        {/* My Current Wishlist Items */}
        <section className="rounded-3xl border border-amber-200/25 bg-[#fcf7eb] p-5 text-stone-900 shadow-xl sm:p-6">
          <h2 className="font-display mb-4 text-xl font-bold text-emerald-950">
            Jouw verlanglijstje ({data.me.wishlist.length})
          </h2>

          {data.me.wishlist.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-amber-700/30 bg-amber-50/70 p-5 text-center text-sm text-stone-600">
              Je hebt nog geen cadeaus op je lijstje staan. Voeg er hierboven
              een paar toe zodat jouw Secret Santa blij verrast kan shoppen! 🎁
            </p>
          ) : (
            <ul className="space-y-3">
              {data.me.wishlist.map((item) => (
                <li
                  key={item.id}
                  className="rounded-2xl border border-amber-900/15 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-stone-900">
                          {item.title}
                        </h3>
                        {item.priceEur !== undefined && (
                          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                            ~€{item.priceEur}
                          </span>
                        )}
                      </div>
                      {item.note && (
                        <p className="mt-1 text-sm text-stone-600">
                          {item.note}
                        </p>
                      )}
                      {item.url && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 underline underline-offset-2"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Link openen</span>
                        </a>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(item)}
                        aria-label={`Bewerk ${item.title}`}
                        className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-xl text-stone-600 hover:bg-amber-100 hover:text-stone-900"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteWishlistItem(item.id)}
                        aria-label={`Verwijder ${item.title}`}
                        className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-xl text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
