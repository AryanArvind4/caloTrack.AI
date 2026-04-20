import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

interface NutrientsPer100 {
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
}

interface ParsedItem {
  item_name: string;
  quantity: number;
  unit: string;
  category?: "food" | "drink";
  weight_in_grams: number;
  fallback_per_100g: NutrientsPer100;
}

interface FinalItem {
  dish_name: string;
  category: "food" | "drink";
  amount: number;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  image_url: string | null;
  source: "open_food_facts" | "ai_fallback";
}

const OPEN_FOOD_FACTS_USER_AGENT = "CaloTrackAI/1.0 (aryan010420@gmail.com)";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const persist = body.persist !== false;
    const mealDescription =
      typeof body.mealDescription === "string" ? body.mealDescription.trim() : "";
    const incomingItems = Array.isArray(body.items) ? body.items : null;

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    if (incomingItems) {
      const finalItems = sanitizeFinalItems(incomingItems);
      if (finalItems.length === 0) {
        return NextResponse.json({ error: "No meal items to save" }, { status: 400 });
      }

      if (persist) {
        const persistError = await persistFoodEntries(supabase, user.id, finalItems);
        if (persistError) {
          return NextResponse.json({ error: persistError }, { status: 500 });
        }
      }

      return NextResponse.json({
        items: finalItems,
        totals: getTotals(finalItems),
      });
    }

    if (!mealDescription) {
      return NextResponse.json({ error: "Missing meal description" }, { status: 400 });
    }

    const openaiKey = process.env.OPENAI_API_KEY;
    if (!openaiKey || openaiKey.length < 10) {
      return NextResponse.json({ error: "OpenAI API key missing" }, { status: 500 });
    }

    const parsedItems = await parseMealWithOpenAI(mealDescription, openaiKey);
    if (!parsedItems || parsedItems.length === 0) {
      return NextResponse.json({ error: "Could not parse meal" }, { status: 400 });
    }

    const finalItems: FinalItem[] = [];

    for (const parsedItem of parsedItems) {
      const sanitizedItem = sanitizeParsedItem(parsedItem);
      const offData = await fetchFromOpenFoodFacts(sanitizedItem.item_name);
      const category = inferCategory(sanitizedItem);
      const amount = Math.max(1, Math.round(sanitizedItem.weight_in_grams));
      const weightFactor = amount / 100;

      const offNutrients = extractOpenFoodFactsNutrients(offData);
      const baseNutrients = offNutrients ?? sanitizedItem.fallback_per_100g;
      const source = offNutrients ? "open_food_facts" : "ai_fallback";

      finalItems.push({
        dish_name: formatDishName(sanitizedItem),
        category,
        amount,
        calories: roundNutrient(baseNutrients.calories * weightFactor),
        protein: roundNutrient(baseNutrients.protein * weightFactor),
        carbs: roundNutrient(baseNutrients.carbs * weightFactor),
        fats: roundNutrient(baseNutrients.fats * weightFactor),
        image_url: offData?.image_small_url || offData?.image_url || null,
        source,
      });
    }

    if (persist) {
      const persistError = await persistFoodEntries(supabase, user.id, finalItems);
      if (persistError) {
        return NextResponse.json({ error: persistError }, { status: 500 });
      }
    }

    return NextResponse.json({
      items: finalItems,
      totals: getTotals(finalItems),
    });
  } catch (error) {
    if (error instanceof OpenAIParseError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    console.error("Log meal error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

async function persistFoodEntries(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  finalItems: FinalItem[]
): Promise<string | null> {
  const today = new Date().toISOString().split("T")[0];
  const rowsToInsert = finalItems.map((item) => ({
    user_id: userId,
    date: today,
    dish_name: item.dish_name,
    category: item.category,
    amount: item.amount,
    calories: item.calories,
    protein: item.protein,
    carbs: item.carbs,
    fats: item.fats,
    is_ai_estimated: item.source === "ai_fallback",
    image_url: item.image_url,
  }));

  let { error } = await supabase.from("food_entries").insert(rowsToInsert);

  if (error?.message?.includes("image_url")) {
    const fallbackRows = rowsToInsert.map(({ image_url: _imageUrl, ...row }) => row);
    const retryResult = await supabase.from("food_entries").insert(fallbackRows);
    error = retryResult.error;
  }

  return error?.message ?? null;
}

function sanitizeFinalItems(items: unknown[]): FinalItem[] {
  return items
    .map((item) => {
      const record = item as Partial<FinalItem>;
      const source: FinalItem["source"] =
        record.source === "open_food_facts" ? "open_food_facts" : "ai_fallback";
      const category: FinalItem["category"] = record.category === "drink" ? "drink" : "food";
      return {
        dish_name:
          typeof record.dish_name === "string" && record.dish_name.trim()
            ? record.dish_name.trim()
            : "Custom food item",
        category,
        amount: Math.max(1, Math.round(safeNumber(record.amount))),
        calories: roundNutrient(safeNumber(record.calories), 1),
        protein: roundNutrient(safeNumber(record.protein), 1),
        carbs: roundNutrient(safeNumber(record.carbs), 1),
        fats: roundNutrient(safeNumber(record.fats), 1),
        image_url:
          typeof record.image_url === "string" && record.image_url.trim()
            ? record.image_url
            : null,
        source,
      };
    })
    .filter((item) => item.dish_name.length > 0);
}

function getTotals(finalItems: FinalItem[]) {
  return {
    calories: finalItems.reduce((sum, item) => sum + item.calories, 0),
    protein: finalItems.reduce((sum, item) => sum + item.protein, 0),
    carbs: finalItems.reduce((sum, item) => sum + item.carbs, 0),
    fats: finalItems.reduce((sum, item) => sum + item.fats, 0),
  };
}

async function parseMealWithOpenAI(mealDescription: string, apiKey: string): Promise<ParsedItem[] | null> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MEAL_PARSER_MODEL || "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            'Act as a nutrition data parser. Convert the user meal description into a structured JSON array. Each object must include: "item_name", "quantity", and "unit" (default to "grams" if not specified). Also include "category" ("food" or "drink"), "weight_in_grams" (estimate total edible weight even for units like eggs or cups), and "fallback_per_100g" with numeric "calories", "protein", "carbs", and "fats" estimates. Return only raw JSON. No markdown. Example: [{"item_name":"boiled egg","quantity":4,"unit":"pieces","category":"food","weight_in_grams":200,"fallback_per_100g":{"calories":155,"protein":13,"carbs":1.1,"fats":11}}].',
        },
        {
          role: "user",
          content: `Meal: ${mealDescription}`,
        },
      ],
      temperature: 0.1,
      max_tokens: 700,
    }),
  });

  if (!response.ok) {
    const responseText = await response.text();
    console.error("OpenAI parse error:", response.status, responseText);

    if (response.status === 429) {
      throw new OpenAIParseError(
        "OpenAI meal parsing is currently unavailable because the API project has exhausted its quota.",
        503
      );
    }

    throw new OpenAIParseError("OpenAI meal parsing failed. Please try again.", 502);
  }

  const data = await response.json();
  let content = data.choices?.[0]?.message?.content?.trim();

  if (!content) {
    return null;
  }

  try {
    content = content
      .replace(/^```json/g, "")
      .replace(/^```/g, "")
      .replace(/```$/g, "")
      .trim();

    const parsed = JSON.parse(content) as unknown;
    return Array.isArray(parsed) ? (parsed as ParsedItem[]) : null;
  } catch (error) {
    console.error("Failed to parse OpenAI JSON:", content, error);
    return null;
  }
}

class OpenAIParseError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "OpenAIParseError";
    this.status = status;
  }
}

async function fetchFromOpenFoodFacts(itemName: string) {
  try {
    const encoded = encodeURIComponent(itemName);
    const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encoded}&json=1&page_size=1`;

    const response = await fetch(url, {
      headers: {
        "User-Agent": OPEN_FOOD_FACTS_USER_AGENT,
      },
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    return Array.isArray(data.products) && data.products.length > 0 ? data.products[0] : null;
  } catch (error) {
    console.error("Open Food Facts fetch failed:", error);
    return null;
  }
}

function sanitizeParsedItem(item: ParsedItem): ParsedItem {
  return {
    item_name: typeof item.item_name === "string" ? item.item_name.trim() : "Unknown item",
    quantity: Number(item.quantity) > 0 ? Number(item.quantity) : 1,
    unit: typeof item.unit === "string" && item.unit.trim() ? item.unit.trim() : "grams",
    category: item.category === "drink" ? "drink" : "food",
    weight_in_grams: Number(item.weight_in_grams) > 0 ? Number(item.weight_in_grams) : 100,
    fallback_per_100g: {
      calories: safeNumber(item.fallback_per_100g?.calories),
      protein: safeNumber(item.fallback_per_100g?.protein),
      carbs: safeNumber(item.fallback_per_100g?.carbs),
      fats: safeNumber(item.fallback_per_100g?.fats),
    },
  };
}

function extractOpenFoodFactsNutrients(product: { nutriments?: Record<string, unknown> } | null): NutrientsPer100 | null {
  if (!product?.nutriments) {
    return null;
  }

  const calories = safeNumber(
    product.nutriments["energy-kcal_100g"] ?? product.nutriments["energy-kcal"]
  );
  const protein = safeNumber(product.nutriments["proteins_100g"]);
  const carbs = safeNumber(product.nutriments["carbohydrates_100g"]);
  const fats = safeNumber(product.nutriments["fat_100g"]);

  if (calories <= 0 && protein <= 0 && carbs <= 0 && fats <= 0) {
    return null;
  }

  return { calories, protein, carbs, fats };
}

function inferCategory(item: ParsedItem): "food" | "drink" {
  if (item.category === "drink") {
    return "drink";
  }

  const unit = item.unit.toLowerCase();
  if (unit.includes("ml") || unit.includes("cup") || unit.includes("glass") || unit.includes("bottle")) {
    return "drink";
  }

  return "food";
}

function formatDishName(item: ParsedItem): string {
  const quantity = Number.isInteger(item.quantity) ? item.quantity : roundNutrient(item.quantity, 1);
  return `${quantity} ${item.unit} ${item.item_name}`.replace(/\s+/g, " ").trim();
}

function roundNutrient(value: number, decimals = 0): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function safeNumber(value: unknown): number {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric >= 0 ? numeric : 0;
}
