import fs from "fs";
import path from "path";
import type { NextConfig } from "next";

const nestedWagmiConnectors = path.resolve(
  __dirname,
  "node_modules/wagmi/node_modules/@wagmi/connectors"
);

const hasNestedConnectors = fs.existsSync(nestedWagmiConnectors);

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.resolve(__dirname),
  productionBrowserSourceMaps: false,
  experimental: {
    optimizePackageImports: ["lucide-react", "framer-motion"],
  },
  images: {
    unoptimized: true,
  },
  webpack: (config, { isServer }) => {
    config.externals.push("pino-pretty", "lokijs", "encoding");
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      net: false,
      tls: false,
    };
    config.resolve.alias = {
      ...config.resolve.alias,
      viem: path.resolve(__dirname, "node_modules/viem"),
      "@react-native-async-storage/async-storage": false,
      ...(isServer ? { "@walletconnect/ethereum-provider": false } : {}),
      ...(hasNestedConnectors
        ? { "@wagmi/connectors": nestedWagmiConnectors }
        : {}),
    };
    return config;
  },
};

export default nextConfig;
