import type { Metadata, Viewport } from "next";
import "./market-fonts.css";
import "./globals.css";
import "./storefront.css";
import "./market-rewards.css";
import "./market-checkout.css";
import "./gift-wallet.css";

export const metadata: Metadata = {
  title: "ANZ MARKET Vegyesbolt | Tạp hóa, ưu đãi và tích điểm",
  description: "Tìm thực phẩm, đồ uống và đồ dùng hằng ngày tại tạp hóa ANZ MARKET. Xem ưu đãi, tích điểm và theo dõi đơn hàng.",
  manifest: "/site.webmanifest",
  appleWebApp: { capable: true, title: "ANZ MARKET", statusBarStyle: "default" },
  other: { "color-scheme": "light" },
  icons: { icon: "/market-icon.svg?v=2", apple: { url: "/market/app-icon-180.png?v=2", sizes: "180x180" } },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#fffdf8",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="vi"><body>{children}</body></html>;
}
