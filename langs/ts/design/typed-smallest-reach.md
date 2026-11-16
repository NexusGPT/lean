# typed-smallest-reach: a group's pending files are read smallest reach first

## What was missing

The typed reading takes TYPED_SHARE (0.25) of the run's time budget (design/typed-share.md). Inside a tsconfig group it
read the pending files (those its own-emit pass, ownFirst, left undecided) in the order the pull request lists them. Each
file's reading emits its reach, the importer closure, on both sides. A file many files import costs that whole closure:
n8n#42275's `data-table-proxy.service.ts` reaches 1888 files and took about 174 CPU s of a 300 s share. Read first, it
spent the share, and the files after it (`engine-data-tables.controller.ts` among them, reach 7) were left "stopped at
its share" on the stored even-half results.

## The rule

typed.mjs smallestReachFirst / reachSizeOf: once the group's programs are made, the pending files are read in the order of
their reach's size, smallest first, ties in the order they came. The size is computed as the loop computes the reach (the
importer maps of both sides, the files of the program). A file whose reach is the whole group (no source file on a side,
or a file declaring globals) goes last. Every file is read as before; only the order changes, so a group that finishes
inside its share decides the same rows.

## Limits

- Groups keep their order. The reach needs the group's own programs, which are made one group at a time and then let
  go; ordering groups by reach would mean building every group's programs first.
- A file whose own reach is costly is not helped: it is still read last and may be cut.

## Switch

`LEAN_BREAK=typed-smallest-reach`: the order they came in, as before. Test: `tests/typed-smallest-reach.mjs`: a hub with
300 importers and two leaves, a share that ends after two readings. On, both leaves are read; off, a leaf is cut.
