// Fastest Log Secret Redactor: Mask PII & Keys
//
// Semantics are exactly the brief's three whole-text replacements, in order:
//   (1) /(sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g            -> [KEY]
//   (2) /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g -> [EMAIL]
//   (3) /\b(?:\d{4}[- ]?){3}\d{4}\b/g               -> [CARD]
//
// Two speed ideas, both byte-exact on valid UTF-8 input (no BOM/NUL):
//
// * Work on the latin1 view of the bytes. Every character the patterns
//   name is ASCII, and every non-ASCII byte (>= 0x80) is a non-word
//   character for \b just like the decoded non-ASCII character (or each
//   half of a surrogate pair) is, so matches start/end at exactly the
//   same byte offsets and no match ever contains a non-ASCII byte.
//   Writing the result back as latin1 therefore reproduces every
//   untouched byte exactly (CRLF, missing final newline, emoji, ...),
//   while keeping the string one-byte for the regex engine instead of
//   the two-byte string a UTF-8 decode with any non-ASCII would give.
//
// * The email pass is done by hand around each '@' instead of with the
//   regex. The regex tries its local-part class at almost every word
//   character and rescans each word hunting for '@'; indexOf('@') jumps
//   straight to the only positions that can matter. For a given '@' the
//   regex's leftmost match ending at that '@' uses the longest local
//   run of [A-Za-z0-9._%+-] ending there (clamped to where the previous
//   match ended, since the search resumes there), and its greedy
//   domain with backtracking picks the last '.' in the maximal
//   [A-Za-z0-9.-] run after the '@' that has at least one domain
//   character before it and at least two letters after it, ending after
//   the maximal letter run following that dot. If that fails, no shorter
//   local part can help (the domain does not depend on it) and no match
//   can span this '@' to a later one (the local class excludes '@'), so
//   moving on to the next '@' is exactly what the regex search does.
//   Keys and cards keep their regexes: the engine already finds
//   sk_/pk_/mfk_ and digit groups faster than a JS scan.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';

// Character-class tables for the email pass (indexed by byte value).
const LOCAL = new Uint8Array(256);   // [A-Za-z0-9._%+-]
const DOMAIN = new Uint8Array(256);  // [A-Za-z0-9.-]
const LETTER = new Uint8Array(256);  // [A-Za-z]
for (let c = 48; c <= 57; c++) { LOCAL[c] = 1; DOMAIN[c] = 1; }
for (let c = 65; c <= 90; c++) { LOCAL[c] = 1; DOMAIN[c] = 1; LETTER[c] = 1; }
for (let c = 97; c <= 122; c++) { LOCAL[c] = 1; DOMAIN[c] = 1; LETTER[c] = 1; }
LOCAL[46] = 1; LOCAL[95] = 1; LOCAL[37] = 1; LOCAL[43] = 1; LOCAL[45] = 1;
DOMAIN[46] = 1; DOMAIN[45] = 1;

function redactEmails(s) {
  let at = s.indexOf('@');
  if (at < 0) return s;
  const n = s.length;
  let parts = null;
  let last = 0; // start of the not-yet-copied span
  let pos = 0;  // regex search resumes here (end of previous match)
  while (at >= 0) {
    // Longest local-part run ending at this '@', not before pos.
    let ls = at;
    while (ls > pos && LOCAL[s.charCodeAt(ls - 1)]) ls--;
    if (ls < at) {
      // Maximal domain-character run after the '@'.
      let de = at + 1;
      while (de < n && DOMAIN[s.charCodeAt(de)]) de++;
      // Last dot with >= 1 domain char before it (d >= at + 2) and
      // >= 2 letters after it; match ends after those letters.
      let end = -1;
      for (let d = de - 1; d >= at + 2; d--) {
        if (s.charCodeAt(d) === 46) { // '.'
          let le = d + 1;
          while (le < n && LETTER[s.charCodeAt(le)]) le++;
          if (le - d >= 3) { end = le; break; }
        }
      }
      if (end > 0) {
        if (parts === null) parts = [];
        parts.push(s.slice(last, ls), '[EMAIL]');
        last = end;
        pos = end;
        at = s.indexOf('@', pos);
        continue;
      }
    }
    at = s.indexOf('@', at + 1);
  }
  if (parts === null) return s;
  parts.push(s.slice(last));
  return parts.join('');
}

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The single input file: <id>.in -> <id>.out
const names = readdirSync(inDir);
let name = names[0];
for (let i = 0; i < names.length; i++) {
  if (names[i].endsWith('.in')) { name = names[i]; break; }
}
const outName = name.endsWith('.in') ? name.slice(0, -3) + '.out' : name + '.out';

const text = readFileSync(inDir + '/' + name, 'latin1');
const out = redactEmails(
  text.replace(/(?:sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g, '[KEY]')
).replace(/\b(?:\d{4}[- ]?){3}\d{4}\b/g, '[CARD]');

try {
  writeFileSync(outDir + '/' + outName, out, 'latin1');
} catch (e) {
  if (e && e.code === 'ENOENT') {
    mkdirSync(outDir, { recursive: true });
    writeFileSync(outDir + '/' + outName, out, 'latin1');
  } else {
    throw e;
  }
}
