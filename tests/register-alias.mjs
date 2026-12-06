import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const rootDir = process.cwd();
const extensions = [".ts", ".tsx", ".mts", ".js", ".mjs", "/index.ts", "/index.tsx", "/index.js"];

function resolveFileCandidate(basePath) {
	for (const ext of ["", ...extensions]) {
		const candidate = `${basePath}${ext}`;
		if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
			return pathToFileURL(candidate).href;
		}
	}
	return null;
}

registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier.startsWith("@/")) {
			const resolved = resolveFileCandidate(path.join(rootDir, specifier.slice(2)));
			if (resolved) {
				return { url: resolved, shortCircuit: true };
			}
		}

		if (
			(specifier.startsWith("./") || specifier.startsWith("../")) &&
			context.parentURL?.startsWith("file://") &&
			!context.parentURL.includes("/node_modules/")
		) {
			const parentDir = path.dirname(fileURLToPath(context.parentURL));
			const resolved = resolveFileCandidate(path.resolve(parentDir, specifier));
			if (resolved) {
				return { url: resolved, shortCircuit: true };
			}
		}

		if (specifier.startsWith("next/") && !specifier.endsWith(".js")) {
			try {
				return nextResolve(`${specifier}.js`, context);
			} catch {
				// Fall through to default resolution
			}
		}

		return nextResolve(specifier, context);
	},
});
