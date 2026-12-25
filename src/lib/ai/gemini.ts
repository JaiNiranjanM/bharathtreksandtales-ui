import "server-only";
import { z } from "zod";
import mammoth from "mammoth";
import { getObjectBuffer } from "../storage/r2";
import { aiTripSchema, type AiTrip, type UploadedFileRef } from "../trip-schema";

/**
 * Free-tier path: Google Gemini through the plain REST API (no extra package).
 * Two steps, like the Claude path: (1) research with Google Search, (2) extract the page as JSON.
 * They are separate calls because Gemini can't use Search and a JSON schema in the same request.
 */

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
const model = () => process.env.GEMINI_MODEL || "gemini-3.5-flash";

type Part = { text: string } | { inline_data: { mime_type: string; data: string } };

const INLINE_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/gif", "image/webp"];

async function buildParts(files: UploadedFileRef[], pastedText: string): Promise<Part[]> {
  const parts: Part[] = [];

  for (const file of files) {
    const buffer = await getObjectBuffer("private", file.path);
    const type = file.contentType.toLowerCase();
    const name = file.name.toLowerCase();

    if (type === "application/pdf" || name.endsWith(".pdf")) {
      parts.push({ inline_data: { mime_type: "application/pdf", data: buffer.toString("base64") } });
    } else if (INLINE_TYPES.includes(type)) {
      parts.push({ inline_data: { mime_type: type, data: buffer.toString("base64") } });
    } else if (
      name.endsWith(".docx") ||
      type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
      const { value } = await mammoth.extractRawText({ buffer });
      parts.push({ text: `<itinerary_document name="${file.name}">\n${value}\n</itinerary_document>` });
    } else if (type.startsWith("text/") || name.endsWith(".txt") || name.endsWith(".md")) {
      parts.push({ text: `<itinerary_document name="${file.name}">\n${buffer.toString("utf8")}\n</itinerary_document>` });
    } else {
      throw new Error(`Unsupported file type for "${file.name}" (${file.contentType}). Use PDF, Word, image or text.`);
    }
  }
  if (pastedText.trim()) parts.push({ text: `<itinerary_text>\n${pastedText.trim()}\n</itinerary_text>` });
  if (parts.length === 0) throw new Error("No itinerary provided. Upload a file or paste the itinerary text.");
  return parts;
}

interface GeminiResponse {
  candidates?: {
    finishReason?: string;
    content?: { parts?: { text?: string }[] };
    groundingMetadata?: { groundingChunks?: { web?: { uri?: string; title?: string } }[] };
  }[];
  promptFeedback?: { blockReason?: string };
  error?: { message?: string };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One generateContent call. Free tier is rate limited, so wait and retry on 429 / 5xx. */
async function call(body: Record<string, unknown>, attempts = 5): Promise<GeminiResponse> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set.");

  let lastError = "";
  for (let attempt = 0; attempt < attempts; attempt++) {
    const res = await fetch(`${ENDPOINT}/${model()}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(240_000),
    });
    if (res.ok) return (await res.json()) as GeminiResponse;

    const text = await res.text();
    lastError = `${res.status} ${text.slice(0, 300)}`;
    if (res.status === 429 || res.status >= 500) {
      await sleep(Math.min(60_000, 5_000 * 2 ** attempt)); // 5s, 10s, 20s, 40s, 60s
      continue;
    }
    throw new Error(`Gemini request failed: ${lastError}`);
  }
  throw new Error(`Gemini is busy or the free limit was reached. Try again in a few minutes. (${lastError})`);
}

function textOf(r: GeminiResponse) {
  if (r.promptFeedback?.blockReason) {
    throw new Error("The AI declined this itinerary. Try editing the text and generate again.");
  }
  return (r.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("");
}

export async function geminiResearch(system: string, itinerary: Part[], notes: string): Promise<string> {
  const r = await call({
    systemInstruction: { parts: [{ text: system }] },
    contents: [
      {
        role: "user",
        parts: [
          ...itinerary,
          { text: `Research the destination of the trip in the itinerary above.${notes ? `\n\nNotes from the organiser: ${notes}` : ""}` },
        ],
      },
    ],
    tools: [{ google_search: {} }],
    generationConfig: { temperature: 0.2 },
  }, 1); // Search is not part of the free tier: fail fast and let the page be built from the itinerary alone
  const text = textOf(r);
  const seen = new Set<string>();
  const sources = (r.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [])
    .map((c) => c.web)
    .filter((w): w is { uri: string; title?: string } => Boolean(w?.uri))
    .filter((w) => !seen.has(w.uri) && seen.add(w.uri))
    .map((w) => `- ${w.title ?? w.uri}: ${w.uri}`);
  return sources.length ? `${text}\n\nSources:\n${sources.join("\n")}` : text;
}

export async function geminiExtract(system: string, itinerary: Part[], research: string, notes: string): Promise<AiTrip> {
  const schema = z.toJSONSchema(aiTripSchema) as Record<string, unknown>;
  delete schema.$schema;

  const r = await call({
    systemInstruction: { parts: [{ text: system }] },
    contents: [
      {
        role: "user",
        parts: [
          ...itinerary,
          {
            text: [
              research ? `<research_notes>\n${research}\n</research_notes>` : "No web research is available.",
              notes ? `<organiser_notes>\n${notes}\n</organiser_notes>` : "",
              "Produce the trip page content for this itinerary.",
            ]
              .filter(Boolean)
              .join("\n\n"),
          },
        ],
      },
    ],
    generationConfig: { temperature: 0.2, responseMimeType: "application/json", responseJsonSchema: schema },
  });

  if (r.candidates?.[0]?.finishReason === "MAX_TOKENS") throw new Error("The AI response was incomplete. Please try again.");
  let json: unknown;
  try {
    json = JSON.parse(textOf(r));
  } catch {
    throw new Error("The AI returned an unreadable answer. Please try again.");
  }
  const parsed = aiTripSchema.safeParse(json);
  if (!parsed.success) {
    throw new Error(`The AI answer was missing some fields (${parsed.error.issues[0]?.path.join(".") || "unknown"}). Please try again.`);
  }
  return parsed.data;
}

export async function generateWithGemini(
  input: { files: UploadedFileRef[]; pastedText: string; notes: string; research: boolean },
  prompts: { research: string; extract: string }
): Promise<AiTrip> {
  const itinerary = await buildParts(input.files, input.pastedText);
  let research = "";
  if (input.research) {
    try {
      research = await geminiResearch(prompts.research, itinerary, input.notes);
    } catch (err) {
      console.error("Trip research failed, continuing without it", err);
    }
  }
  return geminiExtract(prompts.extract, itinerary, research, input.notes);
}
