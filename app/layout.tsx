import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OGEE Millwork",
  description: "Shop work queue for OGEE Millwork",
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
