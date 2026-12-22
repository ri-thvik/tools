import { accept, studio, interactive, pdfStudio } from "./settings.js";
import * as I from "lucide-react";
export const categories = [
  "PDF Tools",
  "Image Tools",
  "Text Tools",
  "Developer Tools",
  "Data Tools",
  "Productivity",
  "File Tools",
  "Creative Studio",
];
export const icons = [
  I.FileText,
  I.Image,
  I.Type,
  I.CodeXml,
  I.Database,
  I.Zap,
  I.Folder,
  I.Palette,
];
export const hues = [
  "red",
  "purple",
  "blue",
  "green",
  "pink",
  "orange",
  "teal",
  "purple",
];
const special: Record<number, [typeof I.Image, string]> = {
  1: [I.Files, "red"],
  3: [I.FileDown, "red"],
  13: [I.ImageDown, "purple"],
  14: [I.Proportions, "blue"],
  15: [I.Images, "teal"],
  23: [I.ScanLine, "pink"],
  27: [I.ScanText, "blue"],
  28: [I.WholeWord, "blue"],
  29: [I.CaseSensitive, "purple"],
  41: [I.Braces, "green"],
  54: [I.Fingerprint, "teal"],
  57: [I.Pipette, "pink"],
  68: [I.QrCode, "teal"],
  69: [I.KeyRound, "orange"],
  70: [I.Percent, "blue"],
  76: [I.Calculator, "green"],
  84: [I.Archive, "orange"],
  90: [I.Blend, "pink"],
  101: [I.Type, "purple"],
  102: [I.MonitorPlay, "red"],
  112: [I.Palette, "orange"],
  117: [I.FileType2, "red"],
  118: [I.Presentation, "orange"],
  119: [I.FileSpreadsheet, "green"],
  120: [I.FileOutput, "blue"],
  121: [I.MonitorPlay, "purple"],
  122: [I.TableProperties, "teal"],
  123: [I.PenLine, "pink"],
  124: [I.Signature, "blue"],
  125: [I.Stamp, "orange"],
  126: [I.FileCode2, "green"],
  127: [I.FileLock2, "red"],
  128: [I.Files, "purple"],
  129: [I.FileCheck2, "teal"],
  130: [I.Wrench, "orange"],
  131: [I.Hash, "blue"],
  132: [I.ScanLine, "pink"],
  133: [I.GitCompare, "purple"],
  134: [I.Eraser, "red"],
  135: [I.Crop, "green"],
  136: [I.FormInput, "teal"],
  137: [I.Languages, "blue"],
  138: [I.ScrollText, "orange"],
};
const rows = `PDF Merger|Combine multiple PDFs into one file.
PDF Splitter|Separate pages into individual PDFs.
PDF Compressor|Optimize PDF files for smaller storage.
PDF to Images|Render PDF pages as PNG or JPG.
Images to PDF|Turn your photos into a PDF document.
PDF Rotator|Rotate selected pages in a document.
PDF Page Extractor|Save specific pages as a new PDF.
PDF Page Reorder|Arrange pages in a custom order.
PDF Metadata Viewer|Inspect PDF details and properties.
PDF Text Extractor|Copy selectable text from PDFs.
PDF OCR|Recognize text in scanned pages.
PDF Password Utility|Check document encryption status.
Image Compressor|Reduce file size with quality controls.
Image Resizer|Resize images to any dimension.
Image Converter|Convert between PNG, JPG and WebP.
Image Cropper|Trim photos to a new frame.
Image Rotator|Rotate or mirror an image.
Image Watermark|Stamp a custom label on a photo.
Image to Base64|Encode a picture as a data URL.
Base64 to Image|Decode and preview image data.
Image Color Picker|Sample colors from any pixel.
Image Metadata Viewer|Inspect dimensions and EXIF data.
AI Background Remover|Remove image backgrounds with AI.
Text Background Remover|Isolate lettering on transparent pixels.
Image Enhancer|Adjust light, sharpness and color.
Screenshot Editor|Crop and annotate screen captures.
Image to Text|Read text from photos using OCR.
Word Counter|Count words, characters and sentences.
Case Converter|Switch text between common cases.
Remove Duplicate Lines|Keep the first copy of each line.
Text Diff Checker|Highlight changes between texts.
Find and Replace|Replace matching phrases in text.
Remove Extra Spaces|Normalize irregular whitespace.
Lorem Ipsum Generator|Generate sample text for layouts.
Markdown Editor|Preview and save Markdown documents.
Text Reverser|Reverse characters, words or lines.
Text Sorter|Sort lines in alphabetical order.
Text to Slug|Create clean URL-friendly slugs.
URL Encoder and Decoder|Escape and unescape URL components.
Text Statistics|Explore frequencies and reading time.
JSON Formatter|Format and beautify JSON data.
JSON Validator|Locate errors in JSON syntax.
JSON Minifier|Remove unnecessary JSON whitespace.
JSON Viewer|Explore a collapsible JSON tree.
JSON Diff|Compare two JSON documents.
CSV to JSON|Convert CSV rows to JSON objects.
JSON to CSV|Export records as comma-separated data.
HTML Formatter|Organize HTML markup.
CSS Formatter|Beautify style sheets.
JavaScript Formatter|Format JavaScript source code.
SQL Formatter|Indent and organize SQL queries.
Regex Tester|Highlight regular expression matches.
Base64 Encoder and Decoder|Convert Unicode text to and from Base64.
UUID Generator|Create random unique identifiers.
Hash Generator|Compute a SHA digest of text.
JWT Decoder|Read token headers and payloads. Decoding does not verify signatures.
Color Converter|Translate HEX, RGB and HSL values.
Code Screenshot Generator|Create highlighted code images.
HTML Previewer|Preview markup in an isolated frame.
CSV Viewer|View CSV rows as a table.
CSV Cleaner|Trim cells and remove duplicate rows.
CSV Analyzer|Count rows, columns and empty cells.
Duplicate Row Finder|Find repeated records in CSV data.
Mock Data Generator|Generate synthetic contact records.
Excel Viewer|Browse workbook sheets.
Excel to CSV|Save spreadsheet sheets as CSV files.
CSV to Excel|Create an XLSX workbook from CSV.
QR Code Generator|Create custom QR codes instantly.
Password Generator|Generate strong, secure passwords.
Percentage Calculator|Compute percentages and relative change.
Age Calculator|Calculate age from a birth date.
Date Calculator|Shift dates or find days between them.
Unit Converter|Convert measurements across units.
File Size Converter|Compare bytes and storage units.
Timestamp Converter|Convert Unix seconds and dates.
Calculator|Evaluate arithmetic expressions.
Stopwatch|Track time and record laps.
Countdown Timer|Count down a duration in seconds.
Random Number Generator|Pick an integer in a range.
Random Choice Picker|Choose one item from a list.
File Information Viewer|Check file sizes, types and dates.
File Hash Checker|Calculate SHA-256 checksums.
Bulk File Renamer|Rename a batch with a pattern.
ZIP Creator|Bundle multiple files into an archive.
ZIP Extractor|Inspect and unpack ZIP archives.
Duplicate File Finder|Compare files by content digest.
File Type Detector|Identify common binary formats.
Image Contact Sheet Generator|Build a grid of image previews.
File Comparison|Highlight differences between text files.
Text Behind Image|Layer typography behind a subject.
Background Changer|Replace a background with colors or photos.
Background Blur|Soften the scene behind your subject.
Object Remover|Manually clone pixels over unwanted areas.
Image Upscaler|Enlarge photos with local super-resolution.
Photo Color Grading|Fine-tune photographic tones.
Photo Filters|Blend creative looks into photos.
Perspective Corrector|Straighten a four-corner selection.
Reflection Maker|Create a fading mirror reflection.
Cartoon Photo Maker|Simplify colors and trace edges.
Pixel Art Converter|Create a reduced-color pixel grid.
Text on Image|Arrange text layers over photos.
YouTube Thumbnail Maker|Design a 1280 × 720 video cover.
Social Media Post Maker|Compose graphics for social feeds.
Photo Collage Maker|Arrange photos into a custom layout.
Meme Generator|Create classic outlined captions.
Simple Logo Maker|Combine shapes, icons and type.
Image Border Maker|Frame your image with custom borders.
Rounded Corners|Round individual corners on transparency.
Image Splitter|Cut an image into grid tiles.
Image Joiner|Stack photos vertically or horizontally.
Favicon Generator|Generate a set of browser icons.
Color Palette Extractor|Discover dominant colors in a photo.
Passport Photo Maker|Prepare ID photos. Official acceptance is not guaranteed.
Image DPI Changer|Change print density without resampling pixels.
Image Overlay Tool|Blend images with editable layers.
Photo Mosaic Maker|Rebuild a photo with color-matched tiles.
PDF to Word|Convert PDF text into an editable DOCX document.
PDF to PowerPoint|Turn PDF pages into a PPTX presentation.
PDF to Excel|Extract PDF tables into an XLSX workbook.
Word to PDF|Convert a DOCX document into a PDF.
PowerPoint to PDF|Convert a PPTX presentation into a PDF.
Excel to PDF|Render spreadsheet sheets into a PDF.
Edit PDF|Add text, images, shapes and notes to a PDF.
Sign PDF|Draw or upload a signature and place it on a PDF.
Watermark PDF|Stamp text or image watermarks across pages.
HTML to PDF|Render an HTML document into a PDF.
Protect PDF|Encrypt a PDF with genuine AES password protection.
Organize PDF|Delete, insert, rotate and reorder pages.
PDF to PDF/A|Add archival PDF/A structure where supported.
Repair PDF|Attempt to recover readable content from damaged PDFs.
PDF Page Numbers|Add customizable numbering to PDF pages.
Scan to PDF|Capture camera pages and save them as a PDF.
Compare PDF|Compare two PDFs visually and by extracted text.
Redact PDF|Permanently remove selected content from a PDF.
Crop PDF|Trim page margins or a selected area.
PDF Forms|Create and fill interactive AcroForm fields.
Translate PDF|Extract and translate PDF text with a local method.
PDF to Markdown|Convert PDF content into structured Markdown.`;
export const tools = rows.split("\n").map((row, i) => {
  const id = i + 1,
    cat =
      id <= 12 || id >= 117
        ? 0
        : id <= 27 || (id >= 90 && id <= 100)
          ? 1
          : id <= 40
            ? 2
            : id <= 59
              ? 3
              : id <= 67
                ? 4
                : id <= 80
                  ? 5
                  : id <= 89
                    ? 6
                    : 7;
  const [name, desc] = row.split("|"),
    [Icon, hue] = special[id] || [icons[cat], hues[cat]],
    category = categories[cat],
    route = "/tools/" + name.toLowerCase().replace(/ /g, "-");
  const formats =
    accept(id) || ([77, 78].includes(id) ? "Timer" : "Text and values");
  const component = studio.includes(id)
    ? "editor"
    : pdfStudio.includes(id)
      ? "pdfstudio"
      : interactive.includes(id)
        ? "interactive"
        : [77, 78].includes(id)
          ? "timer"
          : "utility";
  return {
    id,
    name,
    desc,
    category,
    cat,
    Icon,
    hue,
    route,
    formats,
    component,
    status:
      id === 93
        ? "manual"
        : id === 94
          ? "optional model"
          : id >= 117
            ? "browser conversion"
            : "local",
    keywords: [name, desc, category, id === 23 ? "cutout transparent" : ""]
      .join(" ")
      .toLowerCase(),
    popular: [13, 1, 68, 41, 23, 28, 69, 14].indexOf(id),
    featured: [90, 102, 112, 27].includes(id),
  };
});
export type Tool = (typeof tools)[number];
