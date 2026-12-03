import type { Metadata } from "next";
import "./market-fonts.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "ANZ MARKET | Mua sắm, tích điểm và ưu đãi",
  description: "Đặt hàng tại ANZ MARKET, theo dõi điểm tích lũy và xem ưu đãi dành cho thành viên.",
  icons: { icon: "/market-icon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="vi"><body>{children}</body></html>;
}
