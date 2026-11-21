import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@proannie/contracts", "@proannie/edukit", "@proannie/illustrator"],
};

export default nextConfig;
