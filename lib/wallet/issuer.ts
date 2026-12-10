/// <reference types="vite/client" />
import { createPrivateKey, createPublicKey, X509Certificate } from "node:crypto";
// Public Apple intermediate from https://www.apple.com/certificateauthority/AppleWWDRCAG4.cer
import appleWwdrG4 from "./apple-wwdr-g4-public.txt?raw";

export function walletIssuer(settings: Cloudflare.Env) {
  if (!settings.APPLE_WALLET_SIGNER_CERT || !settings.APPLE_WALLET_SIGNER_KEY) return null;
  try {
    const signerCert = settings.APPLE_WALLET_SIGNER_CERT.replaceAll("\\n", "\n");
    const signerKey = settings.APPLE_WALLET_SIGNER_KEY.replaceAll("\\n", "\n");
    const wwdr = (settings.APPLE_WALLET_WWDR_CERT || appleWwdrG4).replaceAll("\\n", "\n");
    const certificate = new X509Certificate(signerCert);
    const issuer = new X509Certificate(wwdr);
    const passTypeIdentifier = /^UID=(pass\.[\w.-]+)$/m.exec(certificate.subject)?.[1];
    const teamIdentifier = /^OU=([A-Z0-9]{10})$/m.exec(certificate.subject)?.[1];
    const now = Date.now();
    if (!passTypeIdentifier || !teamIdentifier || ![certificate, issuer].every(
      (cert) => Date.parse(cert.validFrom) <= now && now < Date.parse(cert.validTo),
    )) return null;
    const privateKey = createPrivateKey({ key: signerKey, passphrase: settings.APPLE_WALLET_KEY_PASSPHRASE });
    const publicKey = createPublicKey(privateKey).export({ type: "spki", format: "der" });
    const certifiedKey = certificate.publicKey.export({ type: "spki", format: "der" });
    if (privateKey.asymmetricKeyType !== "rsa" || !publicKey.equals(certifiedKey) || !certificate.verify(issuer.publicKey)) return null;
    // Normalize encrypted PKCS#8 and traditional PEM keys before passing them to the signer.
    return {
      passTypeIdentifier, teamIdentifier,
      certificates: { signerCert, wwdr, signerKey: privateKey.export({ type: "pkcs1", format: "pem" }).toString() },
    };
  } catch {
    return null;
  }
}
