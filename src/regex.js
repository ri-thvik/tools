self.onmessage = ({ data: [s, p, f] }) => {
  try {
    const parts = [],
      matches = [];
    let last = 0;
    for (const m of s.matchAll(new RegExp(p, f.includes("g") ? f : f + "g"))) {
      parts.push(
        { value: s.slice(last, m.index) },
        { value: m[0], added: true },
      );
      last = m.index + m[0].length;
      matches.push(m[0]);
      if (matches.length > 25000) throw Error("Too many matches");
    }
    parts.push({ value: s.slice(last) });
    postMessage({
      parts,
      text: matches.length + " matches\n" + matches.join("\n"),
    });
  } catch (e) {
    postMessage({ error: e.message });
  }
};
