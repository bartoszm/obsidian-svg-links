/** Where a link inside an SVG leads. */
export type Target = { kind: "note"; link: string } | { kind: "url"; url: string };

/**
 * Interpret the href of an SVG link. Returns null for links that must stay inert:
 * empty ones, fragments of the SVG itself, and schemes such as javascript: or file:.
 */
export function parseTarget(rawHref: string, vaultName: string): Target | null {
	const href = rawHref.trim();
	if (!href || href.startsWith("#")) return null;

	if (/^obsidian:\/\/open\/?\?/i.test(href)) {
		// "+" is a literal plus in Obsidian URIs, but URLSearchParams reads it as a space.
		const query = new URLSearchParams(href.slice(href.indexOf("?") + 1).replace(/\+/g, "%2B"));
		const file = query.get("file");
		const vault = query.get("vault");
		if (file && (!vault || vault === vaultName)) return { kind: "note", link: file };
		return { kind: "url", url: href };
	}
	if (/^(https?|mailto|obsidian):/i.test(href)) return { kind: "url", url: href };
	if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith("//")) return null;
	return { kind: "note", link: safeDecode(href) };
}

export function safeDecode(text: string): string {
	try {
		return decodeURIComponent(text);
	} catch {
		return text; // a bare "%", as in "100%.md"
	}
}

export function describeTarget(target: Target): string {
	return target.kind === "note" ? target.link.replace("#", " › ") : target.url;
}
