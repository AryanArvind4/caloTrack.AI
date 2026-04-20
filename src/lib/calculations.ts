// ============================================
// CaloTrack AI — Core Calculations
// ============================================

/**
 * Calculate Basal Metabolic Rate using Mifflin-St Jeor Equation
 * Men:   10 × weight(kg) + 6.25 × height(cm) - 5 × age + 5
 * Women: 10 × weight(kg) + 6.25 × height(cm) - 5 × age - 161
 */
export function calculateBMR(
  weight: number,
  height: number,
  age: number,
  gender: "male" | "female"
): number {
  const base = 10 * weight + 6.25 * height - 5 * age;
  return gender === "male" ? base + 5 : base - 161;
}

/**
 * Calculate Total Daily Energy Expenditure
 * TDEE = BMR × activity multiplier
 */
export function calculateTDEE(bmr: number, activityMultiplier: number = 1.2): number {
  return Math.round(bmr * activityMultiplier);
}

/**
 * Calculate net calories for the day
 */
export function calculateNetCalories(consumed: number, burnt: number): number {
  return consumed - burnt;
}

/**
 * Calculate days to reach goal weight
 * Uses: 7,700 kcal ≈ 1kg of body weight
 * 
 * Days = |Target - Current| × 7700 / |Daily Net - Maintenance|
 * 
 * @param currentWeight - current weight in kg
 * @param targetWeight - target weight in kg
 * @param avgDailyNet - average daily net calories (consumed - burnt) over 7 days
 * @param maintenance - TDEE / maintenance calories
 * @returns number of days, or Infinity if no progress
 */
export function calculateDaysToGoal(
  currentWeight: number,
  targetWeight: number,
  avgDailyNet: number,
  maintenance: number
): number {
  const weightDiff = Math.abs(targetWeight - currentWeight);
  
  if (weightDiff < 0.1) return 0; // Already at goal
  
  const dailyDiff = Math.abs(avgDailyNet - maintenance);
  
  if (dailyDiff < 10) return Infinity; // No meaningful deficit/surplus
  
  // Check direction consistency
  const needsDeficit = targetWeight < currentWeight; // Losing weight
  const isDeficit = avgDailyNet < maintenance;
  
  // If direction is wrong, return Infinity
  if (needsDeficit && !isDeficit) return Infinity;
  if (!needsDeficit && isDeficit) return Infinity;
  
  const totalCaloriesToBurn = weightDiff * 7700;
  const days = Math.ceil(totalCaloriesToBurn / dailyDiff);
  
  return days;
}

/**
 * Format days into a human-readable string
 */
export function formatDaysToGoal(days: number): string {
  if (days === 0) return "You've reached your goal! 🎉";
  if (days === Infinity) return "Adjust your intake to make progress";
  if (days > 365) {
    const months = Math.round(days / 30);
    return `~${months} months (${days} days)`;
  }
  if (days > 30) {
    const weeks = Math.round(days / 7);
    return `~${weeks} weeks (${days} days)`;
  }
  return `${days} days`;
}

/**
 * Get the activity level label
 */
export function getActivityLabel(multiplier: number): string {
  if (multiplier <= 1.2) return "Sedentary";
  if (multiplier <= 1.375) return "Lightly Active";
  if (multiplier <= 1.55) return "Moderately Active";
  if (multiplier <= 1.725) return "Very Active";
  return "Extra Active";
}

export const ACTIVITY_LEVELS = [
  { value: 1.2, label: "Sedentary (little/no exercise)" },
  { value: 1.375, label: "Lightly Active (1-3 days/week)" },
  { value: 1.55, label: "Moderately Active (3-5 days/week)" },
  { value: 1.725, label: "Very Active (6-7 days/week)" },
  { value: 1.9, label: "Extra Active (very hard exercise)" },
];

/**
 * Calculate Ideal Daily Protein Intake (in grams)
 * Bases intake on weight goals.
 * Maintenance: ~1.8g per kg body weight
 * Cutting (Losing Weight): ~2.0g per kg (helps preserve muscle in deficit)
 * Bulking (Gaining Weight): ~1.6g per kg 
 * 
 * @param currentWeight - current weight in kg
 * @param targetWeight - target weight in kg
 * @returns daily protein recommendation in grams
 */
export function calculateIdealProtein(currentWeight: number, targetWeight: number): number {
  if (!currentWeight || currentWeight <= 0) return 0;
  
  const diff = targetWeight - currentWeight;
  
  if (Math.abs(diff) < 1) {
    // Maintenance
    return Math.round(currentWeight * 1.8);
  } else if (diff < 0) {
    // Cutting (deficit)
    return Math.round(currentWeight * 2.0);
  } else {
    // Bulking (surplus)
    return Math.round(currentWeight * 1.6);
  }
}

export type GoalMode = "cut" | "maintain" | "gain";

export interface DailyNutritionTargets {
  goalMode: GoalMode;
  calorieTarget: number;
  proteinTarget: number;
  carbTarget: number;
  fatTarget: number;
  calorieAdjustment: number;
}

export function determineGoalMode(currentWeight: number, targetWeight: number): GoalMode {
  const diff = targetWeight - currentWeight;

  if (Math.abs(diff) < 1) return "maintain";
  return diff < 0 ? "cut" : "gain";
}

export function calculateDailyNutritionTargets(
  currentWeight: number,
  targetWeight: number,
  maintenanceCalories: number
): DailyNutritionTargets {
  const goalMode = determineGoalMode(currentWeight, targetWeight);
  const safeMaintenance = Math.max(maintenanceCalories || 0, 1200);
  const weightGap = Math.abs(targetWeight - currentWeight);

  let calorieAdjustment = 0;

  if (goalMode === "cut") {
    const deficitRatio = weightGap >= 10 ? 0.2 : weightGap >= 5 ? 0.17 : 0.14;
    calorieAdjustment = -Math.min(Math.round(safeMaintenance * deficitRatio), 500);
  } else if (goalMode === "gain") {
    const surplusRatio = weightGap >= 10 ? 0.15 : weightGap >= 5 ? 0.12 : 0.1;
    calorieAdjustment = Math.min(Math.round(safeMaintenance * surplusRatio), 350);
  }

  const calorieTarget = Math.max(safeMaintenance + calorieAdjustment, 1200);
  const proteinTarget = calculateIdealProtein(currentWeight, targetWeight);

  const fatMultiplier = goalMode === "cut" ? 0.8 : goalMode === "gain" ? 1 : 0.9;
  const fatTarget = Math.max(Math.round(currentWeight * fatMultiplier), 35);

  const remainingCalories = Math.max(
    calorieTarget - proteinTarget * 4 - fatTarget * 9,
    0
  );
  const carbTarget = Math.max(Math.round(remainingCalories / 4), 50);

  return {
    goalMode,
    calorieTarget,
    proteinTarget,
    carbTarget,
    fatTarget,
    calorieAdjustment,
  };
}

export function getGoalModeLabel(goalMode: GoalMode): string {
  if (goalMode === "cut") return "Cut";
  if (goalMode === "gain") return "Gain";
  return "Maintain";
}
