"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { calculateBMR, calculateTDEE, ACTIVITY_LEVELS, getActivityLabel, calculateIdealProtein } from "@/lib/calculations";
import { validateAge, validateHeight, validateWeight, validateTargetWeight } from "@/lib/validators";
import { AlertCircle, Check, UserPen, BarChart2, Scale, Beef } from "lucide-react";

interface ProfileData {
  name: string;
  age: number;
  gender: "male" | "female";
  height_cm: number;
  current_weight: number;
  target_weight: number;
  activity_multiplier: number;
  maintenance_calories: number;
}

export default function ProfilePage() {
  const supabase = createClient();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Editable fields
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState<"male" | "female">("male");
  const [height, setHeight] = useState("");
  const [currentWeight, setCurrentWeight] = useState("");
  const [targetWeight, setTargetWeight] = useState("");
  const [activityLevel, setActivityLevel] = useState(1.2);

  // Weight logging
  const [todayWeight, setTodayWeight] = useState("");
  const [loggingWeight, setLoggingWeight] = useState(false);

  const loadProfile = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (data) {
      setProfile(data);
      setName(data.name || "");
      setAge(String(data.age || ""));
      setGender(data.gender || "male");
      setHeight(String(data.height_cm || ""));
      setCurrentWeight(String(data.current_weight || ""));
      setTargetWeight(String(data.target_weight || ""));
      setActivityLevel(data.activity_multiplier || 1.2);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");

    // Validate
    const ageResult = validateAge(Number(age));
    if (!ageResult.valid) { setError(ageResult.error!); return; }
    const heightResult = validateHeight(Number(height));
    if (!heightResult.valid) { setError(heightResult.error!); return; }
    const weightResult = validateWeight(Number(currentWeight), "Current weight");
    if (!weightResult.valid) { setError(weightResult.error!); return; }
    const targetResult = validateTargetWeight(Number(currentWeight), Number(targetWeight));
    if (!targetResult.valid) { setError(targetResult.error!); return; }

    setSaving(true);

    const bmr = calculateBMR(Number(currentWeight), Number(height), Number(age), gender);
    const tdee = calculateTDEE(bmr, activityLevel);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { error: updateError } = await supabase
      .from("profiles")
      .update({
        name: name.trim(),
        age: Number(age),
        gender,
        height_cm: Number(height),
        current_weight: Number(currentWeight),
        target_weight: Number(targetWeight),
        activity_multiplier: activityLevel,
        maintenance_calories: tdee,
        updated_at: new Date().toISOString(),
      })
      .eq("id", user.id);

    if (updateError) {
      setError(updateError.message);
    } else {
      setSuccess("Profile updated successfully!");
      await loadProfile();
    }
    setSaving(false);
  }

  async function handleLogWeight(e: React.FormEvent) {
    e.preventDefault();
    if (!todayWeight || Number(todayWeight) <= 0) return;

    setLoggingWeight(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const today = new Date().toISOString().split("T")[0];

    const { error } = await supabase
      .from("daily_logs")
      .upsert(
        {
          user_id: user.id,
          date: today,
          weight_entry: Number(todayWeight),
        },
        { onConflict: "user_id,date" }
      );

    if (!error) {
      // Also update current weight in profile
      await supabase
        .from("profiles")
        .update({ current_weight: Number(todayWeight), updated_at: new Date().toISOString() })
        .eq("id", user.id);

      setTodayWeight("");
      setSuccess("Weight logged!");
      await loadProfile();
    }
    setLoggingWeight(false);
  }

  if (loading) {
    return (
      <div className="loading-overlay">
        <div className="spinner spinner-lg" />
      </div>
    );
  }

  const bmr = profile
    ? Math.round(calculateBMR(Number(currentWeight) || profile.current_weight, Number(height) || profile.height_cm, Number(age) || profile.age, gender))
    : 0;
  const tdee = Math.round(calculateTDEE(bmr, activityLevel));
  const idealProtein = profile ? calculateIdealProtein(Number(currentWeight) || profile.current_weight, Number(targetWeight) || profile.target_weight) : 0;

  return (
    <div className="animate-fade-in">
      <div className="dashboard-header">
        <div className="dashboard-greeting">
          <h1><UserPen size={28} className="inline-block mr-2 text-emerald-400" /> Profile</h1>
          <p>Manage your goals and measurements</p>
        </div>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: "1.5rem" }}><AlertCircle size={18} /> {error}</div>}
      {success && <div className="alert alert-success" style={{ marginBottom: "1.5rem" }}><Check size={18} /> {success}</div>}

      <div className="profile-grid">
        {/* Edit Profile Form */}
        <div className="glass-card-static profile-card">
          <div className="dashboard-card-header">
            <div className="dashboard-card-title"><UserPen size={18} /> Edit Profile</div>
          </div>

          <form className="profile-form" onSubmit={handleSaveProfile}>
            <div className="form-group">
              <label className="form-label" htmlFor="profile-name">Name</label>
              <input
                id="profile-name"
                className="form-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="profile-age">Age</label>
                <input
                  id="profile-age"
                  type="number"
                  className="form-input tabular-nums"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="profile-gender">Gender</label>
                <select
                  id="profile-gender"
                  className="form-select"
                  value={gender}
                  onChange={(e) => setGender(e.target.value as "male" | "female")}
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="profile-height">Height (cm)</label>
              <input
                id="profile-height"
                type="number"
                className="form-input tabular-nums"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="profile-weight">Current Weight (kg)</label>
                <input
                  id="profile-weight"
                  type="number"
                  className="form-input tabular-nums"
                  value={currentWeight}
                  onChange={(e) => setCurrentWeight(e.target.value)}
                  step="0.1"
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="profile-target">Target Weight (kg)</label>
                <input
                  id="profile-target"
                  type="number"
                  className="form-input tabular-nums"
                  value={targetWeight}
                  onChange={(e) => setTargetWeight(e.target.value)}
                  step="0.1"
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="profile-activity">Activity Level</label>
              <select
                id="profile-activity"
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

            <button type="submit" className="btn btn-primary btn-full btn-lg" disabled={saving}>
              {saving ? <span className="spinner" /> : "Save Profile"}
            </button>
          </form>
        </div>

        {/* Stats & Weight Log */}
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-xl)" }}>
          {/* Current Stats */}
          <div className="glass-card-static profile-card">
            <div className="dashboard-card-header">
              <div className="dashboard-card-title"><BarChart2 size={18} /> Your Numbers</div>
            </div>
            <div className="stat-grid" style={{ marginBottom: "var(--space-md)" }}>
              <div className="stat-item" style={{ borderLeftColor: "var(--color-info)" }}>
                <div className="stat-value tabular-nums">{bmr}</div>
                <div className="stat-label">BMR</div>
              </div>
              <div className="stat-item" style={{ borderLeftColor: "var(--color-emerald)" }}>
                <div className="stat-value warm tabular-nums">{tdee}</div>
                <div className="stat-label">TDEE</div>
              </div>
            </div>
            <div style={{ marginTop: "var(--space-md)", padding: "1rem", background: "rgba(255,255,255,0.02)", borderRadius: "var(--radius-sm)" }}>
              <div style={{ fontSize: "0.85rem", color: "var(--text-secondary)", display: "flex", justifyContent: "space-between" }}>
                <span>Activity Level:</span>
                <span style={{ color: "var(--text-primary)" }}>{getActivityLabel(activityLevel)}</span>
              </div>
              <div style={{ fontSize: "0.85rem", color: "var(--text-secondary)", display: "flex", justifyContent: "space-between", marginTop: "8px" }}>
                <span>Current:</span>
                <span className="tabular-nums" style={{ color: "var(--text-primary)" }}>{profile?.current_weight} kg</span>
              </div>
              <div style={{ fontSize: "0.85rem", color: "var(--text-secondary)", display: "flex", justifyContent: "space-between", marginTop: "8px" }}>
                <span>Target:</span>
                <span className="tabular-nums" style={{ color: "var(--color-emerald)" }}>{profile?.target_weight} kg</span>
              </div>
            </div>
          </div>

          {/* Protein Target */}
          <div className="glass-card-static profile-card" style={{ background: "rgba(52,211,153,0.02)", border: "1px solid rgba(52,211,153,0.1)" }}>
            <div className="dashboard-card-header" style={{ marginBottom: "0.5rem" }}>
              <div className="dashboard-card-title"><Beef size={18} className="text-emerald-400" /> Ideal Daily Protein</div>
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: "0.5rem" }}>
              <span className="tabular-nums" style={{ fontSize: "2rem", fontWeight: 600, color: "var(--text-primary)" }}>{idealProtein}</span>
              <span style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>g / day</span>
            </div>
            <p style={{ fontSize: "0.8rem", color: "var(--text-tertiary)", marginTop: "0.5rem", lineHeight: 1.5 }}>
              Calculated dynamically based on whether you are cutting (losing weight), bulking (gaining), or maintaining.
            </p>
          </div>

          {/* Daily Weight Log */}
          <div className="glass-card-static profile-card">
            <div className="dashboard-card-header">
              <div className="dashboard-card-title"><Scale size={18} /> Log Today&apos;s Weight</div>
            </div>
            <form onSubmit={handleLogWeight} style={{ display: "flex", gap: "1rem", alignItems: "flex-end" }}>
              <div style={{ flex: 1 }}>
                <input
                  type="number"
                  className="form-input tabular-nums"
                  placeholder="e.g., 69.5"
                  value={todayWeight}
                  onChange={(e) => setTodayWeight(e.target.value)}
                  step="0.1"
                  min="20"
                  max="400"
                />
              </div>
              <button
                type="submit"
                className="btn btn-secondary"
                disabled={loggingWeight || !todayWeight}
                style={{ padding: "0.75rem 1.5rem" }}
              >
                {loggingWeight ? <span className="spinner" /> : "Log"}
              </button>
            </form>
            <p style={{ fontSize: "0.8rem", color: "var(--text-tertiary)", marginTop: "1rem" }}>
              Log your weight daily for more accurate trend tracking
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
