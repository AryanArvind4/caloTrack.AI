import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Activity, Brain, LineChart, Sparkles } from "lucide-react";

export default function Home() {
  return (
    <div className="page-wrapper">
      <nav className="navbar">
        <div className="navbar-inner">
          <Link href="/" className="navbar-logo">
            <Image src="/logo.png" alt="CaloTrack AI Logo" width={32} height={32} style={{ borderRadius: '6px' }} />
            CaloTrack AI
          </Link>
          <div className="navbar-links">
            <Link href="/auth/login" className="btn btn-ghost btn-sm">Login</Link>
            <Link href="/auth/signup" className="btn btn-primary btn-sm">Get Started</Link>
          </div>
        </div>
      </nav>

      <main className="landing-hero animate-fade-in">
        <div className="landing-content">
          <div className="landing-badge">
            <Sparkles size={16} className="text-emerald-400" />
            AI-Powered Nutrition Tracking
          </div>
          
          <h1 className="landing-title">
            Track your calories with<br /><span>intelligent precision</span>
          </h1>
          
          <p className="landing-subtitle">
            Just type what you ate. Our AI understands your meals, 
            calculates the macros, and predicts exactly when you&apos;ll hit your weight goal.
          </p>

          <div className="landing-ctas">
            <Link href="/auth/signup" className="btn btn-primary btn-lg">
              Start Tracking Now <ArrowRight size={18} />
            </Link>
          </div>
        </div>

        <div className="landing-features">
          <div className="landing-feature">
            <Brain size={32} className="landing-feature-icon" />
            <h3 className="landing-feature-title">Smart Logging</h3>
            <p className="landing-feature-desc">
              No more searching through endless databases. Type &quot;2 slices of pizza&quot; and let AI do the rest.
            </p>
          </div>
          
          <div className="landing-feature">
            <Activity size={32} className="landing-feature-icon" />
            <h3 className="landing-feature-title">Dynamic Predictions</h3>
            <p className="landing-feature-desc">
              Watch your timeline adjust in real-time based on your daily calorie balance and activities.
            </p>
          </div>

          <div className="landing-feature">
            <LineChart size={32} className="landing-feature-icon" />
            <h3 className="landing-feature-title">Detailed Trends</h3>
            <p className="landing-feature-desc">
              Visualize your progress with beautiful, responsive charts tracking your weight and net calories.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
