import { z } from "zod";
import { env } from "../config/env";

let quotaCooldownUntil = 0;

export const llmStatus = {
  callsTotal: 0,
  callsSucceeded: 0,
  lastError: null as string | null,
  quotaLimited: false,
};

export async function generateValidatedJson<T>(
  systemPrompt: string,
  userPrompt: string,
  schema: z.ZodType<T>
): Promise<T | null> {
  if (!env.aiConfigured) {
    llmStatus.lastError = "AI_API_KEY is not configured.";
    return null;
  }

  if (Date.now() < quotaCooldownUntil) {
    llmStatus.quotaLimited = true;
    llmStatus.lastError = "Gemini API free-tier quota/rate limit reached (HTTP 429).";
    return null;
  }

  const maxAttempts = 2;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    llmStatus.callsTotal += 1;
    try {
      let rawText = "";
      if (env.AI_PROVIDER === "gemini") {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.AI_MODEL}:generateContent?key=${env.AI_API_KEY}`;
        const resp = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(25000),
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `${systemPrompt}\n\nReturn ONLY valid JSON.\n\n${userPrompt}`,
                  },
                ],
              },
            ],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.2,
            },
          }),
        });

        if (resp.status === 429) {
          llmStatus.quotaLimited = true;
          quotaCooldownUntil = Date.now() + 60_000;
          llmStatus.lastError = "Gemini API free-tier quota/rate limit reached (HTTP 429).";
          return null;
        }

        if (!resp.ok) {
          const errText = await resp.text().catch(() => "");
          llmStatus.lastError = `Gemini API HTTP ${resp.status}: ${errText.slice(0, 180)}`;
          return null;
        }

        const data = (await resp.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      } else {
        const baseUrl = (env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
        const resp = await fetch(`${baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.AI_API_KEY}`,
            "Content-Type": "application/json",
          },
          signal: AbortSignal.timeout(60000),
          body: JSON.stringify({
            model: env.AI_MODEL,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
            response_format: { type: "json_object" },
            temperature: 0.2,
          }),
        });
        if (!resp.ok) {
          llmStatus.lastError = `AI API HTTP ${resp.status}`;
          return null;
        }
        const data = (await resp.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        rawText = data.choices?.[0]?.message?.content ?? "";
      }

      if (!rawText) {
        llmStatus.lastError = "Empty response from LLM.";
        return null;
      }

      const parsed = JSON.parse(rawText);
      const result = schema.safeParse(parsed);
      if (!result.success) {
        llmStatus.lastError = `Zod validation failed: ${result.error.issues[0]?.message}`;
        return null;
      }
      llmStatus.callsSucceeded += 1;
      llmStatus.quotaLimited = false;
      quotaCooldownUntil = 0;
      llmStatus.lastError = null;
      return result.data;
    } catch (err) {
      llmStatus.lastError = (err as Error).message;
      const isTimeout = (err as Error).name === "TimeoutError" || (err as Error).name === "AbortError";
      if (!isTimeout && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 1000));
        continue;
      }
      return null;
    }
  }
  return null;
}
