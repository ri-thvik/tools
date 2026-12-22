# Creative tools audit

Scope: every creative/image-design tool in the actual TOOLBOX registry
(138 tools, 8 categories). Existing routes and IDs were preserved. The
central defect was that eight unrelated tools all rendered the same
Fabric object editor (`src/Editor.jsx`); that editor has been replaced by
purpose-built workspaces.

## Shared-editor tools (previously identical)

| ID | Tool | Route | New interface | Key controls |
| --- | --- | --- | --- | --- |
| 26 | Screenshot Editor | `/tools/screenshot-editor` | Screenshot mockup studio | Upload/paste/drop, browser/phone/tablet/laptop frames, address bar, crop, annotations (text/arrow/box/highlight/redact), background gradient/solid, padding, radius, shadow, screenshot zoom/position, export |
| 101 | Text on Image | `/tools/text-on-image` | Typography editor | Multi text layers, font, size, bold/italic, color, alignment, letter spacing, line height, outline, shadow, text background, opacity, rotation, position, duplicate/delete/reorder, export |
| 102 | YouTube Thumbnail Maker | `/tools/youtube-thumbnail-maker` | 1280×720 thumbnail workspace | Background image, + Text, title/subtitle/badge, style presets, title size, alignment, colors, overlay, text position, undo/redo, export |
| 103 | Social Media Post Maker | `/tools/social-media-post-maker` | Platform-aware social image maker | 10 platform size presets + custom, background gradient/solid/image, photo placement, headline/supporting line/handle, type controls, overlay, export |
| 104 | Photo Collage Maker | `/tools/photo-collage-maker` | Collage builder | Multi-photo library, 7 layout presets, rows/columns, click/drag assignment, per-cell replace, reposition/zoom, spacing, margin, radius, border, background color/image, aspect presets/custom, export |
| 105 | Meme Generator | `/tools/meme-generator` | Meme caption workspace | Image or built-in template, top/bottom captions, swap, uppercase, font, size, alignment, fill/outline colors, outline width, caption positions, export |
| 106 | Simple Logo Maker | `/tools/simple-logo-maker` | Logo mark builder | 9 icon shapes, stacked/horizontal/icon-only layouts, brand + tagline, font, name size, icon scale, colors, palette presets, transparent background, canvas size, export |
| 115 | Image Overlay Tool | `/tools/image-overlay-tool` | Layered blending workspace | Multiple image layers, opacity, 10 blend modes, scale, X/Y (drag or sliders), visibility, reorder, remove, canvas size, export |

`src/Editor.jsx` is now only a dispatcher. Each editor lives in
`src/creative/` and imports shared primitives from `src/creative/kit.jsx`
(upload, image loading, draw helpers, history, form controls, export).

### Also upgraded

| ID | Tool | New interface | Key controls |
| --- | --- | --- | --- |
| 68 | QR Code Generator | Dedicated live QR workspace | Text/URL, email, Wi-Fi and contact payloads, foreground/background colors, size, quiet margin, error correction, live preview, PNG/SVG download |

## Creative Studio processors (already distinct, verified)

| ID | Tool | Interface / workflow | Output |
| --- | --- | --- | --- |
| 90 | Text Behind Image | Subject mask canvas + typography controls (font, size, spacing, leading, gradient, shadow, outline, rotation) | PNG/JPG |
| 91 | Background Changer | Subject mask + background color/gradient/photo, scale/position/blur | PNG/JPG |
| 92 | Background Blur | Subject mask + blur amount | PNG/JPG |
| 93 | Object Remover | Manual clone brush (source point, brush, restore, undo/redo) | PNG/JPG |
| 94 | Image Upscaler | Scale 2×/4×, browser interpolation or local ESRGAN Slim | PNG |
| 95 | Photo Color Grading | Preset, brightness/contrast/saturation, temperature/tint, highlights/shadows, RGB offsets | PNG/JPG |
| 96 | Photo Filters | 11 looks + intensity | PNG/JPG |
| 97 | Perspective Corrector | Draggable four-corner selection + projective preview | PNG/JPG |
| 98 | Reflection Maker | Vertical/horizontal/water reflection, spacing, opacity, fade | PNG/JPG |
| 99 | Cartoon Photo Maker | Levels, edge threshold, intensity | PNG/JPG |
| 100 | Pixel Art Converter | Pixel size, levels, plain/grid | PNG/JPG |
| 107 | Image Border Maker | Outer/inner border, width, radius, color, solid/dashed | PNG/JPG |
| 108 | Rounded Corners | Independent TL/TR/BR/BL radii | PNG |
| 109 | Image Splitter | Grid rows/columns with on-image guides; per-tile or ZIP download | PNG tiles |
| 110 | Image Joiner | Horizontal/vertical, alignment, resize, spacing, background | PNG/JPG |
| 111 | Favicon Generator | 8 PNG sizes + ICO + HTML snippet | PNG/ICO |
| 112 | Color Palette Extractor | 5/8/10 dominant tones with HEX/RGB/HSL | Palette + text |
| 113 | Passport Photo Maker | US/UK/Canada presets, zoom/position, background, single or print sheet at 300 DPI | PNG |
| 114 | Image DPI Changer | Print-density metadata without resampling | PNG |
| 116 | Photo Mosaic Maker | Source photo + tile images, tile size, nearest-color mosaic | PNG/JPG |

Other image tools (13–25) remain dedicated processors with their own settings
(compressor, resizer, converter, cropper, rotator, watermark, base64, color
picker, metadata, background removal, text background removal, enhancer,
screenshot editor, OCR).

## Not present in this project

The generic brief also listed Gradient Generator, Palette Generator, SVG
Viewer/Inspector and Background Generator. They are not in the TOOLBOX
registry, and this task required preserving the existing 138-tool registry
and routes. The closest existing tools are Color Palette Extractor (112),
QR Code Generator (68) and Favicon Generator (111). No placeholder tool was
added just to claim coverage.

## Verification

- `npx tsc --noEmit` passes.
- `npm run build` passes.
- `tests/editors.mjs` opens all eight editor routes, asserts their interfaces
  are distinct, uploads images, exercises undo/redo and reads real exports.
- `tests/creative.mjs` verifies collage placement, thumbnail undo/redo and
  ESRGAN output.
- Manual browser checks in Chrome (Windows) covered upload, export, reset and
  theme-compatible layouts. No physical mobile, Safari or Firefox run was
  performed in this environment.
