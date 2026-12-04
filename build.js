import pkg from "./package.json" with { type: "json" };
import esbuild from "esbuild";

const watch = process.argv.includes("-w");
const date = new Date();
const banner = `/**
 * ${pkg.name} v${pkg.version} build ${date.toDateString()}
 * ${pkg.homepage}
 * Copyright 2026 ${pkg.author.split(" <")[0]}
 * @license ${pkg.license}
 */`;

const options = {
	entryPoints: ["./src/index.ts"],
	outfile: "./dist/index.js",
	banner: { js: banner },
	logLevel: "info",
	format: "esm",
	bundle: true
};

if(watch) {

	const context = await esbuild.context(options);
	await context.watch();

} else {

	await esbuild.build(options);

}
