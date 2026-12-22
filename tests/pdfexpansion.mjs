import chrome from '@sparticuz/chromium'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import JSZip from 'jszip'
import { PDFDocument } from '@cantoo/pdf-lib'
const b = await chromium.launch({ args: chrome.args.filter(a => !a.includes('disable-web-security')), executablePath: await chrome.executablePath() })
const p = await b.newPage({ acceptDownloads: true })
p.setDefaultTimeout(20000)
p.on('pageerror', e => console.log('PAGE ERROR', e.message))
const base = 'http://localhost:4173/tools/', click = n => p.getByRole('button', { name: n, exact: true }).first().click(), goto = async name => { await p.goto(base + name); await p.locator('.work').first().waitFor() }
const decode = a => Buffer.from(a, 'base64')
const asBytes = async fn => {
  const arr = await p.evaluate(async name => {
    const { PDFDocument: P, StandardFonts } = await import('/modules/@cantoo-pdf-lib.js')
    const docx = await import('/modules/docx.js')
    const PptxGenJS = (await import('/modules/pptxgenjs.js')).default
    const X = await import('/modules/xlsx.js')
    if (name === 'pdf' || name === 'pdf2') {
      const d = await P.create(); const font = await d.embedFont(StandardFonts.Helvetica)
      for (let i = 0; i < 2; i++) {
        const pg = d.addPage([595, 842])
        pg.drawText(name === 'pdf' ? 'CONFIDENTIAL Hello World' : 'SECOND VERSION Different Content', { x: 40, y: 780, size: 18, font })
        pg.drawText('Invoice 42', { x: 40, y: 730, size: 12, font })
        pg.drawText('Item', { x: 40, y: 680, size: 12, font })
        pg.drawText('Qty', { x: 220, y: 680, size: 12, font })
        pg.drawText('Total', { x: 340, y: 680, size: 12, font })
        pg.drawText('Widget', { x: 40, y: 650, size: 12, font })
        pg.drawText('2', { x: 220, y: 650, size: 12, font })
        pg.drawText('100', { x: 340, y: 650, size: 12, font })
      }
      return [...new Uint8Array(await d.save())]
    }
    if (name === 'docx') {
      const { Document, Paragraph, TextRun, Packer } = docx
      const doc = new Document({ sections: [{ children: [new Paragraph({ children: [new TextRun({ text: 'Hello World', bold: true })] }), new Paragraph('Invoice 42')] }] })
      const blob = await Packer.toBlob(doc)
      return [...new Uint8Array(await blob.arrayBuffer())]
    }
    if (name === 'pptx') {
      const pptx = new PptxGenJS(); pptx.layout = 'LAYOUT_WIDE'
      const s = pptx.addSlide(); s.background = { color: 'FFFFFF' }; s.addText('Hello World', { x: 1, y: 1, w: 8, h: 1, fontSize: 36 })
      const blob = await pptx.write({ outputType: 'blob' })
      return [...new Uint8Array(await blob.arrayBuffer())]
    }
    if (name === 'xlsx') {
      const book = X.utils.book_new(); X.utils.book_append_sheet(book, X.utils.aoa_to_sheet([['Item', 'Qty', 'Total'], ['Widget', 2, 100]]), 'Sheet1')
      return [...new Uint8Array(X.write(book, { type: 'array', bookType: 'xlsx' }))]
    }
    return null
  }, fn)
  return Buffer.from(arr)
}
await p.goto(base); const pdf = await asBytes('pdf'), pdf2 = await asBytes('pdf2'), docx = await asBytes('docx'), pptx = await asBytes('pptx'), xlsx = await asBytes('xlsx')
const png = decode(await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 120; c.height = 60; const g = c.getContext('2d'); g.fillStyle = '#ff0000'; g.fillRect(0, 0, 120, 60); return c.toDataURL().split(',')[1] }))
const upload = async (files) => p.locator('input[type=file]').first().setInputFiles(files)
const f = (name, mimeType, buffer) => ({ name, mimeType, buffer })
const process = async () => { await click(/^Process$/) }
const download = async () => { const d = p.waitForEvent('download'); await click('Process'); const dl = await d; const name = dl.suggestedFilename(); return { name, data: await fs.readFile(await dl.path()) } }
const downloadButton = async re => { const d = p.waitForEvent('download'); await p.getByRole('button', { name: re }).first().click(); const dl = await d; return { name: dl.suggestedFilename(), data: await fs.readFile(await dl.path()) } }
const pdfText = async (buffer, password) => p.evaluate(async ({ b64, password }) => {
  const lib = await import('/modules/pdfjs-dist.js'); lib.GlobalWorkerOptions.workerSrc = '/modules/pdf.worker.min.mjs'
  const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0))
  try { const d = await lib.getDocument({ data: bytes, password, isEvalSupported: false }).promise; let out = ''; for (let i = 1; i <= d.numPages; i++) out += (await (await d.getPage(i)).getTextContent()).items.map(x => x.str).join(' ') + '\n'; await d.destroy(); return { ok: true, pages: d.numPages, text: out } } catch (e) { return { ok: false, error: e.message } }
}, { b64: buffer.toString('base64'), password })
const assertResult = async label => { await p.locator('.work h2, .err').first().waitFor(); if (await p.locator('.err').count()) throw Error(label + ': ' + await p.locator('.err').first().textContent()) }
const passed = []
try {
  await goto('pdf-to-word'); await upload(f('sample.pdf', 'application/pdf', pdf)); const r = await download(); const z = await JSZip.loadAsync(r.data); assert(z.file('word/document.xml')); assert.match(await z.file('word/document.xml').async('string'), /Hello World/); passed.push('117 PDF to Word')
  await goto('pdf-to-powerpoint'); await upload(f('sample.pdf', 'application/pdf', pdf)); const r118 = await download(); const z118 = await JSZip.loadAsync(r118.data); assert(z118.file('ppt/slides/slide1.xml')); assert(z118.file('ppt/slides/slide2.xml')); passed.push('118 PDF to PowerPoint')
  await goto('pdf-to-excel'); await upload(f('sample.pdf', 'application/pdf', pdf)); const r119 = await download(); const z119 = await JSZip.loadAsync(r119.data); assert(z119.file('xl/worksheets/sheet1.xml')); assert.match(await z119.file('xl/worksheets/sheet1.xml').async('string'), /Widget|Invoice/); passed.push('119 PDF to Excel')
  await goto('word-to-pdf'); await upload(f('sample.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', docx)); const r120 = await download(); assert.equal((await PDFDocument.load(r120.data)).getPageCount(), 1); passed.push('120 Word to PDF')
  await goto('powerpoint-to-pdf'); await upload(f('sample.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', pptx)); const r121 = await download(); assert.equal((await PDFDocument.load(r121.data)).getPageCount(), 1); passed.push('121 PowerPoint to PDF')
  await goto('excel-to-pdf'); await upload(f('sample.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xlsx)); const r122 = await download(); assert.equal((await PDFDocument.load(r122.data)).getPageCount(), 1); passed.push('122 Excel to PDF')
  await goto('edit-pdf'); await upload(f('sample.pdf', 'application/pdf', pdf)); await p.locator('canvas.preview').waitFor(); await click('+ Text'); const r123 = await downloadButton('Export PDF'); assert((await PDFDocument.load(r123.data)).getPageCount() === 2 && r123.data.length > pdf.length); passed.push('123 Edit PDF')
  await goto('sign-pdf'); await upload(f('sample.pdf', 'application/pdf', pdf)); await p.locator('canvas').first().waitFor(); await p.locator('input[type=file]').nth(1).setInputFiles(f('sign.png', 'image/png', png)); await click('Place signature'); const r124 = await downloadButton('Export PDF'); assert(r124.data.length > pdf.length); passed.push('124 Sign PDF')
  await goto('watermark-pdf'); await upload([f('sample.pdf', 'application/pdf', pdf), f('mark.png', 'image/png', png)]); await p.getByLabel('Source').selectOption('Image (second file)'); const r125 = await download(); assert.equal((await PDFDocument.load(r125.data)).getPageCount(), 2); passed.push('125 Watermark PDF')
  await goto('html-to-pdf'); await upload(f('page.html', 'text/html', Buffer.from('<h1>Hello HTML</h1><p>Private browser conversion</p>'))); const r126 = await download(); assert.equal((await PDFDocument.load(r126.data)).getPageCount(), 1); passed.push('126 HTML to PDF')
  await goto('protect-pdf'); await upload(f('sample.pdf', 'application/pdf', pdf)); await p.getByLabel('Password').fill('secret123'); await p.getByLabel('Owner').fill('owner123'); const r127 = await download(); assert(r127.data.includes(Buffer.from('/Encrypt'))); await assert.rejects(() => PDFDocument.load(r127.data)); assert.equal((await PDFDocument.load(r127.data, { password: 'secret123' })).getPageCount(), 2); passed.push('127 Protect PDF')
  await goto('organize-pdf'); await upload(f('sample.pdf', 'application/pdf', pdf)); await p.getByLabel('Order').fill('2,1,blank'); const r128 = await download(); assert.equal((await PDFDocument.load(r128.data)).getPageCount(), 3); passed.push('128 Organize PDF')
  await goto('pdf-to-pdf-a'); await upload(f('sample.pdf', 'application/pdf', pdf)); const r129 = await download(); assert(r129.data.includes(Buffer.from('pdfaid:part')) && r129.data.includes(Buffer.from('GTS_PDFA1'))); passed.push('129 PDF to PDF/A')
  await goto('repair-pdf'); await upload(f('broken.pdf', 'application/pdf', pdf.subarray(0, Math.floor(pdf.length * 0.78)))); const r130 = await download(); assert((await PDFDocument.load(r130.data)).getPageCount() > 0); passed.push('130 Repair PDF')
  await goto('pdf-page-numbers'); await upload(f('sample.pdf', 'application/pdf', pdf)); const r131 = await download(); assert.match((await pdfText(r131.data)).text, /Page 1|1 \/ 2|(?<!\d)1(?!\d)/); passed.push('131 PDF Page Numbers')
  await goto('scan-to-pdf'); await p.locator('input[type=file]').first().setInputFiles(f('scan.png', 'image/png', png)); const r132 = await downloadButton('Export PDF'); assert.equal((await PDFDocument.load(r132.data)).getPageCount(), 1); passed.push('132 Scan to PDF')
  await goto('compare-pdf'); await upload([f('a.pdf', 'application/pdf', pdf), f('b.pdf', 'application/pdf', pdf2)]); process(); await assertResult('133'); const dl133 = p.waitForEvent('download'); await p.getByRole('button', { name: 'Download ZIP' }).click(); const z133 = await JSZip.loadAsync(await (await dl133).path()); assert(z133.file('comparison.pdf') && z133.file('text-diff.txt')); passed.push('133 Compare PDF')
  await goto('redact-pdf'); await upload(f('sample.pdf', 'application/pdf', pdf)); const canvasEl = p.locator('canvas.preview'); await canvasEl.waitFor(); const box = await canvasEl.boundingBox(); await p.mouse.move(box.x + 5, box.y + 5); await p.mouse.down(); await p.mouse.move(box.x + box.width - 5, box.y + box.height - 5, { steps: 6 }); await p.mouse.up(); const r134 = await downloadButton('Export PDF'); const info134 = await pdfText(r134.data); assert(!info134.text.includes('CONFIDENTIAL') && !info134.text.includes('Hello World')); passed.push('134 Redact PDF')
  await goto('crop-pdf'); await upload(f('sample.pdf', 'application/pdf', pdf)); await p.getByLabel('Left').fill('60'); await p.getByLabel('Right').fill('60'); await p.getByLabel('Top').fill('80'); await p.getByLabel('Bottom').fill('80'); const r135 = await downloadButton('Export PDF'); const doc135 = await PDFDocument.load(r135.data); assert(Math.abs(doc135.getPage(0).getWidth() - 475) < 2); passed.push('135 Crop PDF')
  await goto('pdf-forms'); await upload(f('sample.pdf', 'application/pdf', pdf)); await click('Create form'); await p.getByLabel('Field name').fill('Customer'); const created = await downloadButton('Export PDF'); assert.equal((await PDFDocument.load(created.data)).getForm().getFields().length, 1); await upload(f('form-created.pdf', 'application/pdf', created.data)); await p.getByLabel(/Customer/).fill('Alice'); const filled = await downloadButton('Export PDF'); assert.match((await pdfText(filled.data)).text, /Alice/); passed.push('136 PDF Forms')
  await goto('translate-pdf'); await upload(f('sample.pdf', 'application/pdf', pdf)); await p.getByLabel('Method').selectOption('Offline glossary'); await p.getByLabel('Target').selectOption('Spanish'); const r137 = await downloadButton(/\.pdf$/); assert.match((await pdfText(r137.data)).text, /hola|documento/i); passed.push('137 Translate PDF')
  await goto('pdf-to-markdown'); await upload(f('sample.pdf', 'application/pdf', pdf)); const r138 = await downloadButton('Download .md'); assert.match(r138.data.toString(), /Hello World|Invoice 42/); passed.push('138 PDF to Markdown')
  console.log('ALL PASSED', passed.length, passed.join(', '))
} catch (e) { console.log('FAILED', e.stack?.split('\n').slice(0, 6).join('\n')); console.log('PASSED', passed.length, passed) } finally { await b.close() }
