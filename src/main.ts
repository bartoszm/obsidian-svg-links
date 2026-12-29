import { FileView, Keymap, Notice, Plugin, TFile } from "obsidian";
import { areaAt, pictureBox, type Area, type Box } from "./geometry.ts";
import { measureLinks, type LinkMap } from "./measure.ts";
import { describeTarget, safeDecode, type Target } from "./target.ts";

interface CacheEntry {
	mtime: number;
	map: LinkMap | null; // null while measuring
	ready: Promise<void>;
}

interface Hit {
	img: HTMLImageElement;
	area: Area<Target>;
	picture: Box;
}

const DRAG_DISTANCE = 5;

/**
 * Obsidian shows ![[picture.svg]] as an <img>, where links are inert. This plugin measures
 * the <a> elements of the SVG and compares the pointer position with those areas.
 */
export default class SvgLinksPlugin extends Plugin {
	private cache = new Map<string, CacheEntry>();
	private highlights = new Map<Document, HTMLElement>();
	private hovered: HTMLImageElement | null = null;
	private pressedAt: { x: number; y: number } | null = null;
	private lastSourcePath = ""; // the zoom view does not say which note it came from

	override onload(): void {
		const { workspace, vault } = this.app;
		workspace.onLayoutReady(() => {
			const docs = new Set<Document>([activeDocument]);
			workspace.iterateAllLeaves((leaf) => docs.add(leaf.view.containerEl.ownerDocument));
			docs.forEach((doc) => this.bindDocument(doc));
		});
		this.registerEvent(workspace.on("window-open", (win) => this.bindDocument(win.doc)));
		this.registerEvent(workspace.on("window-close", (win) => this.highlights.delete(win.doc)));
		this.registerEvent(vault.on("delete", (file) => this.cache.delete(file.path)));
		this.registerEvent(vault.on("rename", (_file, oldPath) => this.cache.delete(oldPath)));
	}

	override onunload(): void {
		this.hovered?.removeClass("svg-links-over");
		this.highlights.forEach((el) => el.remove());
	}

	private bindDocument(doc: Document): void {
		this.registerDomEvent(doc, "mousemove", (e) => this.onMove(e, doc), { passive: true });
		this.registerDomEvent(doc, "scroll", () => this.hideHighlight(doc), { capture: true, passive: true });
		this.registerDomEvent(doc, "mousedown", (e) => {
			this.pressedAt = { x: e.clientX, y: e.clientY };
			// Live Preview would otherwise select the image instead of following the link.
			if (e.button <= 1 && this.hitTest(e)) swallow(e);
		}, { capture: true });
		this.registerDomEvent(doc, "click", (e) => this.onClick(e), { capture: true });
		this.registerDomEvent(doc, "auxclick", (e) => {
			if (e.button === 1) this.onClick(e);
		}, { capture: true });
	}

