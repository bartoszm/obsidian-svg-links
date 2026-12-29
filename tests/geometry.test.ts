import assert from "node:assert/strict";
import { test } from "node:test";
import { areaAt, pictureBox } from "../src/geometry.ts";

const page = { left: 100, top: 50, width: 200, height: 100 };

test("picture fills an element of the same shape", () => {
	assert.deepEqual(pictureBox(page, 2), page);
});

test("picture is centred in an element of another shape", () => {
	assert.deepEqual(pictureBox({ left: 0, top: 0, width: 300, height: 300 }, 2), { left: 0, top: 75, width: 300, height: 150 });
	assert.deepEqual(pictureBox({ left: 0, top: 0, width: 300, height: 100 }, 1), { left: 100, top: 0, width: 100, height: 100 });
});

test("smallest area under the point wins", () => {
	const areas = [
		{ x: 0, y: 0, w: 0.5, h: 1, target: "outer" },
		{ x: 0.1, y: 0.1, w: 0.1, h: 0.2, target: "inner" },
	];
	assert.equal(areaAt(areas, page, 130, 70)?.target, "inner");
	assert.equal(areaAt(areas, page, 180, 130)?.target, "outer");
	assert.equal(areaAt(areas, page, 250, 70), null);
});
