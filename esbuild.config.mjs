import esbuild from "esbuild";

await esbuild.build({
	entryPoints: ["src/main.ts"],
	outfile: "main.js",
	bundle: true,
	external: ["obsidian"],
	format: "cjs",
	target: "es2022",
	logLevel: "info",
});
