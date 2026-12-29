export interface Box {
	left: number;
	top: number;
	width: number;
	height: number;
}

/** A link area, as fractions of the whole picture, so it holds at any display size. */
export interface Area<T> {
	x: number;
	y: number;
	w: number;
	h: number;
	target: T;
}

/**
 * The part of the image element that the picture covers. An SVG keeps its proportions
 * and is centred when the element has a different shape, as with ![[a.svg|300x300]].
 */
export function pictureBox(element: Box, aspect: number): Box {
	const { left, top, width, height } = element;
	if (!(aspect > 0) || !width || !height) return element;
	const w = Math.min(width, height * aspect);
	const h = w / aspect;
	return { left: left + (width - w) / 2, top: top + (height - h) / 2, width: w, height: h };
}

/** The area under a point. The smallest one wins, so links may be nested. */
export function areaAt<T>(areas: Area<T>[], picture: Box, clientX: number, clientY: number): Area<T> | null {
	const x = (clientX - picture.left) / picture.width;
	const y = (clientY - picture.top) / picture.height;
	let best: Area<T> | null = null;
	for (const a of areas) {
		const inside = x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h;
		if (inside && (!best || a.w * a.h < best.w * best.h)) best = a;
	}
	return best;
}
