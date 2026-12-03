"use client";

import { useEffect, useState } from "react";
import { Sparkles, ShieldCheck } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { VINSCODE_AI_BASE_URL, VINSCODE_AI_PROFILE } from "@/config/ai-models";

// Vins Code: AI is built in. No providers to pick and no API keys in the browser;
// requests go through the Vins Code backend with the user's login.
type Quota = { dailyLimit: number; left: number };

export default function AISettingsPage() {
  const [quota, setQuota] = useState<Quota | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch(`${VINSCODE_AI_BASE_URL}/quota`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const reason = typeof data?.error === "string" ? data.error : data?.error?.message;
          throw new Error(reason || `The AI service answered ${res.status}.`);
        }
        if (!cancelled) setQuota(data as Quota);
      })
      .catch((err: unknown) => {
        const reason = err instanceof Error && err.message ? err.message : "Network error.";
        console.error("Vins Code AI usage check failed:", reason);
        if (!cancelled) setError(`Couldn't check today's AI usage: ${reason}`);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="w-full max-w-5xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
      <div className="flex flex-col space-y-8">
        <header className="border-b border-border/40 pb-6">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">AI</h1>
          <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">
            AI polish, grammar check and PDF import are built in. There is nothing to set up.
          </p>
        </header>

        <Card className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-xs">
          <CardHeader className="p-6 pb-4">
            <div className="flex items-start gap-4">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-white dark:bg-zinc-800 dark:text-zinc-100">
                <Sparkles className="size-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <CardTitle className="text-base sm:text-lg font-semibold tracking-tight text-foreground">
                  {VINSCODE_AI_PROFILE.name}
                </CardTitle>
                <CardDescription className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Powered by Vins Code, developed by Havins Technologies. Available to signed-in Vins Code members.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="px-6 pb-6 space-y-3 text-sm">
            <p className="flex items-center gap-2 text-muted-foreground">
              <ShieldCheck className="size-4 text-emerald-600" aria-hidden="true" />
              No API key needed. Your requests are signed with your Vins Code login.
            </p>
            <p role="status" aria-live="polite" className="font-medium text-foreground">
              {quota
                ? `AI requests left today: ${quota.left} of ${quota.dailyLimit}`
                : error || "Checking today's AI usage…"}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
