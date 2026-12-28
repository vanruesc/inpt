const importMap = document.createElement("script");
importMap.type = "importmap";
importMap.textContent = JSON.stringify({
	imports: {
		inpt: "/dist/libs/inpt.js"
	}
});

document.head.append(importMap);
