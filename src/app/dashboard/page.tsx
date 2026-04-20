"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  calculateDailyNutritionTargets,
  calculateDaysToGoal,
  getGoalModeLabel,
  calculateNetCalories,
  formatDaysToGoal,
} from "@/lib/calculations";
import {
  AlertCircle,
  Bot,
  Calendar,
  Check,
  CircleAlert,
  Dumbbell,
  Flame,
  Plus,
  Target,
  Trash2,
  Utensils,
} from "lucide-react";

interface Profile {
  name: string;
  current_weight: number;
  target_weight: number;
  maintenance_calories: number;
}

interface FoodEntry {
  id: string;
  dish_name: string;
  category: "food" | "drink";
  amount: number;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  is_ai_estimated: boolean;
  image_url: string | null;
}

interface ActivityEntry {
  id: string;
  activity_name: string;
  calories_burnt: number;
}

interface LoggedMealItem {
  dish_name: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
}

interface MealLogResponse {
  items: ReviewedMealItem[];
  totals: {
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
  };
  error?: string;
}

interface GoalMetric {
  label: string;
  current: number;
  target: number;
  unit: string;
  tone: "neutral" | "good" | "warning" | "danger";
  message: string;
}

interface ReviewedMealItem {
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

export default function DashboardPage() {
  const [supabase] = useState(() => createClient());
  const [profile, setProfile] = useState<Profile | null>(null);
  const [foodEntries, setFoodEntries] = useState<FoodEntry[]>([]);
  const [activityEntries, setActivityEntries] = useState<ActivityEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const [mealDescription, setMealDescription] = useState("");
  const [foodError, setFoodError] = useState("");
  const [foodSuccess, setFoodSuccess] = useState("");
  const [analyzingFood, setAnalyzingFood] = useState(false);
  const [savingReviewedMeal, setSavingReviewedMeal] = useState(false);
  const [reviewingFood, setReviewingFood] = useState(false);
  const [pendingMealItems, setPendingMealItems] = useState<ReviewedMealItem[]>([]);

  const [activityName, setActivityName] = useState("");
  const [caloriesBurnt, setCaloriesBurnt] = useState("");
  const [activityError, setActivityError] = useState("");
  const [addingActivity, setAddingActivity] = useState(false);

  const [avgDailyNet, setAvgDailyNet] = useState<number | null>(null);

  const today = new Date().toISOString().split("T")[0];

  const totalCaloriesIn = foodEntries.reduce((sum, entry) => sum + Number(entry.calories), 0);
  const totalCaloriesOut = activityEntries.reduce(
    (sum, entry) => sum + Number(entry.calories_burnt),
    0
  );
  const netCalories = calculateNetCalories(totalCaloriesIn, totalCaloriesOut);

  const totalProtein = foodEntries.reduce((sum, entry) => sum + Number(entry.protein || 0), 0);
  const totalCarbs = foodEntries.reduce((sum, entry) => sum + Number(entry.carbs || 0), 0);
  const totalFats = foodEntries.reduce((sum, entry) => sum + Number(entry.fats || 0), 0);

  const maintenance = profile?.maintenance_calories || 2000;
  const nutritionTargets = calculateDailyNutritionTargets(
    profile?.current_weight || 0,
    profile?.target_weight || 0,
    maintenance
  );
  const goalMode = nutritionTargets.goalMode;
  const progressClass =
    totalCaloriesIn > nutritionTargets.calorieTarget
      ? "danger"
      : totalCaloriesIn > nutritionTargets.calorieTarget * 0.85
        ? "warning"
        : "";

  const getCurrentUserId = useCallback(async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session?.user?.id ?? null;
  }, [supabase]);

