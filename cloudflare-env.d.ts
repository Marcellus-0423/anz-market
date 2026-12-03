declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    STORE_MODE?: string;
    STORE_MANAGER_EMAILS?: string;
    WEB_PUSH_JWK?: string;
  }
}
