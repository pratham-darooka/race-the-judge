import type { Metadata } from "next";
import { JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-display",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://race-the-judge.vercel.app"),
  title: "Race the Judge — out-decide an AI in 200 ms",
  description:
    "You and Jev, TypeSafe AI's decision model, get the same scene at the same instant. Judge it first, judge it right. Beat the machine's 200 milliseconds.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Race the Judge — out-decide an AI in 200 ms",
    description:
      "A speed-of-thought duel with Jev, TypeSafe AI's decision model. Answer first, answer right. Beat the machine.",
    type: "website",
    siteName: "Race the Judge",
  },
  twitter: {
    card: "summary",
    title: "Race the Judge — out-decide an AI in 200 ms",
    description:
      "A speed-of-thought duel with Jev. Answer first, answer right.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${jetbrainsMono.variable} h-full antialiased`}
      style={{ colorScheme: "dark" }}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
