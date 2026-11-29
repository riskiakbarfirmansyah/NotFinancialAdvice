import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/context/AppContext";

export const metadata: Metadata = {
  title: "Not Financial Advice — Personal Finance Management System",
  description:
    "Kelola pemasukan, pengeluaran, anggaran, target tabungan, dana darurat, utang-piutang, tagihan, dan Financial Health Score dalam Rupiah (IDR).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body className="font-sans">
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
