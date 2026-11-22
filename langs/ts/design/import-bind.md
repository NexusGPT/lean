# import-bind

## The moved function (lane m-hard-ask, 22 Nov)
One side declares a name in the file, the other imports it from a relative module (a function moved out of the file, or
into it). When the imported file's exported declaration and the local declaration have the same text, as lean compares an
unchanged unit (the printer's text without comments, whitespace one space, `export` left out), the import binds the same
thing: the rule does not ask for it. A text that differs, or a declaration not found, asks as before. An outside package's
export under another name (a rename) is not this rule: lean fakes outside packages and cannot read whether the two
exports are one function; it asks. LEAN_BREAK=import-bind-moved: as before. Pairs moved_fn_same, moved_fn_changed,
moved_fn_package_rename.
