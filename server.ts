import "dotenv/config";
import express, { type Request, type Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

interface ParsedOrderItem {
  name: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  subtotal: number;
  priceUncertain: boolean;
}

interface ParsedOrderResponse {
  items: ParsedOrderItem[];
  discountPercent?: number | null;
  discountFlat?: number | null;
  gstPercent?: number | null;
  customerNote?: string | null;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function generateWithRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const status =
        typeof err === "object" && err !== null && "status" in err
          ? Number((err as { status?: unknown }).status)
          : undefined;
      const isTransient = status === 500 || status === 502 || status === 503 || status === 504;
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 350 * attempt));
    }
  }
  throw lastError;
}

function formatApiError(err: unknown): { status: number; message: string } {
  if (typeof err === "object" && err !== null) {
    const anyErr = err as { status?: number; message?: string };
    const status = typeof anyErr.status === "number" ? anyErr.status : 500;
    const rawMsg = anyErr.message || "Failed to process order with AI.";

    if (status === 403 || rawMsg.includes("PERMISSION_DENIED")) {
      return {
        status: 403,
        message: "Gemini API access was denied. Please check your GEMINI_API_KEY in Settings > Secrets.",
      };
    }
    if (status === 400 && rawMsg.includes("API_KEY_INVALID")) {
      return {
        status: 400,
        message: "Invalid Gemini API key. Please verify GEMINI_API_KEY in Settings > Secrets.",
      };
    }
    if (status === 429 || rawMsg.includes("RESOURCE_EXHAUSTED")) {
      return {
        status: 429,
        message: "Rate limit reached for the AI service. Please wait a few seconds and try again.",
      };
    }
    return { status: status >= 400 && status < 600 ? status : 500, message: rawMsg };
  }
  return { status: 500, message: "Unexpected error while extracting order items." };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post("/api/parse-order", async (req: Request, res: Response) => {
    const { transcript, languageHint } = req.body as {
      transcript?: unknown;
      languageHint?: unknown;
    };

    if (typeof transcript !== "string" || !transcript.trim()) {
      res.status(400).json({ error: "Please speak or type an order before extracting." });
      return;
    }

    const cleanedTranscript = transcript.trim().slice(0, 2000);
    const ai = getGeminiClient();

    if (!ai) {
      res.status(503).json({
        error:
          "Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.",
      });
      return;
    }

    const systemInstruction = `You are BolBill, an ultra-fast point-of-sale billing parser for Indian retail, kirana, restaurant, and pharmacy counters.
Your job is to extract structured bill line items from spoken or typed customer orders in Hindi, Hinglish (Romanized Hindi), or English.

Rules:
1. Extract every distinct item mentioned in the order. Remove conversational filler words like "bhaiya", "dena", "please", "add karo", "bill banao", "aur", "chahiye", "ek kaam karo".
2. Understand Hindi and Indian English quantities accurately:
   - "ek" = 1, "do" = 2, "teen" = 3, "chaar" = 4, "paanch" = 5, "chhah/che" = 6, "saat" = 7, "aath" = 8, "nau" = 9, "das" = 10, "barah" = 12, "bees" = 20, "pachas" = 50, "sau" = 100
   - "aadha" / "half" = 0.5, "paav" / "quarter" = 0.25, "dedh" = 1.5, "dhai" = 2.5, "sawa" = 1.25, "paune" = 0.75, "ek darjan" / "1 dozen" = 12
   - Always output quantity as a positive number (default 1 if omitted).
3. Normalize "unit" cleanly (e.g., "pcs", "kg", "g", "L", "ml", "pack", "plate", "bottle", "box", "dozen"). Use "pcs" if no unit is specified.
4. Price calculation (CRITICAL):
   - If the speaker says per-unit price (e.g., "2 kg sugar at 45 per kg", "do kilo chini 45 rupaye kilo", "3 Maggi 14 wala", "2 coffee 120 each"), set unitPrice = that rate (45, 14, 120) and subtotal = round(quantity * unitPrice, 2).
   - If the speaker states a combined total for multiple units without "each/per/kilo/wala" (e.g., "2 kg aalu 60 rupaye", "do plate momos 160 ke"), compute unitPrice = round(total / quantity, 2) and subtotal = round(quantity * unitPrice, 2).
   - If NO price is mentioned for an item (e.g., "aur ek bread packet"), set unitPrice = 0, subtotal = 0, and priceUncertain = true. Otherwise priceUncertain = false.
5. Item names:
   - Keep item names clean, capitalized, and concise (e.g. "Sugar (Chini)" or "Amul Milk" or "आटा"). Preserve Devanagari if the input is purely Devanagari, or clean readable English/Hinglish if Latin script is used.
6. Optional discount or GST:
   - ONLY populate discountPercent, discountFlat, or gstPercent if the speaker explicitly asks for a discount or GST in the text (e.g., "10% discount", "50 rs discount", "5 percent GST"). Otherwise set them to null.
7. Optional customerNote:
   - Populate only if there is a short non-item billing note (e.g., "Cash payment", "Customer: Rahul"), otherwise null.`;

    const promptText = languageHint
      ? `Language context: ${String(languageHint)}\nOrder text: "${cleanedTranscript}"`
      : `Order text: "${cleanedTranscript}"`;

    try {
      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: promptText,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                items: {
                  type: Type.ARRAY,
                  description: "Extracted line items for the bill.",
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: {
                        type: Type.STRING,
                        description: "Clean item name.",
                      },
                      quantity: {
                        type: Type.NUMBER,
                        description: "Numeric quantity (e.g., 1, 2, 0.5).",
                      },
                      unit: {
                        type: Type.STRING,
                        description: "Unit such as pcs, kg, g, L, ml, pack, plate, bottle.",
                      },
                      unitPrice: {
                        type: Type.NUMBER,
                        description: "Price per single unit in INR (₹). 0 if unmentioned.",
                      },
                      subtotal: {
                        type: Type.NUMBER,
                        description: "Line subtotal in INR (quantity * unitPrice).",
                      },
                      priceUncertain: {
                        type: Type.BOOLEAN,
                        description: "True if price was not stated and defaulted to 0.",
                      },
                    },
                    required: ["name", "quantity", "unit", "unitPrice", "subtotal", "priceUncertain"],
                  },
                },
                discountPercent: {
                  type: Type.NUMBER,
                  nullable: true,
                  description: "Percentage discount only if explicitly mentioned.",
                },
                discountFlat: {
                  type: Type.NUMBER,
                  nullable: true,
                  description: "Flat rupee discount only if explicitly mentioned.",
                },
                gstPercent: {
                  type: Type.NUMBER,
                  nullable: true,
                  description: "GST percentage only if explicitly mentioned.",
                },
                customerNote: {
                  type: Type.STRING,
                  nullable: true,
                  description: "Optional short customer or payment note if mentioned.",
                },
              },
              required: ["items"],
            },
          },
        })
      );

      const rawText = (response.text ?? "{}").trim();
      let parsed: ParsedOrderResponse;
      try {
        parsed = JSON.parse(rawText) as ParsedOrderResponse;
      } catch {
        res.status(502).json({
          error: "AI returned an unreadable response. Please try phrasing the order again.",
        });
        return;
      }

      const normalizedItems: ParsedOrderItem[] = Array.isArray(parsed.items)
        ? parsed.items
            .filter((item) => item && typeof item.name === "string" && item.name.trim().length > 0)
            .map((item) => {
              const qty = Number(item.quantity) > 0 ? Number(item.quantity) : 1;
              const unitPrice = Number(item.unitPrice) >= 0 ? Number(item.unitPrice) : 0;
              const subtotal = Math.round(qty * unitPrice * 100) / 100;
              return {
                name: item.name.trim(),
                quantity: Math.round(qty * 1000) / 1000,
                unit: typeof item.unit === "string" && item.unit.trim() ? item.unit.trim() : "pcs",
                unitPrice: Math.round(unitPrice * 100) / 100,
                subtotal,
                priceUncertain: Boolean(item.priceUncertain) || unitPrice === 0,
              };
            })
        : [];

      res.json({
        items: normalizedItems,
        discountPercent:
          typeof parsed.discountPercent === "number" && parsed.discountPercent >= 0
            ? parsed.discountPercent
            : null,
        discountFlat:
          typeof parsed.discountFlat === "number" && parsed.discountFlat >= 0
            ? parsed.discountFlat
            : null,
        gstPercent:
          typeof parsed.gstPercent === "number" && parsed.gstPercent >= 0
            ? parsed.gstPercent
            : null,
        customerNote:
          typeof parsed.customerNote === "string" && parsed.customerNote.trim()
            ? parsed.customerNote.trim()
            : null,
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*path}", (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build artifacts not found. Run npm run build first.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`BolBill server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
