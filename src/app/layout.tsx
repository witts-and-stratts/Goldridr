import type { Metadata } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import "@/styles/globals.css";
import { Inter } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";

const inter = Inter( { subsets: [ 'latin' ], variable: '--font-inter' } );

const gtEraDisplay = localFont( {
  src: [
    {
      path: "./fonts/GT-Era-Display-Thin.woff2",
      weight: "100",
      style: "normal",
    },
    {
      path: "./fonts/GT-Era-Display-Light.woff2",
      weight: "300",
      style: "normal",
    },
    {
      path: "./fonts/GT-Era-Display-Regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/GT-Era-Display-Medium.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "./fonts/GT-Era-Display-Bold.woff2",
      weight: "700",
      style: "normal",
    },
    {
      path: "./fonts/GT-Era-Display-Heavy.woff2",
      weight: "800",
      style: "normal",
    },
    {
      path: "./fonts/GT-Era-Display-Black.woff2",
      weight: "900",
      style: "normal",
    },
  ],
  variable: "--font-gt-era-display",
} );

// Configure local fonts - Expecting files in /src/app/fonts/
const engry = localFont( {
  src: [
    {
      path: "./fonts/engry.otf",
      weight: "400",
      style: "normal",
    },
  ],
  variable: "--font-engry",
} );

const engravers = localFont( {
  src: [
    {
      path: "./fonts/EngraversGothic BT.otf",
      weight: "400",
      style: "normal",
    },
  ],
  variable: "--font-engravers",
} );


export const metadata: Metadata = {
  title: "GoldRidr- Luxury Chauffeured Services",
  description: "Experience the ultimate in luxury transportation.",
};

import { BookingOverlayWrapper } from "@/components/booking/BookingContext";
import { CookieConsent } from "@/components/cookie-consent";

// ... existing imports

export default function RootLayout( {
  children,
}: Readonly<{
  children: React.ReactNode;
}> ) {
  return (
    <html lang="en" className={ inter.variable }>
      {/* Browser extensions such as Grammarly add attributes to <body> before hydration. */}
      <body
        suppressHydrationWarning
        className={ `${ gtEraDisplay.variable } ${ engry.variable } ${ engravers.variable } antialiased font-sans` }
      >
        <BookingOverlayWrapper>
          { children }
        </BookingOverlayWrapper>
        <CookieConsent />
        <Toaster position="top-right" richColors />
        <Script
          src={ `https://maps.googleapis.com/maps/api/js?key=${ process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY }&loading=async&libraries=places` }
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
