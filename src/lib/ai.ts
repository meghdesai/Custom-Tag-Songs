import { normalizeText, titleCase } from "@/lib/normalization";
import { getOptionalAiEnv } from "@/lib/env";
import { getUserMemory } from "@/lib/memory";
import { parsedQuerySchema, type ParsedQuery } from "@/lib/schemas";

const languageKeywords = [
  "hindi",
  "english",
  "punjabi",
  "tamil",
  "telugu",
  "malayalam",
  "bengali",
  "marathi",
  "gujarati",
  "instrumental",
];

function buildPlaylistName(prompt: string, query: Omit<ParsedQuery, "playlist_name">) {
  if (query.hard_filters.artist || query.hard_filters.language) {
    const parts = [
      query.soft_tags[0],
      query.hard_filters.language,
      query.hard_filters.artist,
      query.hard_filters.year_start && query.hard_filters.year_end
        ? `${query.hard_filters.year_start}-${query.hard_filters.year_end}`
        : undefined,
    ].filter(Boolean);

    if (parts.length > 0) {
      return parts
        .join(" ")
        .split(" ")
        .slice(0, 6)
        .map(titleCase)
        .join(" ");
    }
  }

  return prompt
    .trim()
    .split(/\s+/)
    .slice(0, 6)
    .map(titleCase)
    .join(" ");
}

function extractYearRange(prompt: string) {
  const normalized = normalizeText(prompt);
  const decadeMatch = normalized.match(/\b(19|20)\d0s\b/);

  if (decadeMatch) {
    const start = Number(decadeMatch[0].slice(0, 4));
    return {
      year_start: start,
      year_end: start + 9,
    };
  }

  const rangeMatch = normalized.match(/\b(19|20)\d{2}\s+(to|through|-)\s+(19|20)\d{2}\b/);
  if (rangeMatch) {
    const years = rangeMatch[0].match(/\d{4}/g);
    if (years && years.length === 2) {
      return {
        year_start: Number(years[0]),
        year_end: Number(years[1]),
      };
    }
  }

  const singleYear = normalized.match(/\b(19|20)\d{2}\b/);
  if (singleYear) {
    const year = Number(singleYear[0]);
    return {
      year_start: year,
      year_end: year,
    };
  }

  return {};
}

function extractArtist(prompt: string) {
  const normalized = normalizeText(prompt);
  const byMatch = normalized.match(/\bby ([a-z0-9 ]+?)(?: from| for| with| in| songs| tracks|$)/);

  if (!byMatch) {
    return undefined;
  }

  return titleCase(byMatch[1].trim());
}

function extractLanguage(prompt: string) {
  const normalized = normalizeText(prompt);
  const matched = languageKeywords.find((language) => normalized.includes(language));
  return matched ? titleCase(matched) : undefined;
}

function extractExcludedTags(prompt: string) {
  const normalized = normalizeText(prompt);
  const excluded: string[] = [];

  for (const pattern of ["not ", "without ", "exclude "]) {
    if (!normalized.includes(pattern)) {
      continue;
    }

    const segment = normalized.split(pattern)[1] ?? "";
    excluded.push(
      ...segment
        .split(/,| and /)
        .map((value) => value.trim())
        .filter(Boolean)
        .slice(0, 3),
    );
  }

  return [...new Set(excluded)].map(titleCase);
}

export function fallbackParsePrompt(prompt: string): ParsedQuery {
  const yearRange = extractYearRange(prompt);
  const artist = extractArtist(prompt);
  const language = extractLanguage(prompt);
  const excluded = extractExcludedTags(prompt);

  const noise = new Set([
    "songs",
    "song",
    "tracks",
    "track",
    "music",
    "playlist",
    "playlists",
    "from",
    "the",
    "and",
    "by",
    "with",
    "for",
    "in",
    "of",
    "to",
    "my",
  ]);

  if (artist) {
    artist
      .split(" ")
      .map((part) => normalizeText(part))
      .forEach((part) => noise.add(part));
  }

  if (language) {
    noise.add(normalizeText(language));
  }

  Object.values(yearRange).forEach((year) => {
    if (year) {
      noise.add(String(year));
    }
  });

  excluded.forEach((tag) => noise.add(normalizeText(tag)));

  const softTags = prompt
    .split(/,| and /i)
    .flatMap((segment) => segment.split(/\s+/))
    .map((value) => normalizeText(value))
    .filter((value) => value && !noise.has(value) && !/^\d+$/.test(value))
    .slice(0, 6)
    .map(titleCase);

  const queryWithoutName = {
    hard_filters: {
      ...(artist ? { artist } : {}),
      ...(language ? { language } : {}),
      ...yearRange,
    },
    soft_tags: [...new Set(softTags)],
    exclude_tags: excluded,
    max_results: 25,
  };

  return parsedQuerySchema.parse({
    ...queryWithoutName,
    playlist_name: buildPlaylistName(prompt, queryWithoutName),
  });
}

function extractJsonPayload(text: string) {
  const trimmed = text.trim();

  if (trimmed.startsWith("```")) {
    return trimmed.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  }

  return trimmed;
}

