import { ReactNode } from "react";
import { Metadata } from "next";
import "./globals.css";
import "./font.css";
import "@/styles/tiptap.scss";

type Props = {
  children: ReactNode;
};

export const metadata: Metadata = {
  metadataBase: new URL("https://vins-code.havinstechnologies.workers.dev/ai-resume"),
  icons: {
    icon: "/ai-resume/icon.png",
    shortcut: "/ai-resume/icon.png",
    apple: "/ai-resume/icon.png"
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1
    }
  }
};

export default function RootLayout({ children }: Props) {
  return children;
}
