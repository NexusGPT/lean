# import-bind

## The moved function (lane m-hard-ask, 22 Nov)
One side declares a name in the file, the other imports it from a relative module (a function moved out of the file, or
into it). When the imported file's exported declaration and the local declaration have the same text, as lean compares an
unchanged unit (the printer's text without comments, whitespace one space, `export` left out), the import binds the same
thing: the rule does not ask for it. A text that differs, or a declaration not found, asks as before. An outside package's
export under another name (a rename) is not this rule: lean fakes outside packages and cannot read whether the two
exports are one function; it asks. LEAN_BREAK=import-bind-moved: as before. Pairs moved_fn_same, moved_fn_changed,
moved_fn_package_rename.

## The free names of a moved declaration (the lead's ruling (c) of 23 Nov)
Equal text is not the same binding when the declaration reads names of its module (a constant, a helper, an imported
name) that bind to something else in the module it moved to. movedText now asks of every such free name, read in a value
position (its own name, its parameters and the names it declares inside left out), that it binds the same on both sides:
- a local declaration of equal text, whose own free names are compared in turn;
- an import that resolves to a relative file's exported declaration of equal text, likewise;
- an import of a package with the same specifier and name.
The comparison goes at most FREE_DEPTH (3) levels deep; past that, not the same. Otherwise not the same, and the why
names the first name that binds elsewhere ("moved: it reads RATE, which binds another declaration where it moved").
Names are read by name, not by scope. By the lead's ruling of 23 Nov, a name declared inside the moved declaration (or
inside a declaration its free names reach) that its module also binds makes the move NOT the same. The why names it:
"moved: it declares RATE inside, a name its module also binds ...". This is pair moved_fn_free_shadow: PASS-bounded on
1d43d790da, ASK now, PASS-bounded under LEAN_BREAK=import-bind-shadow.
Pairs:
- moved_fn_free_const: RATE is 2 where scale was and 3 where it moved. On a3a58ad2a7 it was PASS-bounded; now it is ASK.
  Under LEAN_BREAK=import-bind-free it is PASS-bounded.
- moved_fn_free_helper: sanitize moved with its helper norm, both with equal text. PASS-bounded.
LEAN_BREAK=import-bind-free: the text alone, as before. LEAN_BREAK=import-bind-moved still turns the moved rule off.
