"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Bot, Loader2, Send, Stethoscope, Trash2, UserRound } from "lucide-react";
import Link from "next/link";
import { toast } from "@/lib/toast";

import { Button } from "@/components/ui/button";
// Native textarea used to avoid depending on a missing UI primitive.
import { apiRequest, getApiErrorMessage } from "@/lib/api";

type ChatRole = "user" | "assistant";
type ChatMessage = { id: string; role: ChatRole; content: string };
type RecommendedDoctor = {
  id: string;
  name: string;
  specialty: string;
  city: string | null;
  clinicAffiliation: string | null;
};
type AiChatResponse = {
  reply: string;
  suggestedDepartment: string | null;
  recommendedDoctors: RecommendedDoctor[];
  emergency: boolean;
  disclaimer: string;
};

const MAX_INPUT = 500;
const MAX_MESSAGES = 10;

const STARTER: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Hi. I can help you describe symptoms in general terms and point you to an appropriate department or a verified CareSync specialist. I can't diagnose conditions or prescribe medication. What would you like help with?",
};

function makeId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function AiChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([STARTER]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedInput, setLastFailedInput] = useState<string | null>(null);
  const [suggestedDepartment, setSuggestedDepartment] = useState<string | null>(null);
  const [recommendedDoctors, setRecommendedDoctors] = useState<RecommendedDoctor[]>([]);
  const [emergency, setEmergency] = useState(false);
  const [disclaimer, setDisclaimer] = useState(
    "This assistant provides general health information only. It does not provide a medical diagnosis, does not prescribe medication, and does not replace a qualified healthcare professional.",
  );
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, loading]);

  async function sendMessage(content: string, isRetry = false) {
    const trimmed = content.trim();
    if (!trimmed || loading) return;
    if (trimmed.length > MAX_INPUT) {
      setError(`Message must be ${MAX_INPUT} characters or fewer.`);
      return;
    }

    const userMessage: ChatMessage = { id: makeId(), role: "user", content: trimmed };
    const nextMessages = isRetry ? messages : [...messages, userMessage];
    if (!isRetry) setMessages(nextMessages);
    setInput("");
    setError(null);
    setLoading(true);

    const payloadMessages = nextMessages
      .filter((m) => m.id !== "welcome")
      .slice(-MAX_MESSAGES)
      .map((m) => ({ role: m.role, content: m.content }));

    try {
      const result = await apiRequest<AiChatResponse>("/api/ai/chat", {
        method: "POST",
        body: JSON.stringify({ messages: payloadMessages }),
      });
      setMessages((prev) => [...prev, { id: makeId(), role: "assistant", content: result.reply }]);
      setSuggestedDepartment(result.suggestedDepartment);
      setRecommendedDoctors(result.recommendedDoctors);
      setEmergency(result.emergency);
      setDisclaimer(result.disclaimer || disclaimer);
      setLastFailedInput(null);
    } catch (e) {
      const message = getApiErrorMessage(e, "The assistant could not respond. Please try again.");
      setError(message);
      setLastFailedInput(trimmed);
      if (!isRetry) {
        // keep the user message in history so they can retry without retyping
      }
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void sendMessage(input);
  }

  function handleRetry() {
    if (lastFailedInput) void sendMessage(lastFailedInput, true);
  }

  function handleClear() {
    setMessages([STARTER]);
    setInput("");
    setError(null);
    setLastFailedInput(null);
    setSuggestedDepartment(null);
    setRecommendedDoctors([]);
    setEmergency(false);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <div className="rounded-[2rem] border border-border bg-card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <Bot className="size-5 text-primary" aria-hidden="true" />
            <h2 className="font-heading text-xl tracking-[-0.02em] text-foreground">Chat</h2>
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={handleClear} disabled={loading}>
            <Trash2 className="size-4" aria-hidden="true" />
            Clear
          </Button>
        </div>

        <div className="mt-4 space-y-4 overflow-y-auto pr-1" style={{ maxHeight: "28rem" }} aria-live="polite">
          {messages.map((message) => (
            <div key={message.id} className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}>
              {message.role === "assistant" ? (
                <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-primary">
                  <Bot className="size-4" aria-hidden="true" />
                </div>
              ) : null}
              <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-6 ${message.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted/60 text-foreground"}`}>
                <p className="whitespace-pre-wrap">{message.content}</p>
              </div>
              {message.role === "user" ? (
                <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <UserRound className="size-4" aria-hidden="true" />
                </div>
              ) : null}
            </div>
          ))}
          {loading ? (
            <div className="flex gap-3">
              <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-primary">
                <Bot className="size-4" aria-hidden="true" />
              </div>
              <div className="rounded-2xl bg-muted/60 px-4 py-3 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-2"><Loader2 className="size-4 animate-spin" aria-hidden="true" />Thinking...</span>
              </div>
            </div>
          ) : null}
          <div ref={endRef} />
        </div>

        {error ? (
          <div className="mt-4 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <p>{error}</p>
            {lastFailedInput ? (
              <Button type="button" variant="outline" size="sm" className="mt-3" onClick={handleRetry} disabled={loading}>
                Try again
              </Button>
            ) : null}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-4 border-t border-border pt-4">
          <label htmlFor="ai-message" className="text-sm font-medium text-foreground">Your message</label>
          <textarea
            id="ai-message"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Example: I have had a mild headache and fever for two days. Which department should I consider?"
            className="mt-2 min-h-28 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
            maxLength={MAX_INPUT}
            disabled={loading}
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">{input.length}/{MAX_INPUT}</p>
            <Button type="submit" disabled={loading || !input.trim()}>
              {loading ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
              Send
            </Button>
          </div>
        </form>
      </div>

      <div className="space-y-6">
        <div className="rounded-[2rem] border border-amber-500/30 bg-amber-500/10 p-5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-800 dark:text-amber-300" aria-hidden="true" />
            <div>
              <h2 className="font-semibold text-foreground">Important safety notice</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{disclaimer}</p>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">If symptoms are severe or suddenly worse, seek emergency care immediately.</p>
            </div>
          </div>
        </div>

        {emergency ? (
          <div className="rounded-[2rem] border border-destructive/30 bg-destructive/10 p-5">
            <p className="font-semibold text-destructive">Possible emergency</p>
            <p className="mt-2 text-sm leading-6 text-foreground">This conversation may involve urgent symptoms. Contact local emergency services or go to the nearest emergency department now.</p>
          </div>
        ) : null}

        <div className="rounded-[2rem] border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <Stethoscope className="size-5 text-primary" aria-hidden="true" />
            <h2 className="font-heading text-xl tracking-[-0.02em] text-foreground">Suggested next step</h2>
          </div>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            {suggestedDepartment ? (
              <>Suggested department: <span className="font-medium text-foreground">{suggestedDepartment}</span></>
            ) : (
              "A department suggestion will appear here when the assistant has enough information."
            )}
          </p>

          <div className="mt-5">
            <p className="text-sm font-medium text-foreground">Verified specialists on CareSync</p>
            {recommendedDoctors.length === 0 ? (
              <p className="mt-2 text-sm leading-6 text-muted-foreground">No matching specialist cards yet. You can still use the suggestion above to find the right doctor.</p>
            ) : (
              <div className="mt-3 grid gap-3">
                {recommendedDoctors.map((doctor) => (
                  <article key={doctor.id} className="rounded-2xl border border-border bg-background/60 p-4">
                    <p className="font-semibold text-foreground">{doctor.name}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{doctor.specialty}{doctor.city ? ` · ${doctor.city}` : ""}</p>
                    {doctor.clinicAffiliation ? <p className="mt-1 text-xs text-muted-foreground">{doctor.clinicAffiliation}</p> : null}
                    <Button asChild size="sm" className="mt-3">
                      <Link href={`/doctors/${encodeURIComponent(doctor.id)}`}>View doctor</Link>
                    </Button>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
