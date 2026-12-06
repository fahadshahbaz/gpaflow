import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	cacheComponents: true,
	partialPrefetching: true,
	reactCompiler: true,
	experimental: {
		inlineCss: true,
		optimizePackageImports: ["radix-ui"],
	},
};

export default nextConfig;
