import assert from "node:assert/strict";
import { utility, statistics, age } from "../src/utilities.js";
import { documents } from "../src/documents.js";
import { zip, item } from "../src/common.js";
import { PDFDocument } from "pdf-lib";
assert.equal(statistics("One two. Three").words, 3);
assert.equal(age("2000-03-09", new Date(2026, 2, 8)), 25);
for (const [id, s, o, expected] of [
  [30, "a\nb\na", {}, "a\nb"],
  [38, "New   Tool!", {}, "new-tool"],
  [43, '{ "a":1}', {}, '{"a":1}'],
  [70, "", { Value: 20, Other: 50 }, "10"],
  [76, "(30+5)*2", {}, "70"],
])
  assert.equal((await utility(id, s, "", o)).text, expected);
const lib = await PDFDocument.create();
lib.addPage([300, 400]);
lib.addPage([500, 600]);
const f = new File([await lib.save()], "a.pdf");
const noop = () => {};
for (const [id, fs, o, widths] of [
  [1, [f, f], {}, [300, 500, 300, 500]],
  [7, [f], { Pages: "2" }, [500]],
  [8, [f], { Pages: "2,1" }, [500, 300]],
]) {
  const r = await documents(id, fs, o, noop);
  assert.deepEqual(
    (await PDFDocument.load(await r.files[0].data.arrayBuffer()))
      .getPages()
      .map((p) => p.getWidth()),
    widths,
  );
}
const z = await zip([item("sample.txt", "contents")]);
const unpacked = await documents(85, [z], {}, noop);
assert.equal(await unpacked.files[0].data.text(), "contents");
console.log("Core processor assertions passed");
