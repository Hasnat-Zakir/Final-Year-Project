// CSV with RFC 4180 quoting plus spreadsheet-formula protection: cells starting with = + - @ (or tab/CR) are
// prefixed with an apostrophe so Excel/Sheets never execute user-supplied text as a formula.
const FORMULA_START = /^[=+\-@\t\r]/;

const cell = (v) => {
  if (v === null || v === undefined) return '';
  let s = v instanceof Date ? v.toISOString() : String(v);
  if (FORMULA_START.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const toCsv = (columns, rows) => [
  columns.map((c) => cell(c.header)).join(','),
  ...rows.map((r) => columns.map((c) => cell(c.value(r))).join(',')),
].join('\r\n');

module.exports = { toCsv, cell };
