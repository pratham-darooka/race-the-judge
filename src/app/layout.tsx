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
    "You and the machine get the same scene at the same instant. Judge it first, judge it right. Beat its 200 milliseconds.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Race the Judge — out-decide an AI in 200 ms",
    description:
      "A speed-of-thought duel with a machine that decides in 200 ms. Answer first, answer right. Beat it.",
    type: "website",
    siteName: "Race the Judge",
  },
  twitter: {
    card: "summary",
    title: "Race the Judge — out-decide an AI in 200 ms",
    description:
      "A speed-of-thought duel with a machine. Answer first, answer right.",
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
