import type { Area } from "./geometry.ts";
import { parseTarget, type Target } from "./target.ts";

export interface LinkMap {
	aspect: number;
	areas: Area<Target>[];
}

const NO_LINKS: LinkMap = { aspect: 0, areas: [] };
const XLINK = "http://www.w3.org/1999/xlink";
const SANDBOX_PAGE =
	"<!DOCTYPE html><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'\"><body>";

/**
 * Lay the SVG out off screen and record where its links are. SVG files can carry scripts
 * and remote references, so this happens in a sandboxed frame: no scripts, no network.
 */
export async function measureLinks(source: string, vaultName: string): Promise<LinkMap> {
	if (!/<(\w+:)?a[\s>]/.test(source)) return NO_LINKS;
	const parsed = new DOMParser().parseFromString(source, "image/svg+xml").documentElement;
	if (parsed.localName !== "svg") return NO_LINKS;

	const frame = activeDocument.createElement("iframe");
	frame.className = "svg-links-measure";
	frame.setAttribute("sandbox", "allow-same-origin");
	frame.setAttribute("aria-hidden", "true");
	frame.tabIndex = -1;
	frame.srcdoc = SANDBOX_PAGE;
	const loaded = new Promise((resolve) => frame.addEventListener("load", resolve, { once: true }));
	activeDocument.body.appendChild(frame);
	try {
		await loaded;
		const page = frame.contentDocument;
		if (!page) return NO_LINKS;
		const svg = page.importNode(parsed, true);
		page.body.appendChild(svg);

		const whole = svg.getBoundingClientRect();
		if (!whole.width || !whole.height) return NO_LINKS;
		const areas: Area<Target>[] = [];
		for (const link of Array.from(svg.getElementsByTagNameNS("http://www.w3.org/2000/svg", "a"))) {
			const target = parseTarget(link.getAttribute("href") ?? link.getAttributeNS(XLINK, "href") ?? "", vaultName);
			const box = link.getBoundingClientRect();
			if (!target || !box.width || !box.height) continue;
			areas.push({
				target,
				x: (box.left - whole.left) / whole.width,
				y: (box.top - whole.top) / whole.height,
				w: box.width / whole.width,
				h: box.height / whole.height,
			});
		}
		return { aspect: whole.width / whole.height, areas };
	} finally {
		frame.remove();
	}
}