	private imageAt(e: MouseEvent): { img: HTMLImageElement; file: TFile } | null {
		const node = e.target;
		if (!isImage(node)) return null;
		if (node.closest(".lightbox")) {
			const file = this.fileFromUrl(node.src);
			return file ? { img: node, file } : null;
		}
		const link = node.closest(".internal-embed")?.getAttribute("src")?.split(/[#|]/)[0];
		if (!link || !/\.svg$/i.test(link)) return null;
		const file = this.app.metadataCache.getFirstLinkpathDest(link, this.sourcePathOf(node));
		return file ? { img: node, file } : null;
	}

	private fileFromUrl(url: string): TFile | null {
		const path = safeDecode(url.split("?")[0] ?? "");
		if (!/\.svg$/i.test(path)) return null;
		const probe = "x.svg";
		const root = safeDecode(this.app.vault.adapter.getResourcePath(probe).split("?")[0] ?? "").slice(0, -probe.length);
		return path.startsWith(root) ? this.app.vault.getFileByPath(path.slice(root.length)) : null;
	}

	private sourcePathOf(img: HTMLImageElement): string {
		let path: string | undefined;
		this.app.workspace.iterateAllLeaves((leaf) => {
			if (leaf.view instanceof FileView && leaf.view.containerEl.contains(img)) path = leaf.view.file?.path;
		});
		return path ?? this.app.workspace.getActiveFile()?.path ?? "";
	}

	private linksOf(file: TFile): CacheEntry {
		const cached = this.cache.get(file.path);
		if (cached?.mtime === file.stat.mtime) return cached;
		const entry: CacheEntry = { mtime: file.stat.mtime, map: null, ready: Promise.resolve() };
		entry.ready = this.measure(file, entry);
		this.cache.set(file.path, entry);
		return entry;
	}

	private async measure(file: TFile, entry: CacheEntry): Promise<void> {
		try {
			entry.map = await measureLinks(await this.app.vault.cachedRead(file), this.app.vault.getName());
		} catch (error) {
			entry.map = { aspect: 0, areas: [] };
			console.error(`SVG Links: cannot read links of ${file.path}`, error);
		}
	}

	private hitIn(map: LinkMap | null, img: HTMLImageElement, e: MouseEvent): Hit | null {
		if (!map?.areas.length) return null;
		const picture = pictureBox(img.getBoundingClientRect(), map.aspect);
		const area = areaAt(map.areas, picture, e.clientX, e.clientY);
		return area && { img, area, picture };
	}

	private hitTest(e: MouseEvent): Hit | null {
		const image = this.imageAt(e);
		return image && this.hitIn(this.linksOf(image.file).map, image.img, e);
	}

	private onMove(e: MouseEvent, doc: Document): void {
		const hit = this.hitTest(e);
		if (!hit) {
			this.hideHighlight(doc);
			return;
		}
		let box = this.highlights.get(doc);
		if (!box) {
			box = doc.body.createDiv({ cls: "svg-links-highlight" });
			box.createDiv({ cls: "svg-links-label" });
			this.highlights.set(doc, box);
		}
		const { area, picture, img } = hit;
		box.setCssProps({
			"--svg-links-left": `${picture.left + area.x * picture.width}px`,
			"--svg-links-top": `${picture.top + area.y * picture.height}px`,
			"--svg-links-width": `${area.w * picture.width}px`,
			"--svg-links-height": `${area.h * picture.height}px`,
		});
		box.firstElementChild?.setText(describeTarget(area.target));
		box.addClass("is-visible");
		if (this.hovered !== img) this.hovered?.removeClass("svg-links-over");
		this.hovered = img;
		img.addClass("svg-links-over");
	}

	private hideHighlight(doc: Document): void {
		this.highlights.get(doc)?.removeClass("is-visible");
		this.hovered?.removeClass("svg-links-over");
		this.hovered = null;
	}

	private onClick(e: MouseEvent): void {
		const start = this.pressedAt;
		if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > DRAG_DISTANCE) return;
		const image = this.imageAt(e);
		if (!image) return;
		const zoomed = image.img.closest(".lightbox") !== null;
		if (!zoomed) this.lastSourcePath = this.sourcePathOf(image.img);

		const entry = this.linksOf(image.file);
		const follow = () => {
			const hit = this.hitIn(entry.map, image.img, e);
			if (hit) this.openTarget(hit, e);
			return hit !== null;
		};
		if (entry.map) {
			if (follow()) swallow(e);
		} else {
			// Touch screens click without hovering first, so the links may not be measured yet.
			void entry.ready.then(follow);
		}
	}

	private openTarget({ img, area }: Hit, e: MouseEvent): void {
		this.hideHighlight(img.ownerDocument);
		const { target } = area;
		if (target.kind === "url") {
			window.open(target.url);
			return;
		}
		const path = target.link.split("#")[0] ?? "";
		if (!this.app.metadataCache.getFirstLinkpathDest(path, this.lastSourcePath)) {
			new Notice(`Note not found: ${path}`);
			return;
		}
		activeDocument.querySelectorAll<HTMLElement>(".lightbox [class*='close']").forEach((button) => button.click());
		void this.app.workspace.openLinkText(target.link, this.lastSourcePath, Keymap.isModEvent(e));
	}
}

function swallow(e: MouseEvent): void {
	e.preventDefault();
	e.stopPropagation();
}

/** Compares the name rather than the class, which differs between popout windows. */
function isImage(target: EventTarget | null): target is HTMLImageElement {
	return (target as Node | null)?.nodeName === "IMG";
}
