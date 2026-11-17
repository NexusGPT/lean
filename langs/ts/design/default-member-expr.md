# default-member-expr: under jest, a value bound from a stubbed module is read through the stand-in's default

Seen on a React unit that reads a class name from a CSS module (`import styles from './X.css'; ... styles.Current`):
batch 15's handle-protocols made jest's module stand-in say `__esModule`, so jest's interop (babel's
interopRequireDefault, TypeScript's __importDefault) binds the default import to the stand-in's `default`, lean's
default handle. The written test asserted that value as `<alias>.Current` (exec/new-test.mjs boundOf), a name of the
module object, which the stand-in does not list: in the runner the non-virtual stand-in is a plain object (undefined
there), and in lean's runner model a require answers the module's own names only (undefined there too). The expected
value read undefined where the unit read lean's handle, and the written test failed under lean's model (1 of 2 cases).
Before handle-protocols the interop wrapped the whole stand-in as the default, so both sides read undefined.

boundOf now gives, under jest with handle-protocols on, `<alias>.default.<name>`: a name the stand-in does not list is on
its default alone, and a listed name reads the same through the default (its proxy answers the listed names first). The
stand-in text is unchanged. vitest's form keeps `<alias>.<name>`.

Switch: LEAN_BREAK=default-member-expr (`<alias>.<name>`, as before). Test: tests/default-member-expr.mjs (10 checks; 6
red on 47bbd31611 and with the switch off). On react#36944 ChartNode.js highlightLabel (lean only, stored install
linked) the written test passes lean's model 2 of 2, where 47bbd31611 failed 1 of 2.
