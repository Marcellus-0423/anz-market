import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [{ source: "/dien-thoai.html", destination: "/dien-thoai", permanent: false }];
  },
};

export default nextConfig;
