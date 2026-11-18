// (lane m-reach, design/render-runtime-table.md) The render runtimes' own knowledge, one row per runtime, read by the code
// that decides whether a unit calls a hook and whether a render is possible where the repository's runner runs
// (exec/new-test.mjs hookCaller, rendersAt, the observed form's render); langs/ts/toolcount.mjs counts each row.
//   hookModules  the modules whose members are hooks (a member named by `hookName`, or any `use…` of a namespace import)
//   hookName     the runtime's own rule for a hook's name
//   declares     a package that depends on this one (dependencies or peerDependencies) exports hooks by `hookName`
//   renderNeeds  the packages a render needs, installed on the way up or declared by the nearest package.json
//   render       the observed form's render: a probe component calls the unit inside one render and keeps its value
// The values are the ones the code held before (lanes p-runner-fail, r3-hook-import), moved here unchanged.
export const RENDER_RUNTIMES = [
  {
    hookModules: ['react', 'preact/hooks', 'preact/compat'],
    hookName: /^use(?:[A-Z0-9_]\w*)?$/,
    declares: 'react',
    renderNeeds: ['react-dom', 'react'],
    render: "const rendered = async (f) => { const { createElement } = await import('react'); const { renderToStaticMarkup } = await import('react-dom/server'); let out; const Probe = () => { out = f(); return null; }; renderToStaticMarkup(createElement(Probe)); return out; };",
  },
];
// a name a runtime's rule calls a hook
export const hookNamed = (name) => RENDER_RUNTIMES.some((r) => r.hookName.test(name));
// the modules whose members are hooks
export const HOOK_MODULES = new Set(RENDER_RUNTIMES.flatMap((r) => r.hookModules));