function extractChatMessageContent(
  content:
    | string
    | Array<{
        type?: string;
        text?: string;
      }>
    | undefined,
) {
  if (typeof content === "string") {
    return content;
  }

  if (Array.isArray(content)) {
    return content
      .map((part) => (part.type === "text" ? part.text ?? "" : ""))
      .join("")
      .trim();
  }

  return "";
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function extractLlmErrorMessage(response: Response, provider: "generic" | "openrouter") {
  const fallback = `LLM request failed with ${response.status}`;
  const contentType = response.headers.get("content-type") ?? "";

  try {
    if (contentType.includes("application/json")) {
      const payload = (await response.json()) as {
        error?: {
          message?: string;
          code?: string | number;
          metadata?: {
            available_providers?: string[];
            requested_providers?: string[];
          };
        };
        message?: string;
      };

      const message = payload.error?.message ?? payload.message;
      const availableProviders = payload.error?.metadata?.available_providers ?? [];
      const requestedProviders = payload.error?.metadata?.requested_providers ?? [];

      if (message) {
        if (response.status === 429) {
          return `LLM request failed with 429: ${message}. This usually means the provider rate-limited your key or free-tier route. Wait a bit and try again, or switch to a paid model.`;
        }

        if (provider === "openrouter" && (availableProviders.length > 0 || requestedProviders.length > 0)) {
          const details = [
            requestedProviders.length > 0
              ? `requested providers: ${requestedProviders.join(", ")}`
              : null,
            availableProviders.length > 0
              ? `available providers: ${availableProviders.join(", ")}`
              : null,
          ]
            .filter(Boolean)
            .join("; ");

          return `LLM request failed with ${response.status}: ${message}${details ? ` (${details})` : ""}`;
        }

        return `LLM request failed with ${response.status}: ${message}`;
      }
    } else {
      const text = (await response.text()).trim();

      if (text) {
        return `LLM request failed with ${response.status}: ${text}`;
      }
    }
  } catch {
    return fallback;
  }

  return fallback;
}

async function requestChatCompletionWithRetry(
  input: {
    baseUrl: string;
    apiKey: string;
    model: string;
    provider: "generic" | "openrouter";
    appUrl?: string;
    openRouterAppName?: string;
    body: string;
  },
  retries = 2,
) {
  const response = await fetch(`${input.baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${input.apiKey}`,
      ...(input.provider === "openrouter"
        ? {
            "HTTP-Referer": input.appUrl ?? "http://127.0.0.1:3000",
            "X-Title": input.openRouterAppName ?? "TagTunes",
          }
        : {}),
    },
    body: input.body,
  });

  if (response.status === 429 && retries > 0) {
    const retryAfterHeader = response.headers.get("retry-after");
    const retryAfterMs = retryAfterHeader
      ? Number(retryAfterHeader) * 1000
      : (3 - retries) * 1500 + 1500;

    await sleep(retryAfterMs);
    return requestChatCompletionWithRetry(input, retries - 1);
  }

  return response;
}

export async function parsePromptWithAi(prompt: string, userId?: string) {
  const fallback = fallbackParsePrompt(prompt);
  const env = getOptionalAiEnv();
  const memory = userId ? await getUserMemory(userId) : "";
  const memoryApplied = Boolean(memory.trim());

  if (!env) {
    return {
      parsedQuery: fallback,
      parserMode: "fallback" as const,
      provider: "fallback" as const,
      memoryApplied: false,
      warning: "LLM env vars are not configured. Using the deterministic parser instead.",
    };
  }

  try {
    const response = await requestChatCompletionWithRetry({
      baseUrl: env.baseUrl,
      apiKey: env.apiKey,
      model: env.model,
      provider: env.provider,
      appUrl: env.appUrl,
      openRouterAppName: env.openRouterAppName,
      body: JSON.stringify({
        model: env.model,
        temperature: 0,
        messages: [
          {
            role: "system",
            content:
              "Convert a music playlist request into strict JSON. Return JSON only with keys hard_filters, soft_tags, exclude_tags, max_results, playlist_name. hard_filters may include artist, language, year_start, year_end.",
          },
          ...(memoryApplied
            ? [
                {
                  role: "system",
                  content: `Persistent user memory for playlist parsing: ${memory}\nUse it conservatively to bias interpretation and playlist naming. Do not invent unsupported hard filters.`,
                },
              ]
            : []),
          {
            role: "user",
            content: prompt,
          },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(await extractLlmErrorMessage(response, env.provider));
    }

    const payload = (await response.json()) as {
      choices?: Array<{
        message?: {
          content?:
            | string
            | Array<{
                type?: string;
                text?: string;
              }>;
        };
      }>;
    };

    const content = extractChatMessageContent(payload.choices?.[0]?.message?.content);

    if (!content) {
      throw new Error("The LLM returned an empty response.");
    }

    const parsedQuery = parsedQuerySchema.parse(JSON.parse(extractJsonPayload(content)));

    return {
      parsedQuery,
      parserMode: "llm" as const,
      provider: env.provider,
      memoryApplied,
      warning: null,
    };
  } catch (error) {
    return {
      parsedQuery: fallback,
      parserMode: "fallback" as const,
      provider: env.provider,
      memoryApplied: false,
      warning:
        error instanceof Error
          ? `LLM parsing failed. Using the deterministic parser instead: ${error.message}`
          : "LLM parsing failed. Using the deterministic parser instead.",
    };
  }
}
