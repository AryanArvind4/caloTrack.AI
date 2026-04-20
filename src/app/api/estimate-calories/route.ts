import { NextRequest, NextResponse } from "next/server";
import { lookupCalories, calculateCaloriesForAmount, calculateMacroForAmount } from "@/lib/fallback-calories";

/**
 * POST /api/estimate-calories
 * Estimates calories for a dish using OpenAI, with fallback to lookup table
 * 
 * Body: { dishName: string, category: "food" | "drink", amount: number }
 * Returns: { calories, per100, category, source, needsManualEntry?, protein, carbs, fats }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { dishName, category, amount } = body;

    if (!dishName || !amount || amount <= 0) {
      return NextResponse.json(
        { error: "Missing or invalid fields" },
        { status: 400 }
      );
    }

    // Try OpenAI first if API key is available
    const openaiKey = process.env.OPENAI_API_KEY;
    if (openaiKey && openaiKey.length > 10) {
      try {
        const aiResult = await estimateWithOpenAI(dishName, category, amount, openaiKey);
        if (aiResult && aiResult.calories > 0) {
          return NextResponse.json({
            calories: aiResult.calories,
            protein: aiResult.protein,
            carbs: aiResult.carbs,
            fats: aiResult.fats,
            per100: aiResult.per100,
            category: aiResult.category || category,
            source: "ai",
          });
        }
      } catch (err) {
        console.error("OpenAI estimation failed, falling back:", err);
      }
    }

    // Fallback to lookup table
    const fallback = lookupCalories(dishName);
    if (fallback) {
      const totalCalories = calculateCaloriesForAmount(fallback.per100, amount);
      return NextResponse.json({
        calories: totalCalories,
        protein: calculateMacroForAmount(fallback.protein, amount),
        carbs: calculateMacroForAmount(fallback.carbs, amount),
        fats: calculateMacroForAmount(fallback.fats, amount),
        per100: fallback.per100,
        category: fallback.category,
        source: "fallback",
      });
    }

    // Nothing found — prompt manual entry
    return NextResponse.json({
      calories: 0,
      protein: 0,
      carbs: 0,
      fats: 0,
      per100: 0,
      category: category || "food",
      source: "unknown",
      needsManualEntry: true,
    });
  } catch (error) {
    console.error("Calorie estimation error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

async function estimateWithOpenAI(
  dishName: string,
  category: string,
  amount: number,
  apiKey: string
): Promise<{ calories: number; protein: number; carbs: number; fats: number; per100: number; category: string } | null> {
  const unit = category === "drink" ? "ml" : "g";

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `You are a nutrition expert. Estimate the calories and macronutrients for the given food/drink item. 
Return ONLY valid JSON in this exact format:
{"per100": <number>, "proteinPer100": <number>, "carbsPer100": <number>, "fatsPer100": <number>, "category": "<food|drink>"}
where per100 is calories per 100g (for food) or per 100ml (for drinks), and macros are in grams per 100g/ml.
Be accurate and use standard nutrition databases as reference.
If you cannot determine the food item, return {"per100": 0, "proteinPer100": 0, "carbsPer100": 0, "fatsPer100": 0, "category": "food"}.`,
        },
        {
          role: "user",
          content: `Estimate calories for: "${dishName}" (${amount}${unit})`,
        },
      ],
      temperature: 0.1,
      max_tokens: 100,
    }),
  });

  if (!response.ok) {
    console.error("OpenAI error:", response.status, await response.text());
    throw new Error(`OpenAI API error: ${response.status}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content?.trim();
  console.log("OPENAI OUTPUT:", content);

  if (!content) return null;

  try {
    // Extract JSON from the response (handle markdown code blocks)
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;

    const parsed = JSON.parse(jsonMatch[0]);
    const per100 = Number(parsed.per100);

    if (isNaN(per100) || per100 <= 0) return null;

    return {
      calories: Math.round((per100 * amount) / 100),
      protein: Math.round(((Number(parsed.proteinPer100) || 0) * amount) / 100),
      carbs: Math.round(((Number(parsed.carbsPer100) || 0) * amount) / 100),
      fats: Math.round(((Number(parsed.fatsPer100) || 0) * amount) / 100),
      per100,
      category: parsed.category || category,
    };
  } catch {
    return null;
  }
}
