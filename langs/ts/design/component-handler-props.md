# An `on...` attribute of a component tag is a prop (lane p-components, 15 Nov 2026)

## What was missing

components.mjs compileSvelte names the code only the browser runs from the compiler's syntax tree; its rule took every
attribute whose name starts with `on` (`onclick={...}`) as an event listener. On a DOM element it is one (the server
form drops it). On a component tag (`<Button onclick={previous}>`) it is a prop like any other: Svelte 5's server form
hands it to the child (`Button($$renderer, { onclick: previous, ... })`), and the importer's run observes what it hands
its children (exec/world.mjs assetModule). Every such edit was `component code only the browser module runs` (ASK,
checker `proof/component-browser-only`), and a line holding the prop and a server-rendered label (`onclick={end}>
{$t('cancel')}` -> `onclick={previous}>{$t('back')}`) lost its server part too.

Count (scored 447, file level): 7 component files hold component-browser-only as their last open piece, 7 more beside
new-code pieces (all immich, svelte 5). By hand (scripts/browser-ab.sh, the ledger alone on the four immich pull
requests, the install linked): 21 browser-only rows before, 3 after; 18 rows now route to the component's units.

## The rule

An `Attribute` whose name starts with `on` is browser-only only when its element is not a component tag (`Component`,
`SvelteComponent`, `SvelteSelf`; Svelte 4's `InlineComponent`). Directives (`on:`, `use:`, transitions, `bind:this`)
and `$effect` keep their reading: the server form runs none of them, on any tag.

## Limits

- Routed to the unit, the edit is decided by the importer's run: a WITNESS when the handed prop differs (another
  function, another value), else what the run shows. Whether each of the 18 rows ends decided is the bench's measure.
- A child that never calls the prop on the server is not read here: the importer's observation is the prop handed.

## By hand through pr.mjs (scripts/pr-arm.sh: the immich scratch repository, the install linked, `--units` the files' units)

The 7 files whose last open piece is component-browser-only: 5 now hold only decided pieces (RestoreFlowDetectInstall,
MaintenanceBackupEntry of immich#32268; AuthSettings, auth/login/+page of immich#32194; AssetViewer of immich#31744:
the unit's WITNESS and inert whitespace rows), 2 keep a browser-only row that is one (MaintenanceRestoreFlow and
map/+page: a `$effect` body). The switch off on immich#32268 (same units): every one of the three files keeps its
browser-only rows (4).

## Switch and test

`LEAN_BREAK=component-handler-props`. `tests/component-handler-props.mjs` (pair sfc_svelte_component_prop: `<Btn
onclick={end}>` -> `onclick={next}`; worktree and commits only): 4 checks pass, 2 fail under `--break` (the line is the
browser-only ASK, no `Step` row). tests/hs-components.mjs (sfc_svelte_handler: `onclick` on a DOM `<button>` stays
browser-only) green.
