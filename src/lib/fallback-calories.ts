// ============================================
// CaloTrack AI — Fallback Calorie Lookup Table
// Calories per 100g (food) or per 100ml (drink)
// ============================================

export interface FallbackEntry {
  calories: number;
  category: "food" | "drink";
  per100: number; // calories per 100g or 100ml
  protein?: number;
  carbs?: number;
  fats?: number;
}


const CALORIE_TABLE: Record<string, FallbackEntry> = {
  // === Common Foods ===
  "rice": { calories: 130, category: "food", per100: 130 },
  "white rice": { calories: 130, category: "food", per100: 130 },
  "brown rice": { calories: 112, category: "food", per100: 112 },
  "fried rice": { calories: 163, category: "food", per100: 163 },
  "pasta": { calories: 131, category: "food", per100: 131 },
  "spaghetti": { calories: 131, category: "food", per100: 131 },
  "noodles": { calories: 138, category: "food", per100: 138 },
  "bread": { calories: 265, category: "food", per100: 265 },
  "white bread": { calories: 265, category: "food", per100: 265 },
  "whole wheat bread": { calories: 247, category: "food", per100: 247 },
  "toast": { calories: 313, category: "food", per100: 313 },
  "oatmeal": { calories: 68, category: "food", per100: 68 },
  "cereal": { calories: 379, category: "food", per100: 379 },
  "granola": { calories: 471, category: "food", per100: 471 },

  // === Proteins ===
  "chicken breast": { calories: 165, category: "food", per100: 165 },
  "chicken": { calories: 239, category: "food", per100: 239 },
  "grilled chicken": { calories: 165, category: "food", per100: 165 },
  "fried chicken": { calories: 307, category: "food", per100: 307 },
  "chicken wings": { calories: 290, category: "food", per100: 290 },
  "chicken tikka": { calories: 148, category: "food", per100: 148 },
  "beef": { calories: 250, category: "food", per100: 250 },
  "steak": { calories: 271, category: "food", per100: 271 },
  "ground beef": { calories: 254, category: "food", per100: 254 },
  "pork": { calories: 242, category: "food", per100: 242 },
  "lamb": { calories: 294, category: "food", per100: 294 },
  "fish": { calories: 206, category: "food", per100: 206 },
  "salmon": { calories: 208, category: "food", per100: 208 },
  "tuna": { calories: 132, category: "food", per100: 132 },
  "shrimp": { calories: 99, category: "food", per100: 99 },
  "egg": { calories: 155, category: "food", per100: 155, protein: 13, carbs: 1, fats: 11 },
  "boiled egg": { calories: 155, category: "food", per100: 155, protein: 13, carbs: 1, fats: 11  },
  "scrambled eggs": { calories: 149, category: "food", per100: 149, protein: 10, carbs: 2, fats: 11  },
  "omelette": { calories: 154, category: "food", per100: 154, protein: 11, carbs: 1, fats: 12  },
  "tofu": { calories: 76, category: "food", per100: 76 },
  "paneer": { calories: 265, category: "food", per100: 265 },

  // === Popular Dishes ===
  "pizza": { calories: 266, category: "food", per100: 266 },
  "burger": { calories: 295, category: "food", per100: 295 },
  "cheeseburger": { calories: 303, category: "food", per100: 303 },
  "hot dog": { calories: 290, category: "food", per100: 290 },
  "sandwich": { calories: 250, category: "food", per100: 250 },
  "tacos": { calories: 226, category: "food", per100: 226 },
  "burrito": { calories: 206, category: "food", per100: 206 },
  "sushi": { calories: 143, category: "food", per100: 143 },
  "biryani": { calories: 146, category: "food", per100: 146 },
  "curry": { calories: 125, category: "food", per100: 125 },
  "chicken curry": { calories: 125, category: "food", per100: 125 },
  "dal": { calories: 104, category: "food", per100: 104 },
  "dhal": { calories: 104, category: "food", per100: 104 },
  "roti": { calories: 297, category: "food", per100: 297 },
  "naan": { calories: 262, category: "food", per100: 262 },
  "dosa": { calories: 168, category: "food", per100: 168 },
  "idli": { calories: 58, category: "food", per100: 58 },
  "samosa": { calories: 262, category: "food", per100: 262 },
  "spring roll": { calories: 221, category: "food", per100: 221 },
  "french fries": { calories: 312, category: "food", per100: 312 },
  "fries": { calories: 312, category: "food", per100: 312 },
  "nachos": { calories: 346, category: "food", per100: 346 },
  "mac and cheese": { calories: 164, category: "food", per100: 164 },
  "lasagna": { calories: 135, category: "food", per100: 135 },
  "stir fry": { calories: 117, category: "food", per100: 117 },
  "soup": { calories: 40, category: "food", per100: 40 },
  "chicken soup": { calories: 36, category: "food", per100: 36 },

  // === Fruits ===
  "apple": { calories: 52, category: "food", per100: 52 },
  "banana": { calories: 89, category: "food", per100: 89 },
  "orange": { calories: 47, category: "food", per100: 47 },
  "mango": { calories: 60, category: "food", per100: 60 },
  "grapes": { calories: 69, category: "food", per100: 69 },
  "watermelon": { calories: 30, category: "food", per100: 30 },
  "strawberry": { calories: 32, category: "food", per100: 32 },
  "avocado": { calories: 160, category: "food", per100: 160 },
  "blueberry": { calories: 57, category: "food", per100: 57 },
  "pineapple": { calories: 50, category: "food", per100: 50 },

  // === Vegetables ===
  "salad": { calories: 20, category: "food", per100: 20 },
  "broccoli": { calories: 34, category: "food", per100: 34 },
  "spinach": { calories: 23, category: "food", per100: 23 },
  "potato": { calories: 77, category: "food", per100: 77 },
  "sweet potato": { calories: 86, category: "food", per100: 86 },
  "corn": { calories: 86, category: "food", per100: 86 },
  "carrot": { calories: 41, category: "food", per100: 41 },
  "tomato": { calories: 18, category: "food", per100: 18 },

  // === Snacks & Desserts ===
  "chocolate": { calories: 546, category: "food", per100: 546 },
  "dark chocolate": { calories: 598, category: "food", per100: 598 },
  "ice cream": { calories: 207, category: "food", per100: 207 },
  "cake": { calories: 347, category: "food", per100: 347 },
  "cookie": { calories: 488, category: "food", per100: 488 },
  "cookies": { calories: 488, category: "food", per100: 488 },
  "donut": { calories: 452, category: "food", per100: 452 },
  "brownie": { calories: 405, category: "food", per100: 405 },
  "chips": { calories: 536, category: "food", per100: 536 },
  "popcorn": { calories: 375, category: "food", per100: 375 },
  "peanuts": { calories: 567, category: "food", per100: 567 },
  "almonds": { calories: 579, category: "food", per100: 579 },
  "yogurt": { calories: 59, category: "food", per100: 59 },
  "greek yogurt": { calories: 97, category: "food", per100: 97 },
  "cheese": { calories: 402, category: "food", per100: 402 },
  "butter": { calories: 717, category: "food", per100: 717 },
  "peanut butter": { calories: 588, category: "food", per100: 588 },

  // === Drinks ===
  "water": { calories: 0, category: "drink", per100: 0 },
  "coffee": { calories: 2, category: "drink", per100: 2 },
  "black coffee": { calories: 2, category: "drink", per100: 2 },
  "latte": { calories: 56, category: "drink", per100: 56 },
  "cappuccino": { calories: 45, category: "drink", per100: 45 },
  "tea": { calories: 1, category: "drink", per100: 1 },
  "green tea": { calories: 1, category: "drink", per100: 1 },
  "milk": { calories: 42, category: "drink", per100: 42 },
  "whole milk": { calories: 61, category: "drink", per100: 61 },
  "skim milk": { calories: 34, category: "drink", per100: 34 },
  "orange juice": { calories: 45, category: "drink", per100: 45 },
  "apple juice": { calories: 46, category: "drink", per100: 46 },
  "smoothie": { calories: 54, category: "drink", per100: 54 },
  "protein shake": { calories: 80, category: "drink", per100: 80 },
  "coca cola": { calories: 42, category: "drink", per100: 42 },
  "coke": { calories: 42, category: "drink", per100: 42 },
  "pepsi": { calories: 41, category: "drink", per100: 41 },
  "soda": { calories: 41, category: "drink", per100: 41 },
  "sprite": { calories: 39, category: "drink", per100: 39 },
  "beer": { calories: 43, category: "drink", per100: 43 },
  "wine": { calories: 83, category: "drink", per100: 83 },
  "red wine": { calories: 85, category: "drink", per100: 85 },
  "white wine": { calories: 82, category: "drink", per100: 82 },
  "whiskey": { calories: 250, category: "drink", per100: 250 },
  "vodka": { calories: 231, category: "drink", per100: 231 },
  "energy drink": { calories: 45, category: "drink", per100: 45 },
  "milkshake": { calories: 112, category: "drink", per100: 112 },
  "hot chocolate": { calories: 77, category: "drink", per100: 77 },
  "coconut water": { calories: 19, category: "drink", per100: 19 },
  "lemonade": { calories: 40, category: "drink", per100: 40 },
  "iced tea": { calories: 33, category: "drink", per100: 33 },
  "lassi": { calories: 72, category: "drink", per100: 72 },
  "chai": { calories: 30, category: "drink", per100: 30 },
};

/**
 * Look up calories from the fallback table
 * Performs case-insensitive matching with fuzzy fallback
 */
export function lookupCalories(dishName: string): FallbackEntry | null {
  const normalized = dishName.toLowerCase().trim();
  
  // Exact match
  if (CALORIE_TABLE[normalized]) {
    return CALORIE_TABLE[normalized];
  }
  
  // Partial match — find entries that contain or are contained by the input
  for (const [key, entry] of Object.entries(CALORIE_TABLE)) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return entry;
    }
  }
  
  return null;
}

/**
 * Calculate actual calories based on amount
 */
export function calculateCaloriesForAmount(per100: number, amount: number): number {
  return Math.round((per100 * amount) / 100);
}

/**
 * Calculate actual macros based on amount
 */
export function calculateMacroForAmount(macroPer100: number | undefined, amount: number): number {
  if (macroPer100 === undefined) return 0;
  return Math.round((macroPer100 * amount) / 100);
}
