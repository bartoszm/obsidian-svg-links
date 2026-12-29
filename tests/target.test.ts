import assert from "node:assert/strict";
import { test } from "node:test";
import { describeTarget, parseTarget } from "../src/target.ts";

const note = (link: string) => ({ kind: "note", link });
const url = (value: string) => ({ kind: "url", url: value });

test("plain note names, with and without encoding", () => {
	assert.deepEqual(parseTarget("Folder/My%20note#Some heading", "V"), note("Folder/My note#Some heading"));
	assert.deepEqual(parseTarget("100%.md", "V"), note("100%.md"));
});

test("obsidian://open links to this vault become notes", () => {
	assert.deepEqual(parseTarget("obsidian://open?vault=My%20vault&file=A%23B", "My vault"), note("A#B"));
	assert.deepEqual(parseTarget("obsidian://open?file=C++", "V"), note("C++"));
});

test("other vaults, web and mail stay URLs", () => {
	for (const href of ["obsidian://open?vault=Other&file=A", "https://example.com/a#b", "mailto:a@example.com"]) {
		assert.deepEqual(parseTarget(href, "V"), url(href));
	}
});

test("unsafe and inert links are ignored", () => {
	for (const href of ["", " ", "#shape", "javascript:alert(1)", " JavaScript:alert(1)", "file:///etc/hosts", "data:text/html,x", "//example.com"]) {
		assert.equal(parseTarget(href, "V"), null, href);
	}
});

test("label", () => assert.equal(describeTarget({ kind: "note", link: "A#B" }), "A › B"));
