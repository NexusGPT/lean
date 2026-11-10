# hs-meta-node: a file's text is compiled as the file has it

The lead, 2026-11-11. Found while gating lane/w9g37: pair `esm_extension_emit` passed in one checkout of a commit and
failed in another checkout of the same commit.

## What happened

The sandbox loader (exec/run.mjs loadInner) runs every file as CommonJS. A script's `import.meta.url` has no meaning
there, so the loader rewrote the file's TEXT before parsing it: `import.meta.url` became the quoted `file://<path>`,
any other `import.meta` became `({})`. The compiled text was then longer than the file by about the length of the
file's path.

Other readers take positions from the file itself: the input search's probes (search.mjs: branch, value, read and
meet probes), the compared table, the JSX marks. Their positions were applied to the rewritten text. After the first
`import.meta` every position pointed early by the rewrite's growth. A probe finds its node by position and kind:

- at most path lengths the shifted position met no node of the kind, and the probe was dropped without a word (the
  search lost its probes for the rest of the file);
- at one length it met another node of the kind. In `esm_extension_emit` a value probe of a read of `i` met the `i` of
  `for (let i = 0; ...)`; the emit was `for (let __lean_site.v(...) = 0; ...)`, the side failed to load (`Unexpected
  token '.'`) and the unit read ASK.

So the result depended on the length of the folder lean ran in. The pair failed under a 62-character folder
(`/root/lanes/w9g36/tree/...`) and passed under 60 and 66. The hard set's typescript-go#4030~h1 failed its load with
the same words once in nine runs: each run's checkout sits under a path of another length.

Lane hs-speed-units did not make this; it moved it. Its one name per side's file (nameOf) made the parent's rewrite
three characters longer (`candidate.mts` for `parent.mts`), which moved the unlucky length onto the pair's folder.

## The rule

Nothing edits a file's text before it is parsed. A rewrite the loader needs is a transform of the tree (metaMarks,
the last of the `before` transforms), so every position any reader takes from the file is a position in the text the
compiler parsed. The compile's memo holds the URL (`metaUrl`): the name a file goes by is the paired run's.

What a transform reads that the text rewrite did not: an `import.meta` inside a string or a comment is left as it
is (the text rewrite replaced it there too).

## Proof

tests/hs-meta-node.mjs: the pair's two files under folders of 61, 62 and 63 characters; each is a WITNESS. Under
LEAN_BREAK=meta-as-node (the text rewrite) the 62-character folder is ASK with the parent's load failure, and the
63-character one with the candidate's (its own name is as long there as the parent's is at 62).
