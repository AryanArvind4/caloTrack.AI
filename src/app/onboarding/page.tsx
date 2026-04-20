"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { calculateBMR, calculateTDEE, ACTIVITY_LEVELS } from "@/lib/calculations";
import { validateAge, validateHeight, validateWeight, validateTargetWeight } from "@/lib/validators";
import { User, AlertCircle, ArrowLeft, ArrowRight, Check } from "lucide-react";

export default function OnboardingPage() {
  const router = useRouter();
  const supabase = createClient();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Form fields
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState<"male" | "female" | "">("");
  const [height, setHeight] = useState("");
  const [currentWeight, setCurrentWeight] = useState("");
  const [targetWeight, setTargetWeight] = useState("");
  const [activityLevel, setActivityLevel] = useState(1.2);

  // Calculated values
  const [bmr, setBmr] = useState(0);
  const [tdee, setTdee] = useState(0);

  const steps = [
    { title: "About You", desc: "Let's get to know you" },
    { title: "Your Body", desc: "Current measurements" },
    { title: "Your Goal", desc: "Where you want to be" },
    { title: "Your Plan", desc: "Here's your personalized plan" },
  ];

  function validateStep(): boolean {
    setError("");

    if (step === 0) {
      if (!name.trim()) { setError("Name is required"); return false; }
      const ageResult = validateAge(Number(age));
      if (!ageResult.valid) { setError(ageResult.error!); return false; }
      if (!gender) { setError("Please select your gender"); return false; }
    }

    if (step === 1) {
      const heightResult = validateHeight(Number(height));
      if (!heightResult.valid) { setError(heightResult.error!); return false; }
      const weightResult = validateWeight(Number(currentWeight), "Current weight");
      if (!weightResult.valid) { setError(weightResult.error!); return false; }
    }

    if (step === 2) {
      const targetResult = validateTargetWeight(Number(currentWeight), Number(targetWeight));
      if (!targetResult.valid) { setError(targetResult.error!); return false; }
    }

    return true;
  }

  function handleNext() {
    if (!validateStep()) return;

    if (step === 2) {
      // Calculate BMR and TDEE before showing results
      const calculatedBmr = calculateBMR(
        Number(currentWeight),
        Number(height),
        Number(age),
        gender as "male" | "female"
      );
      const calculatedTdee = calculateTDEE(calculatedBmr, activityLevel);
      setBmr(Math.round(calculatedBmr));
      setTdee(calculatedTdee);
    }

    setStep((s) => s + 1);
  }

  function handleBack() {
    setError("");
    setStep((s) => s - 1);
  }

  async function handleFinish() {
    setLoading(true);
    setError("");

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setError("Not authenticated");
        setLoading(false);
        return;
      }

      const { error: insertError } = await supabase.from("profiles").upsert({
        id: user.id,
        name: name.trim(),
        age: Number(age),
        gender,
        height_cm: Number(height),
        current_weight: Number(currentWeight),
        target_weight: Number(targetWeight),
        activity_multiplier: activityLevel,
        maintenance_calories: tdee,
      });

      if (insertError) {
        setError(insertError.message);
        setLoading(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="onboarding-page">
      <div className="onboarding-card glass-card-static animate-fade-in">
        {/* Progress dots */}
        <div className="onboarding-progress">
          {steps.map((_, i) => (
            <div
              key={i}
              className={`onboarding-dot ${
                i < step ? "completed" : i === step ? "active" : ""
              }`}
            />
          ))}
        </div>

        <h2 className="onboarding-step-title">{steps[step].title}</h2>
        <p className="onboarding-step-desc">{steps[step].desc}</p>

        {error && <div className="alert alert-error" style={{ marginBottom: "1.5rem" }}><AlertCircle size={16} /> {error}</div>}

        {/* Step 0: About You */}
        {step === 0 && (
          <div className="onboarding-form animate-fade-in">
            <div className="form-group">
              <label className="form-label" htmlFor="onboard-name">Name</label>
              <input
                id="onboard-name"
                className="form-input"
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="onboard-age">Age</label>
              <input
                id="onboard-age"
                type="number"
                className="form-input tabular-nums"
                placeholder="25"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                min="10"
                max="120"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Gender</label>
              <div className="gender-selector">
                <div
                  className={`gender-option ${gender === "male" ? "selected" : ""}`}
                  onClick={() => setGender("male")}
                >
                  <User size={24} className="gender-option-icon" />
                  Male
                </div>
                <div
                  className={`gender-option ${gender === "female" ? "selected" : ""}`}
                  onClick={() => setGender("female")}
                >
                  <User size={24} className="gender-option-icon" />
                  Female
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 1: Body Measurements */}
        {step === 1 && (
          <div className="onboarding-form animate-fade-in">
            <div className="form-group">
              <label className="form-label" htmlFor="onboard-height">Height (cm)</label>
              <input
                id="onboard-height"
                type="number"
                className="form-input tabular-nums"
                placeholder="170"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                min="50"
                max="280"
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="onboard-weight">Current Weight (kg)</label>
              <input
                id="onboard-weight"
                type="number"
                className="form-input tabular-nums"
                placeholder="70"
                value={currentWeight}
                onChange={(e) => setCurrentWeight(e.target.value)}
                min="20"
                max="400"
                step="0.1"
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="onboard-activity">Activity Level</label>
              <select
                id="onboard-activity"
                className="form-select"
                value={activityLevel}
                onChange={(e) => setActivityLevel(Number(e.target.value))}
              >
                {ACTIVITY_LEVELS.map((level) => (
                  <option key={level.value} value={level.value}>
                    {level.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Step 2: Goal */}
        {step === 2 && (
          <div className="onboarding-form animate-fade-in">
            <div className="form-group">
              <label className="form-label" htmlFor="onboard-target">Target Weight (kg)</label>
              <input
                id="onboard-target"
                type="number"
                className="form-input tabular-nums"
                placeholder="65"
                value={targetWeight}
                onChange={(e) => setTargetWeight(e.target.value)}
                min="20"
                max="400"
                step="0.1"
              />
            </div>
            <div style={{ padding: "1.25rem", background: "rgba(255,255,255,0.02)", borderRadius: "var(--radius-sm)", border: "1px solid rgba(255,255,255,0.05)" }}>
              <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                Current Weight: <strong style={{ color: "var(--text-primary)" }}>{currentWeight} kg</strong>
              </p>
              <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginTop: "8px" }}>
                {Number(targetWeight) < Number(currentWeight)
                  ? `You want to lose ${(Number(currentWeight) - Number(targetWeight)).toFixed(1)} kg`
                  : Number(targetWeight) > Number(currentWeight)
                  ? `You want to gain ${(Number(targetWeight) - Number(currentWeight)).toFixed(1)} kg`
                  : "Maintain current weight"}
              </p>
            </div>
          </div>
        )}

        {/* Step 3: Results */}
        {step === 3 && (
          <div className="animate-fade-in">
            <div className="stat-grid" style={{ marginBottom: "var(--space-2xl)" }}>
              <div className="stat-item" style={{ borderLeftColor: "var(--color-emerald)" }}>
                <div className="stat-value tabular-nums">{bmr}</div>
                <div className="stat-label">BMR (kcal)</div>
              </div>
              <div className="stat-item" style={{ borderLeftColor: "var(--color-warning)" }}>
                <div className="stat-value warm tabular-nums">{tdee}</div>
                <div className="stat-label">Daily Calories</div>
              </div>
            </div>
            <div style={{ padding: "1.25rem", background: "rgba(52,211,153,0.05)", borderRadius: "var(--radius-sm)", border: "1px solid rgba(52,211,153,0.2)" }}>
              <p style={{ fontSize: "0.9rem", color: "var(--text-secondary)", lineHeight: 1.6 }}>
                Your estimated maintenance is{" "}
                <strong style={{ color: "var(--color-emerald)" }}>{tdee} kcal/day</strong>.
                {Number(targetWeight) < Number(currentWeight)
                  ? " To lose weight, aim to eat below this number."
                  : Number(targetWeight) > Number(currentWeight)
                  ? " To gain weight, aim to eat above this number."
                  : " Eat around this amount to maintain your weight."}
              </p>
            </div>
          </div>
        )}

        {/* Navigation */}
        <div className="onboarding-actions">
          {step > 0 && (
            <button className="btn btn-secondary" onClick={handleBack}>
              <ArrowLeft size={16} /> Back
            </button>
          )}
          <div style={{ flex: 1 }} />
          {step < 3 ? (
            <button className="btn btn-primary" onClick={handleNext}>
              Continue <ArrowRight size={16} />
            </button>
          ) : (
            <button
              className="btn btn-primary"
              onClick={handleFinish}
              disabled={loading}
            >
              {loading ? <span className="spinner" /> : <><Check size={16} /> Go to Dashboard</>}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
