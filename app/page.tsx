import MarketApp from "./market-app";
import { storeSettings } from "../lib/store-settings";

export const dynamic = "force-dynamic";

export default function Home() {
  return <MarketApp initialDemo={storeSettings().demo} />;
}
