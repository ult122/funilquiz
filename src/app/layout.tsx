import type { Metadata } from "next";
import "./globals.css";

const configuredAppUrl = process.env.NEXT_PUBLIC_APP_URL;
const appUrl = configuredAppUrl?.startsWith("https://")
  ? configuredAppUrl
  : process.env.NODE_ENV === "production"
    ? "https://ult122-funilquiz.vercel.app"
    : configuredAppUrl || "http://localhost:3000";
const shareImageUrl = new URL("/quiz-viral-share-v2.png", appUrl).toString();

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: "Quiz Viral — Construtor de Quizzes e Captação de Leads",
  description:
    "Crie quizzes interativos de alta conversão em menos de 5 minutos com salvamento automático de leads parciais.",
  openGraph: {
    title: "Quiz Viral — Construtor de Quizzes e Captação de Leads",
    description:
      "Crie quizzes interativos e personalize a experiência dos seus participantes.",
    siteName: "Quiz Viral",
    locale: "pt_BR",
    type: "website",
    images: [
      {
        url: shareImageUrl,
        width: 1200,
        height: 630,
        alt: "Logo Quiz Viral",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Quiz Viral — Construtor de Quizzes e Captação de Leads",
    description:
      "Crie quizzes interativos e personalize a experiência dos seus participantes.",
    images: [shareImageUrl],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#f5f5f7] text-[#1d1d1f]">
        {children}
      </body>
    </html>
  );
}
