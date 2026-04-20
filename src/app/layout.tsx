import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CaloTrack AI — Smart Calorie Tracking",
  description:
    "AI-powered calorie tracking with smart food estimation, BMR/TDEE calculation, and progress prediction. Reach your weight goals intelligently.",
  keywords: ["calorie tracker", "AI nutrition", "weight loss", "BMR calculator", "meal tracking"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
