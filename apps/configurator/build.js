import esbuild from "esbuild";

const watch = process.argv.includes("-w");
const options = {
	entryPoints: ["./src/index.ts"],
	outfile: "./dist/index.js",
	logLevel: "info",
	format: "iife",
	target: "es6",
	minify: !watch,
	bundle: true
};

if(watch) {

	const context = await esbuild.context(options);
	await context.watch();

} else {

	await esbuild.build(options);

}
