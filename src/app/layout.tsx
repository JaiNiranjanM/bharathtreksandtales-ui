import type { Metadata } from "next";
import { CONTACT_PHONE_E164 } from "@/lib/contact";
import { SITE_URL } from "@/lib/site";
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

const siteDescription =
  "Premium treks, temple pilgrimages, one day adventures and weekend escapes across India. Book cinematic journeys with Bharath Treks & Tales.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Bharath Treks & Tales | Trekking, Spiritual Tours & One Day Trips",
  description: siteDescription,
  // What shows when a link is shared on WhatsApp, Facebook, X and similar.
  openGraph: {
    type: "website",
    siteName: "Bharath Treks & Tales",
    title: "Bharath Treks & Tales | Trekking, Spiritual Tours & One Day Trips",
    description: siteDescription,
    images: [{ url: "/night_mountain_2.png", alt: "Bharath Treks & Tales" }],
    locale: "en_IN",
  },
  twitter: { card: "summary_large_image" },
};

const organizationLd = {
  "@context": "https://schema.org",
  "@type": "TravelAgency",
  name: "Bharath Treks & Tales",
  url: SITE_URL,
  logo: `${SITE_URL}/btt_logo.png`,
  telephone: CONTACT_PHONE_E164,
  areaServed: "IN",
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
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationLd) }} />
      </body>
    </html>
  );
}
