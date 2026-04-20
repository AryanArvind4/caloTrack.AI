import { redirect } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/server";
import { LayoutDashboard, TrendingUp, User as UserIcon } from "lucide-react";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = createClient();

  const { data: { user }, error } = await (await supabase).auth.getUser();

  if (error || !user) {
    redirect("/auth/login");
  }

  const { data: profile } = await (await supabase)
    .from("profiles")
    .select("maintenance_calories")
    .eq("id", user.id)
    .single();

  if (!profile?.maintenance_calories) {
    redirect("/onboarding");
  }

  return (
    <div className="page-wrapper">
      <nav className="navbar">
        <div className="navbar-inner">
          <Link href="/dashboard" className="navbar-logo">
            <Image src="/logo.png" alt="CaloTrack AI Logo" width={32} height={32} style={{ borderRadius: '6px' }} />
            CaloTrack AI
          </Link>
          
          <div className="navbar-links">
            <Link href="/dashboard" className="navbar-link" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <LayoutDashboard size={16} /> Dashboard
            </Link>
            <Link href="/dashboard/trends" className="navbar-link" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <TrendingUp size={16} /> Trends
            </Link>
            <Link href="/dashboard/profile" className="navbar-link" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <UserIcon size={16} /> Profile
            </Link>
          </div>

          <form action="/auth/signout" method="post">
            <button type="submit" className="btn btn-ghost btn-sm text-secondary">
              Logout
            </button>
          </form>
        </div>
      </nav>

      <main className="dashboard-content">
        {children}
      </main>
    </div>
  );
}
