import { strictEqual } from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { chromium } from "@playwright/test";
import { build } from "esbuild";

const { values: { profile } } = parseArgs({ options: { profile: { type: "string" } } });
const origin = "http://inpt.test";
const { outputFiles: [workloads] } = await build({
	entryPoints: ["test/performance/workloads.ts"],
	alias: { inpt: "/inpt.js" },
	external: ["/inpt.js"],
	bundle: true,
	format: "esm",
	write: false
});

async function openPage(browser) {

	const page = await browser.newPage();
	await page.route(origin + "/**", route => {

		switch(new URL(route.request().url()).pathname) {

			case "/":
				return route.fulfill({ contentType: "text/html", body: "<!doctype html><body></body>" });

			case "/workloads.js":
				return route.fulfill({ contentType: "text/javascript", body: workloads.text });

			case "/inpt.js":
				return route.fulfill({
					contentType: "text/javascript",
					path: fileURLToPath(new URL("../../dist/index.js", import.meta.url))
				});

			default:
				return route.abort();

		}

	});

	await page.goto(origin);
	await page.evaluate(async() => {

		window.inptWorkloads = await import("/workloads.js");

	});

	return page;

}

async function liveInstances(session, className) {

	const objectGroup = "instance-count";

	try {

		const { result: prototype } = await session.send("Runtime.evaluate", {
			expression: `window.inptWorkloads.trackedClasses.${className}.prototype`,
			objectGroup
		});

		const { objects } = await session.send("Runtime.queryObjects", {
			prototypeObjectId: prototype.objectId,
			objectGroup
		});

		const { result } = await session.send("Runtime.callFunctionOn", {
			objectId: objects.objectId,
			functionDeclaration: "function() { return this.length; }",
			returnByValue: true
		});

		return result.value;

	} finally {

		await session.send("Runtime.releaseObjectGroup", { objectGroup });

	}

}

async function memorySample(session, operations) {

	await session.send("HeapProfiler.collectGarbage");
	const { usedSize } = await session.send("Runtime.getHeapUsage");
	const { documents, nodes, jsEventListeners } = await session.send("Memory.getDOMCounters");
	const counts = {};

	for(const name of ["InputManager", "KeyboardSource", "PointerSource", "GamepadSource"]) {

		counts[name] = await liveInstances(session, name);

	}

	return { operations, heapKiB: Math.round(usedSize / 1024), documents, nodes, jsEventListeners, ...counts };

}

async function measureMemory(browser) {

	const page = await openPage(browser);
	const session = await page.context().newCDPSession(page);

	try {

		await page.evaluate(() => window.inptWorkloads.cycleManagers(1000));
		const lifecycle = [await memorySample(session, 0)];

		for(let batch = 1; batch <= 3; ++batch) {

			await page.evaluate(() => window.inptWorkloads.cycleManagers(1000));
			lifecycle.push(await memorySample(session, batch * 1000));

		}

		console.log("After GC during manager lifecycle churn (operations are create/dispose cycles)");
		console.table(lifecycle);

		await page.evaluate(() => {

			window.runTraffic = window.inptWorkloads.startSoak();
			window.runTraffic(10000);

		});

		const steady = [await memorySample(session, 0)];

		for(let batch = 1; batch <= 3; ++batch) {

			await page.evaluate(() => window.runTraffic(25000));
			steady.push(await memorySample(session, batch * 25000));

		}

		console.log("After GC during steady input (key pair, wheel, touch move and two-controller poll per operation)");
		console.table(steady);

	} finally {

		await page.close();

	}

}

async function measureFrameRetention(browser) {

	const page = await openPage(browser);
	const session = await page.context().newCDPSession(page);

	try {

		const baseline = { stage: "baseline", ...await memorySample(session, 0) };
		const samples = [baseline];
		await page.evaluate(() => window.inptWorkloads.cycleFrameSources(12, false));
		samples.push({ stage: "keep unsampled sources", ...await memorySample(session, 12) });
		await page.evaluate(() => window.inptWorkloads.cycleFrameSources(12, true));
		const retained = { stage: "also keep sampled sources", ...await memorySample(session, 24) };
		samples.push(retained);
		await page.evaluate(() => window.inptWorkloads.releaseFrameSources());
		samples.push({ stage: "release sources", ...await memorySample(session, 24) });
		console.log("After GC with removed iframes and retained, disposed gamepad sources");
		console.table(samples);
		strictEqual(retained.GamepadSource, 24, "The iframe check must keep all disposed sources alive");
		strictEqual(retained.documents, baseline.documents, "Disposed gamepad sources retained iframe documents");

	} finally {

		await page.close();

	}

}

const browser = await chromium.launch({ channel: "chromium" });

try {

	console.log(`Chromium ${browser.version()} on ${process.platform} ${process.arch}`);
	const page = await openPage(browser);
	const session = await page.context().newCDPSession(page);
	const measurements = [];

	if(profile !== undefined) {

		await session.send("Profiler.enable");
		await session.send("Profiler.start");

	}

	for(const bindings of [32, 256, 1024]) {

		const cases = await page.evaluate(count => window.inptWorkloads.benchmark(count), bindings);

		for(const [workload, result] of Object.entries(cases)) {

			const { median, p95 } = result;
			measurements.push({ bindings, workload, medianUs: median.toFixed(2), p95Us: p95.toFixed(2) });

		}

	}

	if(profile !== undefined) {

		const { profile: cpuProfile } = await session.send("Profiler.stop");
		await writeFile(profile, JSON.stringify(cpuProfile));

	}

	console.log("Microseconds per operation (median and p95 of batch averages)");
	console.table(measurements);
	await page.close();
	await measureMemory(browser);
	await measureFrameRetention(browser);

} finally {

	await browser.close();

}