  const loadData = useCallback(async () => {
    try {
      const userId = await getCurrentUserId();
      if (!userId) {
        setLoading(false);
        return;
      }

      const { data: profileData } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .single();
      if (profileData) {
        setProfile(profileData);
      }

      const { data: foods } = await supabase
        .from("food_entries")
        .select("*")
        .eq("user_id", userId)
        .eq("date", today)
        .order("created_at", { ascending: true });
      if (foods) {
        setFoodEntries(foods as FoodEntry[]);
      }

      const { data: activities } = await supabase
        .from("activity_entries")
        .select("*")
        .eq("user_id", userId)
        .eq("date", today)
        .order("created_at", { ascending: true });
      if (activities) {
        setActivityEntries(activities);
      }

      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const { data: logs } = await supabase
        .from("daily_logs")
        .select("total_calories_in, total_calories_out")
        .eq("user_id", userId)
        .gte("date", sevenDaysAgo.toISOString().split("T")[0]);

      if (logs && logs.length > 0) {
        const totalNet = logs.reduce(
          (sum, log) => sum + (Number(log.total_calories_in) - Number(log.total_calories_out)),
          0
        );
        setAvgDailyNet(totalNet / logs.length);
      } else {
        setAvgDailyNet(null);
      }
    } catch (error) {
      console.error("Failed to load dashboard data", error);
      setFoodError("We couldn't load your dashboard right now. Please refresh and try again.");
      setAvgDailyNet(null);
    } finally {
      setLoading(false);
    }
  }, [getCurrentUserId, supabase, today]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    async function updateDailyLog() {
      try {
        const userId = await getCurrentUserId();
        if (!userId) {
          return;
        }

        await supabase.from("daily_logs").upsert(
          {
            user_id: userId,
            date: today,
            total_calories_in: totalCaloriesIn,
            total_calories_out: totalCaloriesOut,
          },
          { onConflict: "user_id,date" }
        );
      } catch (error) {
        console.error("Failed to update daily log", error);
      }
    }

    if (!loading) {
      updateDailyLog();
    }
  }, [getCurrentUserId, loading, supabase, today, totalCaloriesIn, totalCaloriesOut]);

  async function handleLogMeal(e: React.FormEvent) {
    e.preventDefault();
    setFoodError("");
    setFoodSuccess("");

    if (!mealDescription.trim()) {
      setFoodError("Please describe what you ate.");
      return;
    }

    setAnalyzingFood(true);

    try {
      const response = await fetch("/api/log-meal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mealDescription, persist: false }),
      });

      const data = (await response.json()) as MealLogResponse;

      if (!response.ok) {
        setFoodError(data.error || "Failed to log meal");
        return;
      }

      setPendingMealItems(data.items);
      setReviewingFood(true);
    } catch {
      setFoodError("Failed to log meal");
    } finally {
      setAnalyzingFood(false);
    }
  }

  async function handleSaveReviewedMeal() {
    if (pendingMealItems.length === 0) {
      return;
    }

    setFoodError("");
    setFoodSuccess("");
    setSavingReviewedMeal(true);

    try {
      const response = await fetch("/api/log-meal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: pendingMealItems, persist: true }),
      });

      const data = (await response.json()) as MealLogResponse;

      if (!response.ok) {
        setFoodError(data.error || "Failed to save meal");
        return;
      }

      setMealDescription("");
      setPendingMealItems([]);
      setReviewingFood(false);
      setFoodSuccess(
        `Logged ${data.items.length} item${data.items.length === 1 ? "" : "s"} • ${data.totals.calories} kcal • Protein ${data.totals.protein}g • Carbs ${data.totals.carbs}g • Fats ${data.totals.fats}g`
      );
      await loadData();
    } catch {
      setFoodError("Failed to save meal");
    } finally {
      setSavingReviewedMeal(false);
    }
  }

  function handleUpdatePendingItem(
    index: number,
    field: "calories" | "protein" | "carbs" | "fats",
    value: string
  ) {
    const numericValue = Number(value);

    setPendingMealItems((items) =>
      items.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              [field]: Number.isFinite(numericValue) && numericValue >= 0 ? numericValue : 0,
            }
          : item
      )
    );
  }

  function handleDiscardReviewedMeal() {
    setPendingMealItems([]);
    setReviewingFood(false);
    setFoodError("");
  }

  async function handleDeleteFood(id: string) {
    await supabase.from("food_entries").delete().eq("id", id);
    await loadData();
  }

  async function handleAddActivity(e: React.FormEvent) {
    e.preventDefault();
    setActivityError("");

    if (!activityName.trim()) {
      setActivityError("Activity name is required");
      return;
    }
    if (!caloriesBurnt || Number(caloriesBurnt) <= 0) {
      setActivityError("Calories burnt must be positive");
      return;
    }
    if (Number(caloriesBurnt) > 10000) {
      setActivityError("Value seems unrealistic");
      return;
    }

    setAddingActivity(true);

    const userId = await getCurrentUserId();
    if (!userId) {
      setAddingActivity(false);
      return;
    }

    const { error } = await supabase.from("activity_entries").insert({
      user_id: userId,
      date: today,
      activity_name: activityName.trim(),
      calories_burnt: Number(caloriesBurnt),
    });

    if (error) {
      setActivityError(error.message);
    } else {
      setActivityName("");
      setCaloriesBurnt("");
      await loadData();
    }

    setAddingActivity(false);
  }

  async function handleDeleteActivity(id: string) {
    await supabase.from("activity_entries").delete().eq("id", id);
    await loadData();
  }

  if (loading) {
    return (
      <div className="loading-overlay">
        <div className="spinner spinner-lg" />
      </div>
    );
  }

  const daysToGoal = calculateDaysToGoal(
    profile?.current_weight || 0,
    profile?.target_weight || 0,
    avgDailyNet !== null ? avgDailyNet : netCalories,
    maintenance
  );

  const weightDiff = Math.abs((profile?.target_weight || 0) - (profile?.current_weight || 0));
  const weightProgress = weightDiff > 0 ? 0 : 100;
  const idealCalories = nutritionTargets.calorieTarget;
  const idealProtein = nutritionTargets.proteinTarget;
  const idealCarbs = nutritionTargets.carbTarget;
  const idealFats = nutritionTargets.fatTarget;
  const goalModeLabel = getGoalModeLabel(goalMode);
  const calorieTargetProgress = Math.min((totalCaloriesIn / idealCalories) * 100, 100);

  const goalMetrics: GoalMetric[] = [
    getGoalMetric("Calories", totalCaloriesIn, idealCalories, "kcal", goalMode),
    getGoalMetric("Protein", totalProtein, idealProtein, "g", goalMode),
    getGoalMetric("Carbohydrates", totalCarbs, idealCarbs, "g", goalMode),
    getGoalMetric("Fats", totalFats, idealFats, "g", goalMode),
  ];
  const priorityWarnings = goalMetrics.filter(
    (metric) => metric.tone === "warning" || metric.tone === "danger"
  );

  return (
    <div className="animate-fade-in">
      <div className="dashboard-header">
        <div className="dashboard-greeting">
          <h1>Hello, {profile?.name || "there"}</h1>
          <p>
            {new Date().toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </p>
        </div>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <span className={`badge ${goalMode === "cut" ? "badge-warning" : goalMode === "gain" ? "badge-success" : "badge-info"}`}>
            Goal: {goalModeLabel}
          </span>
          <span className="badge badge-info">Maintenance: {maintenance} kcal</span>
        </div>
      </div>

      <div
        className="glass-card-static"
        style={{
          padding: "var(--space-2xl)",
          marginBottom: "var(--space-xl)",
          background: "rgba(255,255,255,0.01)",
        }}
      >
        <div className="stat-grid">
          <div className="stat-item" style={{ borderLeftColor: "var(--color-info)" }}>
            <div className="stat-value">{totalCaloriesIn}</div>
            <div className="stat-label">Consumed</div>
          </div>
          <div className="stat-item" style={{ borderLeftColor: "var(--color-warning)" }}>
            <div className="stat-value warm">{totalCaloriesOut}</div>
            <div className="stat-label">Burnt</div>
          </div>
          <div className="stat-item" style={{ borderLeftColor: "var(--color-emerald)" }}>
            <div className="stat-value purple">{netCalories}</div>
            <div className="stat-label">Net Cal.</div>
          </div>
          <div className="stat-item" style={{ borderLeftColor: "rgba(255,255,255,0.2)" }}>
            <div
              className="stat-value"
              style={{ fontSize: "1.2rem", fontWeight: 500, letterSpacing: "-0.01em" }}
            >
              {formatDaysToGoal(daysToGoal)}
            </div>
            <div className="stat-label">To Goal</div>
          </div>
        </div>

        <div style={{ marginTop: "var(--space-xl)", display: "flex", gap: "1rem" }}>
          <div className="macro-stat-card">
            <div className="macro-stat-label">Protein</div>
            <div className="tabular-nums macro-stat-value">{totalProtein}g</div>
            <div className="macro-stat-meta">Target {idealProtein}g</div>
          </div>
          <div className="macro-stat-card">
            <div className="macro-stat-label">Carbs</div>
            <div className="tabular-nums macro-stat-value">{totalCarbs}g</div>
            <div className="macro-stat-meta">Target {idealCarbs}g</div>
          </div>
          <div className="macro-stat-card">
            <div className="macro-stat-label">Fats</div>
            <div className="tabular-nums macro-stat-value">{totalFats}g</div>
            <div className="macro-stat-meta">Target {idealFats}g</div>
          </div>
        </div>

        <div style={{ marginTop: "var(--space-xl)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
            <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>
              Daily Intake
            </span>
            <span
              className="tabular-nums"
              style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}
            >
              {totalCaloriesIn} / {idealCalories} kcal
            </span>
          </div>
          <div className="progress-container">
            <div
              className={`progress-fill ${progressClass}`}
              style={{ width: `${Math.min(calorieTargetProgress, 100)}%` }}
            />
          </div>
        </div>

        {profile && (
          <div style={{ marginTop: "var(--space-lg)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
              <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                Weight Goal
              </span>
              <span
                className="tabular-nums"
                style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}
              >
                {profile.current_weight} kg → {profile.target_weight} kg
              </span>
            </div>
            <div className="progress-container">
              <div
                className="progress-fill"
                style={{
                  width: `${weightProgress}%`,
                  background: "rgba(255,255,255,0.4)",
                  boxShadow: "none",
                }}
              />
            </div>
          </div>
        )}

        <div className="goal-plan-banner">
          <div>
            <div className="goal-plan-title">
              <Flame size={16} /> {goalModeLabel} Plan
            </div>
            <div className="goal-plan-copy">
              {goalMode === "cut"
                ? `Aim for about ${idealCalories} kcal, prioritizing high protein to preserve muscle while losing weight.`
                : goalMode === "gain"
                  ? `Aim for about ${idealCalories} kcal with enough carbs and fats to support a controlled surplus.`
                  : `Stay close to ${idealCalories} kcal to maintain your current weight and keep your nutrition balanced.`}
            </div>
          </div>
          <div className="goal-plan-meta">
            <span className="goal-plan-stat">
              {nutritionTargets.calorieAdjustment === 0
                ? "Maintenance level"
                : `${nutritionTargets.calorieAdjustment > 0 ? "+" : ""}${nutritionTargets.calorieAdjustment} kcal`}
            </span>
            <span className="goal-plan-stat">Protein {idealProtein}g</span>
            <span className="goal-plan-stat">Carbs {idealCarbs}g</span>
            <span className="goal-plan-stat">Fats {idealFats}g</span>
          </div>
        </div>
      </div>

      <div className="goal-metrics-grid">
        {goalMetrics.map((metric) => {
          const ratio = metric.target > 0 ? Math.min((metric.current / metric.target) * 100, 100) : 0;
          return (
            <div key={metric.label} className="glass-card-static goal-metric-card">
              <div className="goal-metric-header">
                <div className="goal-metric-name">{metric.label}</div>
                <div className={`goal-metric-badge tone-${metric.tone}`}>{metric.message}</div>
              </div>
              <div className="goal-metric-value tabular-nums">
                {metric.current}
                <span className="goal-metric-unit">{metric.unit}</span>
              </div>
              <div className="goal-metric-target">
                Target {metric.target}
                {metric.unit}
              </div>
              <div className="progress-container goal-metric-progress">
                <div className={`progress-fill ${metric.tone === "danger" ? "danger" : metric.tone === "warning" ? "warning" : ""}`} style={{ width: `${ratio}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      {priorityWarnings.length > 0 && (
        <div className="alert alert-warning dashboard-warning-strip">
          <CircleAlert size={18} />
          <div>
            {priorityWarnings.map((metric) => `${metric.label}: ${metric.message}`).join(" • ")}
          </div>
        </div>
      )}

      <div className="dashboard-grid">
        <div className="glass-card-static dashboard-card" style={{ gridColumn: "span 7" }}>
          <div className="dashboard-card-header">
            <div className="dashboard-card-title">
              <Utensils size={18} /> Log Food
            </div>
          </div>

          <form onSubmit={handleLogMeal}>
            {foodError && (
              <div className="alert alert-error" style={{ marginBottom: "1rem" }}>
                <AlertCircle size={16} /> {foodError}
              </div>
            )}

            {foodSuccess && (
              <div className="alert alert-success" style={{ marginBottom: "1rem" }}>
                <Check size={16} /> {foodSuccess}
              </div>
            )}

            <div className="form-group" style={{ marginBottom: "1.25rem" }}>
              <label className="form-label" htmlFor="meal-description">
                Meal Description
              </label>
              <textarea
                id="meal-description"
                className="meal-textarea"
                placeholder="e.g., 4 boiled eggs and 200g of chicken breast"
                value={mealDescription}
                onChange={(e) => setMealDescription(e.target.value)}
                rows={4}
              />
            </div>

            <div className="food-log-helper">
              <Bot size={16} />
              OpenAI parses your meal, Open Food Facts enriches it, and you can review or edit the nutrition details before saving.
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-full btn-lg"
              disabled={analyzingFood || savingReviewedMeal || !mealDescription.trim()}
              style={{ marginTop: "1rem" }}
            >
              {analyzingFood ? <span className="spinner" /> : <><Plus size={18} /> Analyze Meal with AI</>}
            </button>
          </form>

          {reviewingFood && pendingMealItems.length > 0 && (
            <div className="meal-review-panel">
              <div className="section-title">Review Before Saving</div>
              <div className="meal-review-copy">
                Update any calories or macros if the food label on the package differs from the AI estimate.
              </div>

              <div className="meal-review-list">
                {pendingMealItems.map((item, index) => (
                  <div key={`${item.dish_name}-${index}`} className="meal-review-card">
                    <div className="entry-item-shell">
                      {item.image_url ? (
                        <Image
                          src={item.image_url}
                          alt={item.dish_name}
                          className="food-entry-thumb"
                          width={52}
                          height={52}
                        />
                      ) : (
                        <div className="food-entry-thumb food-entry-thumb-fallback">
                          <Utensils size={18} />
                        </div>
                      )}

                      <div className="entry-item-info">
                        <div className="entry-item-name">{item.dish_name}</div>
                        <div className="entry-item-detail">
                          {item.amount}
                          {item.category === "drink" ? "ml" : "g"} •
                          {item.source === "open_food_facts" ? " Open Food Facts" : " AI estimate"}
                        </div>
                      </div>
                    </div>

                    <div className="meal-review-grid">
                      <div className="form-group">
                        <label className="form-label" htmlFor={`review-calories-${index}`}>
                          Calories
                        </label>
                        <input
                          id={`review-calories-${index}`}
                          type="number"
                          className="form-input tabular-nums review-input"
                          value={item.calories}
                          onChange={(e) => handleUpdatePendingItem(index, "calories", e.target.value)}
                          min="0"
                          step="1"
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label" htmlFor={`review-protein-${index}`}>
                          Protein (g)
                        </label>
                        <input
                          id={`review-protein-${index}`}
                          type="number"
                          className="form-input tabular-nums review-input"
                          value={item.protein}
                          onChange={(e) => handleUpdatePendingItem(index, "protein", e.target.value)}
                          min="0"
                          step="0.1"
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label" htmlFor={`review-carbs-${index}`}>
                          Carbs (g)
                        </label>
                        <input
                          id={`review-carbs-${index}`}
                          type="number"
                          className="form-input tabular-nums review-input"
                          value={item.carbs}
                          onChange={(e) => handleUpdatePendingItem(index, "carbs", e.target.value)}
                          min="0"
                          step="0.1"
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label" htmlFor={`review-fats-${index}`}>
                          Fats (g)
                        </label>
                        <input
                          id={`review-fats-${index}`}
                          type="number"
                          className="form-input tabular-nums review-input"
                          value={item.fats}
                          onChange={(e) => handleUpdatePendingItem(index, "fats", e.target.value)}
                          min="0"
                          step="0.1"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="meal-review-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleDiscardReviewedMeal}
                  disabled={savingReviewedMeal}
                >
                  Discard Review
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleSaveReviewedMeal}
                  disabled={savingReviewedMeal}
                >
                  {savingReviewedMeal ? <span className="spinner" /> : "Save Meal Entries"}
                </button>
              </div>
            </div>
          )}

          {foodEntries.length > 0 ? (
            <div style={{ marginTop: "var(--space-2xl)" }}>
              <div className="section-title">Today&apos;s Food</div>
              <div className="entry-list">
                {foodEntries.map((entry) => (
                  <div key={entry.id} className="entry-item">
                    <div className="entry-item-shell">
                      {entry.image_url ? (
                        <Image
                          src={entry.image_url}
                          alt={entry.dish_name}
                          className="food-entry-thumb"
                          width={52}
                          height={52}
                        />
                      ) : (
                        <div className="food-entry-thumb food-entry-thumb-fallback">
                          <Utensils size={18} />
                        </div>
                      )}

                      <div className="entry-item-info">
                        <div className="entry-item-name">{entry.dish_name}</div>
                        <div className="entry-item-detail">
                          {entry.amount}
                          {entry.category === "drink" ? "ml" : "g"} •
                          {entry.is_ai_estimated ? (
                            <span
                              style={{ display: "flex", alignItems: "center", gap: "4px" }}
                            >
                              <Bot size={12} /> Estimated Nutrients
                            </span>
                          ) : (
                            <span
                              style={{ display: "flex", alignItems: "center", gap: "4px" }}
                            >
                              <Check size={12} /> Open Food Facts
                            </span>
                          )}
                        </div>
                        <div className="food-nutrient-grid">
                          <div className="food-nutrient-cell">
                            <span className="food-nutrient-label">Protein</span>
                            <span className="food-nutrient-value tabular-nums">{entry.protein}g</span>
                          </div>
                          <div className="food-nutrient-cell">
                            <span className="food-nutrient-label">Carbs</span>
                            <span className="food-nutrient-value tabular-nums">{entry.carbs}g</span>
                          </div>
                          <div className="food-nutrient-cell">
                            <span className="food-nutrient-label">Fats</span>
                            <span className="food-nutrient-value tabular-nums">{entry.fats}g</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                      <div className="entry-item-calories tabular-nums">{entry.calories} kcal</div>
                      <button
                        className="entry-item-delete"
                        onClick={() => handleDeleteFood(entry.id)}
                        title="Delete entry"
                        type="button"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="empty-state" style={{ paddingTop: "var(--space-xl)" }}>
              <Utensils size={48} strokeWidth={1} className="empty-state-icon" />
              <div className="empty-state-text">
                Describe your meal naturally and we&apos;ll break it into items, fetch macros,
                and log it for you.
              </div>
            </div>
          )}
        </div>

        <div
          className="glass-card-static dashboard-card"
          style={{ gridColumn: "span 5", display: "flex", flexDirection: "column" }}
        >
          <div className="dashboard-card-header">
            <div className="dashboard-card-title">
              <Dumbbell size={18} /> Log Activity
            </div>
          </div>

          <form onSubmit={handleAddActivity}>
            {activityError && (
              <div className="alert alert-error" style={{ marginBottom: "1rem" }}>
                <AlertCircle size={16} /> {activityError}
              </div>
            )}

            <div className="form-group" style={{ marginBottom: "1.25rem" }}>
              <label className="form-label" htmlFor="activity-name">
                Activity
              </label>
              <input
                id="activity-name"
                className="form-input"
                placeholder="e.g., Running 30 min"
                value={activityName}
                onChange={(e) => setActivityName(e.target.value)}
              />
            </div>

            <div className="form-group" style={{ marginBottom: "1.25rem" }}>
              <label className="form-label" htmlFor="calories-burnt">
                Calories Burnt (kcal)
              </label>
              <input
                id="calories-burnt"
                type="number"
                className="form-input tabular-nums"
                placeholder="300"
                value={caloriesBurnt}
                onChange={(e) => setCaloriesBurnt(e.target.value)}
                min="1"
                max="10000"
              />
            </div>

            <button
              type="submit"
              className="btn btn-secondary btn-full"
              disabled={addingActivity}
              style={{ marginTop: "0.5rem" }}
            >
              {addingActivity ? <span className="spinner" /> : <><Plus size={18} /> Add Activity</>}
            </button>
          </form>

          {activityEntries.length > 0 && (
            <div style={{ marginTop: "var(--space-2xl)" }}>
              <div className="section-title">Today&apos;s Activities</div>
              <div className="entry-list">
                {activityEntries.map((entry) => (
                  <div key={entry.id} className="entry-item">
                    <div className="entry-item-info">
                      <div className="entry-item-name">{entry.activity_name}</div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                      <div
                        className="entry-item-calories tabular-nums"
                        style={{ color: "var(--color-warning)" }}
                      >
                        -{entry.calories_burnt} kcal
                      </div>
                      <button
                        className="entry-item-delete"
                        onClick={() => handleDeleteActivity(entry.id)}
                        title="Delete entry"
                        type="button"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activityEntries.length === 0 && (
            <div className="empty-state" style={{ flex: 1 }}>
              <Dumbbell size={48} strokeWidth={1} className="empty-state-icon" />
              <div className="empty-state-text">
                Log your exercises and activities to track calories burnt
              </div>
            </div>
          )}

          <div
            style={{
              marginTop: "var(--space-xl)",
              padding: "var(--space-lg)",
              background: "rgba(52,211,153,0.02)",
              borderRadius: "var(--radius-md)",
              border: "1px solid rgba(52,211,153,0.1)",
            }}
          >
            <div className="section-title" style={{ marginBottom: "var(--space-md)" }}>
              <Calendar size={16} /> Progress Predictor
            </div>
            <div className="prediction-display">
              {daysToGoal === 0 ? (
                <div className="prediction-days" style={{ fontSize: "1.5rem" }}>
                  <Target size={32} className="text-emerald-400" />
                </div>
              ) : daysToGoal === Infinity ? (
                <div className="prediction-days" style={{ fontSize: "1.2rem", color: "var(--text-tertiary)" }}>
                  —
                </div>
              ) : (
                <div className="prediction-days">{daysToGoal}</div>
              )}
              <div className="prediction-info">
                <div className="prediction-label">{formatDaysToGoal(daysToGoal)}</div>
                <div className="prediction-note">
                  {avgDailyNet !== null ? "Based on your 7-day average" : "Based on today's data"}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function getGoalMetric(
  label: string,
  current: number,
  target: number,
  unit: string,
  goalMode: "cut" | "maintain" | "gain"
): GoalMetric {
  if (target <= 0) {
    return {
      label,
      current,
      target,
      unit,
      tone: "neutral",
      message: "No target yet",
    };
  }

  const ratio = current / target;
  const difference = Math.round(Math.abs(target - current));
  const overBy = Math.round(Math.abs(current - target));

  if (label === "Protein") {
    if (ratio >= 1) {
      return { label, current, target, unit, tone: "good", message: "Protein target met" };
    }
    if (ratio >= 0.75) {
      return {
        label,
        current,
        target,
        unit,
        tone: "warning",
        message: `${difference}${unit} to go`,
      };
    }
    return {
      label,
      current,
      target,
      unit,
      tone: "danger",
      message: `Low by ${difference}${unit}`,
    };
  }

  if (ratio > 1.15) {
    return {
      label,
      current,
      target,
      unit,
      tone: goalMode === "gain" && label !== "Calories" ? "warning" : "danger",
      message: `Over by ${overBy}${unit}`,
    };
  }

  if (ratio >= 0.9) {
    return { label, current, target, unit, tone: "good", message: "On track" };
  }

  if (ratio >= 0.65) {
    return {
      label,
      current,
      target,
      unit,
      tone: "warning",
      message: `${difference}${unit} remaining`,
    };
  }

  return {
    label,
    current,
    target,
    unit,
    tone: "danger",
    message: `${difference}${unit} remaining`,
  };
}
