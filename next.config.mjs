/** @type {import('next').NextConfig} */
const nextConfig = {
  // `postgres` and the Anthropic SDK are server-only; keep them out of bundling.
  // onnxruntime-node (under @xenova/transformers, used for the retrieval
  // embedding) ships native binaries that must not go through webpack.
  serverExternalPackages: ["postgres", "@xenova/transformers", "onnxruntime-node", "sharp"],
  // That package bundles binaries for every OS; the deployed function runs on
  // Linux x64, so leave the rest out of the function bundle.
  outputFileTracingExcludes: {
    "*": [
      "node_modules/**/onnxruntime-node/bin/napi-v3/darwin/**",
      "node_modules/**/onnxruntime-node/bin/napi-v3/win32/**",
      "node_modules/**/onnxruntime-node/bin/napi-v3/linux/arm64/**",
    ],
  },
  webpack: (config) => {
    // Our src uses ESM-style `.js` import specifiers that resolve to `.ts` files
    // (works for tsx/tsc); teach webpack the same mapping.
    config.resolve.extensionAlias = {
      ".js": [".ts", ".tsx", ".js", ".jsx"],
    };
    return config;
  },
};

export default nextConfig;
