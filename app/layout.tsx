import type { Metadata } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import "./globals.css";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["vietnamese", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "ICUBED - HƯỚNG NỘI",
  description: "Ghi chú, quản lý tiến độ và lập kế hoạch học tập",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={beVietnamPro.className} suppressHydrationWarning>
      <body className="bg-[#16161a] text-[#dcddde] antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}


