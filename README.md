# SVG Links

Click a shape in an embedded SVG and open the note it links to.

Obsidian shows `![[diagram.svg]]` as a plain image, so links inside the file do nothing. This plugin makes them work in Reading view, in Live Preview and in the built-in image zoom view. Your notes and SVG files are never changed.

![A diagram with four linked boxes; the box under the pointer is outlined and shows the name of its note](./examples/screenshot.png)

## Installation

**From the community directory** (once the plugin is listed):

1. In Obsidian, open **Settings → Community plugins** and turn on community plugins if they are off.
2. Select **Browse**, search for **SVG Links**, then select **Install** and **Enable**.

**Manually:**

1. Download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/bartoszm/obsidian-svg-links/releases/latest).
2. Put them in the folder `.obsidian/plugins/svg-links/` of your vault. Create the folder if it does not exist.
3. Restart Obsidian and enable **SVG Links** in **Settings → Community plugins**.

The plugin needs Obsidian 1.16.0 or later. It has no settings.

## Usage

1. Wrap a shape of the SVG in an `<a>` element, in a text editor or with the link feature of your drawing tool:

   ```xml
   <a href="Bread%20dough#Kneading">
     <rect x="230" y="85" width="140" height="80"/>
     <text x="300" y="130">Knead</text>
   </a>
   ```

2. Embed the file as usual: `![[diagram.svg]]`.
3. Point at the shape to see where it leads, then click. Hold Ctrl (Cmd on macOS) or use the middle mouse button to open the note in a new tab.

[examples/demo.svg](./examples/demo.svg) is the complete file from the picture above.

## Supported links

| `href` | Opens |
| --- | --- |
| `My%20note`, `Folder/My%20note#Heading` | The note, found the same way as a `[[wikilink]]` |
| `obsidian://open?vault=My%20vault&amp;file=My%20note%23Heading` | The same, and the link also works when the SVG is opened in a browser |
| `https://…`, `mailto:…`, other `obsidian://…` | The browser, the mail app, or Obsidian |

`xlink:href` works too. In XML, write `&` as `&amp;`. Links with other schemes (such as `file:` or `javascript:`) and links to a part of the SVG itself (`#id`) are ignored.

## Limitations

- Renaming a note does not update links inside SVG files. A link to a missing note shows a message and does not create the note.
- The clickable area is the bounding rectangle of the linked shape.
- Only embeds of SVG files in the vault work, not SVG images from the web or SVG code in a note.
- Tested on desktop. The plugin should work on mobile, but this has not been tested.

## Privacy and security

The plugin makes no network requests of its own and collects no data. It reads the SVG files you embed. To measure link positions it lays each file out in a sandboxed frame, with scripts and remote resources blocked.

## Development

```bash
npm ci
npm run lint
npm test
npm run build
```

To release, set the same version in `manifest.json` and `package.json`, add it to `versions.json`, and push a tag with that version (no `v`). GitHub Actions builds a draft release.

## License

[MIT](./LICENSE)
