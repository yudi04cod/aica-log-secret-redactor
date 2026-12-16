# Fastest Log Secret Redactor: Mask PII & Keys

[![make.fun](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f.svg)](https://make.fun/c/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)
[![rank](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/yudi04cod/aica-log-secret-redactor/rank.svg)](https://make.fun/c/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)
[![reward](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/yudi04cod/aica-log-secret-redactor/reward.svg)](https://make.fun/c/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)

Entry for the make.fun competition
[Fastest Log Secret Redactor: Mask PII & Keys](https://make.fun/c/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f).
Referral code: 38m33ybw

## What it does

`main.ts` (plain JavaScript, Node.js 22, standard library only) reads the
single `<id>.in` file from `MAKEFUN_INPUT_DIR` (else `/input`) and writes
`<id>.out` to `MAKEFUN_OUTPUT_DIR` (else `/output`): the same log with, in
this order,

1. every `/(sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g` replaced by `[KEY]`,
2. then every `/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g` replaced
   by `[EMAIL]`,
3. then every `/\b(?:\d{4}[- ]?){3}\d{4}\b/g` replaced by `[CARD]`,

and every other byte left exactly as it was (CRLF line ends, a missing
final newline, non-ASCII text).

## How it is fast

- **Latin1 view of the bytes.** Every character the patterns name is ASCII,
  and every non-ASCII byte is a non-word character for `\b` just like the
  decoded character is, so matches fall on exactly the same byte offsets
  as on the UTF-8-decoded text — while the string stays one-byte for the
  regex engine instead of the two-byte string a UTF-8 decode containing
  any non-ASCII would produce. Writing back as latin1 reproduces every
  untouched byte exactly.
- **Hand-rolled email pass.** The email regex tries its local-part class
  at almost every word character and rescans each word hunting for `@`,
  which dominates the naive program's cost. Instead the pass jumps from
  `@` to `@` with `indexOf`, takes the longest local-part run ending
  there, and picks the domain end the regex's greedy backtracking would
  pick: the last dot in the maximal domain run with a domain character
  before it and at least two letters after it. This is provably the same
  leftmost, non-overlapping match sequence (see the comments in
  `main.ts`), and it was fuzzed against the naive triple-`replace` on
  tens of thousands of adversarial cases.
- **Keys and cards keep their regexes**, which the engine already runs
  faster than a JavaScript scan.

On the public practice log (~1.8 MB) this runs several times faster than
the brief's three `replace` calls on the UTF-8 text, byte-identical
output.

## License

MIT — see [LICENSE](LICENSE).
