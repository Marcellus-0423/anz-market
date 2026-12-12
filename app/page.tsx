import { LanguageProvider } from "./language";
import MarketApp from "./market-app";
import MarketWelcome from "./market-welcome";

export const dynamic = "force-dynamic";

export default function Home() {
  return (
    <LanguageProvider>
      <MarketWelcome />
      <MarketApp />
    </LanguageProvider>
  );
}
