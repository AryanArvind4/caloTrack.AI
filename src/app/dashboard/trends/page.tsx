"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { calculateDaysToGoal, formatDaysToGoal } from "@/lib/calculations";
import { TrendingUp, Scale, Flame, BarChart2 } from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  ReferenceLine,
} from "recharts";

interface DailyLog {
  date: string;
  total_calories_in: number;
  total_calories_out: number;
  weight_entry: number | null;
}

interface Profile {
  current_weight: number;
  target_weight: number;
  maintenance_calories: number;
}

interface WeightDataPoint {
  date: string;
  weight: number | null;
  target: number;
}

interface CalorieDataPoint {
  date: string;
  consumed: number;
  burnt: number;
}

export default function TrendsPage() {
  const supabase = createClient();
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: profileData } = await supabase
      .from("profiles")
      .select("current_weight, target_weight, maintenance_calories")
      .eq("id", user.id)
      .single();
    if (profileData) setProfile(profileData);

    // Load last 30 days of logs
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const { data: logData } = await supabase
      .from("daily_logs")
      .select("*")
      .eq("user_id", user.id)
      .gte("date", thirtyDaysAgo.toISOString().split("T")[0])
      .order("date", { ascending: true });

    if (logData) setLogs(logData);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return (
      <div className="loading-overlay">
        <div className="spinner spinner-lg" />
      </div>
    );
  }

  // Prepare chart data
  const last7Logs = logs.slice(-7);
  
  const weightData: WeightDataPoint[] = logs.map((log) => ({
    date: new Date(log.date).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    weight: log.weight_entry ? Number(log.weight_entry) : null,
    target: profile?.target_weight || 0,
  }));

  const calorieData: CalorieDataPoint[] = last7Logs.map((log) => ({
    date: new Date(log.date).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    consumed: Number(log.total_calories_in),
    burnt: Number(log.total_calories_out),
  }));

  // 7-day averages
  const avg7DayIn = last7Logs.length > 0
    ? Math.round(last7Logs.reduce((s, l) => s + Number(l.total_calories_in), 0) / last7Logs.length)
    : 0;
  const avg7DayOut = last7Logs.length > 0
    ? Math.round(last7Logs.reduce((s, l) => s + Number(l.total_calories_out), 0) / last7Logs.length)
    : 0;
  const avg7DayNet = avg7DayIn - avg7DayOut;

  const maintenance = profile?.maintenance_calories || 2000;
  const daysToGoal = profile
    ? calculateDaysToGoal(profile.current_weight, profile.target_weight, avg7DayNet, maintenance)
    : Infinity;

  // Custom tooltip component
  const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: Array<{ name: string; value: number; color: string }>; label?: string }) => {
    if (active && payload && payload.length) {
      return (
        <div className="custom-tooltip">
          <div className="custom-tooltip-label">{label}</div>
          {payload.map((p, i) => (
            <div key={i} className="custom-tooltip-value" style={{ color: p.color }}>
              {p.name}: {p.value}
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="animate-fade-in">
      <div className="dashboard-header">
        <div className="dashboard-greeting">
          <h1><TrendingUp size={28} className="inline-block mr-2 text-emerald-400" /> Trends</h1>
          <p>Your progress at a glance</p>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="trends-summary">
        <div className="glass-card-static trend-stat-card">
          <div className="stat-value tabular-nums">{avg7DayIn}</div>
          <div className="stat-label">Avg Daily Intake (7d)</div>
        </div>
        <div className="glass-card-static trend-stat-card">
          <div className="stat-value tabular-nums warm">{avg7DayOut}</div>
          <div className="stat-label">Avg Daily Burn (7d)</div>
        </div>
        <div className="glass-card-static trend-stat-card">
          <div className="stat-value tabular-nums purple">{avg7DayNet}</div>
          <div className="stat-label">Avg Net (7d)</div>
        </div>
        <div className="glass-card-static trend-stat-card">
          <div className="stat-value tabular-nums" style={{ fontSize: "1.2rem", fontWeight: 500, letterSpacing: "-0.01em" }}>
            {formatDaysToGoal(daysToGoal)}
          </div>
          <div className="stat-label">To Goal (7d avg)</div>
        </div>
      </div>

      <div className="trends-grid">
        {/* Weight Chart */}
        <div className="glass-card-static dashboard-card">
          <div className="dashboard-card-header">
            <div className="dashboard-card-title"><Scale size={18} /> Weight Over Time</div>
          </div>
          {weightData.filter(d => d.weight !== null).length > 0 ? (
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={weightData}>
                  <defs>
                    <linearGradient id="colorWeight" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#34d399" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#34d399" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" stroke="rgba(255,255,255,0.2)" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="rgba(255,255,255,0.2)" fontSize={12} domain={["auto", "auto"]} tickLine={false} axisLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend />
                  <ReferenceLine
                    y={profile?.target_weight}
                    stroke="#0ea5e9"
                    strokeDasharray="5 5"
                    label={{ value: "Target", fill: "#0ea5e9", fontSize: 12 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="weight"
                    stroke="#34d399"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorWeight)"
                    name="Weight (kg)"
                    activeDot={{ r: 6, strokeWidth: 0, fill: "#34d399" }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="empty-state">
              <Scale size={48} strokeWidth={1} className="empty-state-icon" />
              <div className="empty-state-text">
                No weight entries yet.<br />
                Log your daily weight from the Profile page to see trends.
              </div>
            </div>
          )}
        </div>

        {/* Calorie Balance Chart */}
        <div className="glass-card-static dashboard-card">
          <div className="dashboard-card-header">
            <div className="dashboard-card-title"><Flame size={18} /> Calorie Balance (Last 7 Days)</div>
          </div>
          {calorieData.length > 0 ? (
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={calorieData}>
                  <XAxis dataKey="date" stroke="rgba(255,255,255,0.2)" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="rgba(255,255,255,0.2)" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend />
                  {profile && (
                    <ReferenceLine
                      y={profile.maintenance_calories}
                      stroke="#8b5cf6"
                      strokeDasharray="5 5"
                      label={{ value: "Maintenance", fill: "#8b5cf6", fontSize: 12 }}
                    />
                  )}
                  <Bar dataKey="consumed" fill="#34d399" name="Calories In" radius={[4, 4, 0, 0]} barSize={30} />
                  <Bar dataKey="burnt" fill="#f59e0b" name="Calories Out" radius={[4, 4, 0, 0]} barSize={30} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="empty-state">
              <BarChart2 size={48} strokeWidth={1} className="empty-state-icon" />
              <div className="empty-state-text">
                Start logging food and activities to see your calorie trends here.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
