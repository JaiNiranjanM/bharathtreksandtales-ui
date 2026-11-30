import type { Metadata } from "next";
import localFont from "next/font/local";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

// Fonts are saved in ./fonts (latin subset) instead of being fetched from Google at build time,
// so a build never fails because Google Fonts could not be reached.
const inter = localFont({
  variable: "--font-inter",
  src: "./fonts/Inter-latin.woff2",
  weight: "100 900",
  display: "swap",
});

const poppins = localFont({
  variable: "--font-poppins",
  src: [
    { path: "./fonts/Poppins-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/Poppins-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/Poppins-600.woff2", weight: "600", style: "normal" },
    { path: "./fonts/Poppins-700.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
});

const playfair = localFont({
  variable: "--font-playfair",
  src: "./fonts/PlayfairDisplay-latin.woff2",
  weight: "500 800",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Bharath Treks & Tales | Trekking, Spiritual Tours & One Day Trips",
  description:
    "Premium treks, temple pilgrimages, one day adventures and weekend escapes across India. Book cinematic journeys with Bharath Treks & Tales.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${poppins.variable} ${playfair.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <ThemeProvider attribute="data-theme" defaultTheme="dark" enableSystem={false}>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
