declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    STORE_MODE?: string;
    STORE_MANAGER_EMAILS?: string;
    GIFT_CARD_DENOMINATIONS?: string;
    WEB_PUSH_JWK?: string;
    APPLE_WALLET_SIGNER_CERT?: string;
    APPLE_WALLET_SIGNER_KEY?: string;
    APPLE_WALLET_KEY_PASSPHRASE?: string;
    APPLE_WALLET_WWDR_CERT?: string;
  }
}
