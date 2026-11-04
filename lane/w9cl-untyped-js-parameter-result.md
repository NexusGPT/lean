# w9cl-untyped-js-parameter: result

Branch `lane/w9cl-untyped-js-parameter` from c8eb6a1eef. The shared head (`/root/runs/merge-w9aj`) was unchanged at
c8eb6a1eef when I checked, so nothing needed merging. Commits: 763decdfc6 (mechanism), 00f3fca394 (design note, pair rename), then this file.

## 1. Census: parameters refused as untyped JavaScript

**Sources.**
- The 8 dev PRs, as frozen calibration records at `calib/records/lean/<id>.json`, lean dbe9a32fbe. Only
  mrdoob__three.js#34585 has `untyped-js` units (35 advices). sveltejs__svelte#18881 has 2 advices, both on `(module)` rows. The other six PRs have none.
- The hard set's lean records at `hard-9168ebf6b2-da19c7c3d606-1`. Six ids have `refused:untyped-js` rows: three.js#34309~h3,
  Checkmate#3288~h1, node#66154~h2, react#36859~h1, three.js#34978~h2 and svelte#18326~h2. The last two hold no unit advice.

**Method.** I took the head files of each unit, fetched from raw.githubusercontent at the record's head commit (for the hard set, the instance's PR head). Each file was read alone (`--no-project`) on lean
c8eb6a1eef and on this branch's head, by `lane/w9cl-untyped-js-parameter-census.mjs`. The script collects the use kinds (from exec/proposed.mjs), what `lint.mjs --any-type` proposes today, and the w9cl proposal. It also scores 30 plain draws per unit
(`inputsFor` on the spec, as new-unit.mjs draws) against `spec.declared`, counting inputs admitted and inputs admitted only because a parameter is `any`
(`wide`, new-unit.mjs's mark on a fault). The four `(module)` rows repeat their functions' advices, so they are left out.

**Summary.** 60 units, 112 untyped parameters.
- **Proposals:** 86 parameters get one, and every untyped parameter is proposed in 36 of the 60 units. Of the 26 parameters without a proposal, 24 have no use at all, 1 is only tested for truth, and 1 is passed in only by a caller whose type is unreadable.
- **Use kinds** (the number of parameters that have each kind): property 41, call-site 34, method-call 17, truthiness 9, sibling-jsdoc 7, literal 4, string-method 4, operator 1, typeof 1, for-in 1.
- **Admission over 30 plain draws per unit:**
  - Admitted: 1472 on base, 953 on head.
  - Admitted only because a parameter is `any`: 1216 on base, 175 on head.
  - Units with at least one input admitted by a type rather than by `any`: 10 on base, 39 on head.

| set | id | unit | param | use kinds | `--any-type` today | proposed (w9cl) | from |
|---|---|---|---|---|---|---|---|
| dev | mrdoob__three.js#34585 | TextureParametersDialog.constructor | editor | prop 1 | { strings: unknown } | { strings: unknown } | property |
| dev | mrdoob__three.js#34585 | TextureParametersDialog.constructor | texture | prop 12, meth 1 | { clone: () => unknown; mapping: unknown; wrapS: unknown; w… | { clone: () => unknown; mapping: unknown; wrapS: unknown; w… | method-call, property |
| dev | mrdoob__three.js#34585 | createRawTexture | container | prop 9 | { vkFormat: unknown; supercompressionScheme: unknown; level… | { vkFormat: unknown; supercompressionScheme: unknown; level… | property |
| dev | mrdoob__three.js#34585 | RendererProxy.constructor | renderer | prop 1, meth 1 | { extensions: unknown; getContext: () => unknown } | { extensions: unknown; getContext: () => unknown } | property, method-call |
| dev | mrdoob__three.js#34585 | RendererProxy.setRenderTarget | renderTarget | prop 2 | { viewport: { z: unknown; w: unknown }; scissor: { z: unkno… | { viewport: { z: unknown; w: unknown }; scissor: { z: unkno… | property |
| dev | mrdoob__three.js#34585 | RendererProxy.setRenderTarget | activeCubeFace | (none) | (no finding) | — (stays any) |  |
| dev | mrdoob__three.js#34585 | RendererProxy.setRenderTarget | activeMipmapLevel | op 1, lit 1 | (no finding) | number \| undefined | operator, literal |
| dev | mrdoob__three.js#34585 | PMREMGenerator._setSize | cubeSize | site 2 | number | number | call-site |
| dev | mrdoob__three.js#34585 | PMREMGenerator._fromTexture | texture | prop 3 | (migration: its evidence conflicts: texture.image is used a… | { mapping: unknown; image: { width: unknown; image: { width… | property |
| dev | mrdoob__three.js#34585 | PMREMGenerator._fromTexture | renderTarget | prop 1, lit 1, site 2, doc 1, truthy 1 | WebGLCubeRenderTarget \| null | WebGLCubeRenderTarget \| null | call-site |
| dev | mrdoob__three.js#34585 | PMREMGenerator._compileMaterial | material | (none) | (flag-only: no evidence: no use of material fixes a type) | — (stays any) |  |
| dev | mrdoob__three.js#34585 | PMREMGenerator._getSourceTarget | depthBuffer | site 1, truthy 1 | (no finding) | boolean \| undefined | call-site |
| dev | mrdoob__three.js#34585 | PMREMGenerator._textureToCubemap | texture | prop 2 | { mapping: unknown; isRenderTargetTexture: unknown } | { mapping: unknown; isRenderTargetTexture: boolean } | property |
| dev | mrdoob__three.js#34585 | _createRenderTarget | size | site 2 | number | number | call-site |
| dev | mrdoob__three.js#34585 | _createRenderTarget | generateMipmaps | site 2 | boolean | boolean | call-site |
| dev | mrdoob__three.js#34585 | _createRenderTarget | depthBuffer | site 2 | boolean | boolean | call-site |
| dev | mrdoob__three.js#34585 | _getMaterial | name | site 5 | string | string | call-site |
| dev | mrdoob__three.js#34585 | _getMaterial | uniforms | site 5 | (flag-only: no evidence: no use of uniforms fixes a type) | { envMap: { value: null; }; roughness: { value: number; }; … | call-site |
| dev | mrdoob__three.js#34585 | _getMaterial | fragmentShader | site 5 | string | string | call-site |
| dev | mrdoob__three.js#34585 | Fn()#0 | inputs | prop 1 | (no finding) | { roughness: { max: (a0: unknown) => unknown } } | property |
| dev | mrdoob__three.js#34585 | PMREMNode.updateBefore | frame | prop 1 | { renderer: unknown } | { renderer: unknown } | property |
| dev | mrdoob__three.js#34585 | PMREMNode.setup | builder | prop 2 | { renderer: unknown; context: { getUV: ((a0: unknown, a1: u… | { renderer: unknown; context: { getUV: (a0: unknown, a1: un… | property |
| dev | mrdoob__three.js#34585 | WebGLCubeRenderTarget.constructor | options | (none) | (no finding) | — (stays any) |  |
| dev | mrdoob__three.js#34585 | WebGLRenderer.constructor | parameters | prop 12 | (no finding) | { canvas: { width: number; height: number; getContext: (a0:… | property |
| dev | mrdoob__three.js#34585 | PMREMGenerator._setSize | cubeSize | site 2 | number | number | call-site |
| dev | mrdoob__three.js#34585 | PMREMGenerator._fromTexture | texture | prop 2 | (migration: its evidence conflicts: texture.image is used a… | { mapping: unknown; image: { width: unknown; image: { width… | property |
| dev | mrdoob__three.js#34585 | PMREMGenerator._fromTexture | renderTarget | prop 1, lit 1, truthy 1 | { texture: { mipmaps: unknown[] } } \| undefined | { texture: { mipmaps: string \| unknown[] } } \| boolean | property, literal |
| dev | mrdoob__three.js#34585 | PMREMGenerator._compileMaterial | material | (none) | (flag-only: no evidence: no use of material fixes a type) | — (stays any) |  |
| dev | mrdoob__three.js#34585 | PMREMGenerator._getSourceTarget | depthBuffer | site 1, truthy 1 | (no finding) | boolean \| undefined | call-site |
| dev | mrdoob__three.js#34585 | PMREMGenerator._textureToCubemap | texture | prop 1 | { mapping: unknown } | { mapping: unknown } | property |
| dev | mrdoob__three.js#34585 | _createRenderTarget | size | site 2 | number | number | call-site |
| dev | mrdoob__three.js#34585 | _createRenderTarget | generateMipmaps | site 2 | boolean | boolean | call-site |
| dev | mrdoob__three.js#34585 | _createRenderTarget | depthBuffer | site 2 | boolean | boolean | call-site |
| dev | mrdoob__three.js#34585 | _getMaterial | type | site 5 | string | string | call-site |
| dev | mrdoob__three.js#34585 | _getMaterial | uniforms | site 5 | (flag-only: no evidence: no use of uniforms fixes a type) | { envMap: any; sigma: any; } \| { envMap: any; roughness: a… | call-site |
| dev | mrdoob__three.js#34585 | _getMaterial | fragmentNode | (none) | (flag-only: no evidence: no use of fragmentNode fixes a typ… | — (stays any) |  |
| dev | mrdoob__three.js#34585 | WebGLBackground | renderer | prop 6, meth 1 | { xr: { getEnvironmentBlendMode: () => unknown }; autoClear… | { xr: { getEnvironmentBlendMode: () => unknown }; autoClear… | property, method-call |
| dev | mrdoob__three.js#34585 | WebGLBackground | environments | (none) | (flag-only: no evidence: no use of environments fixes a typ… | — (stays any) |  |
| dev | mrdoob__three.js#34585 | WebGLBackground | state | prop 1 | { buffers: { color: { setClear: (a0: unknown, a1: unknown, … | { buffers: { color: { setClear: (a0: unknown, a1: unknown, … | property |
| dev | mrdoob__three.js#34585 | WebGLBackground | objects | meth 1 | { update: (a0: unknown) => unknown } | { update: (a0: unknown) => unknown } | method-call |
| dev | mrdoob__three.js#34585 | WebGLBackground | alpha | lit 1 | boolean | boolean | literal |
| dev | mrdoob__three.js#34585 | WebGLBackground | premultipliedAlpha | (none) | (flag-only: no evidence: no use of premultipliedAlpha fixes… | — (stays any) |  |
| dev | mrdoob__three.js#34585 | WebGLEnvironments | renderer | (none) | (flag-only: no evidence: no use of renderer fixes a type) | — (stays any) |  |
| dev | mrdoob__three.js#34585 | WebGLProgram | renderer | prop 1, meth 1 | { getContext: () => unknown; debug: { checkShaderErrors: un… | { getContext: () => unknown; debug: { checkShaderErrors: un… | method-call, property |
| dev | mrdoob__three.js#34585 | WebGLProgram | cacheKey | (none) | (flag-only: no evidence: no use of cacheKey fixes a type) | — (stays any) |  |
| dev | mrdoob__three.js#34585 | WebGLProgram | parameters | prop 138 | { defines: unknown; vertexShader: string; fragmentShader: u… | { defines: unknown; vertexShader: string; fragmentShader: u… | property |
| dev | mrdoob__three.js#34585 | WebGLProgram | bindingStates | meth 1 | { releaseStatesOfProgram: (a0: unknown) => unknown } | { releaseStatesOfProgram: (a0: unknown) => unknown } | method-call |
| dev | mrdoob__three.js#34585 | WebGLPrograms | renderer | prop 4, meth 1 | { getRenderTarget: () => unknown; state: { buffers: { depth… | { getRenderTarget: () => unknown; state: { buffers: { depth… | method-call, property |
| dev | mrdoob__three.js#34585 | WebGLPrograms | environments | (none) | (flag-only: no evidence: no use of environments fixes a typ… | — (stays any) |  |
| dev | mrdoob__three.js#34585 | WebGLPrograms | extensions | (none) | (flag-only: no evidence: no use of extensions fixes a type) | — (stays any) |  |
| dev | mrdoob__three.js#34585 | WebGLPrograms | capabilities | prop 2, meth 1 | { logarithmicDepthBuffer: unknown; precision: unknown; getM… | { logarithmicDepthBuffer: unknown; precision: unknown; getM… | property, method-call |
| dev | mrdoob__three.js#34585 | WebGLPrograms | bindingStates | (none) | (flag-only: no evidence: no use of bindingStates fixes a ty… | — (stays any) |  |
| dev | mrdoob__three.js#34585 | WebGLPrograms | clipping | prop 2 | { numPlanes: unknown; numIntersection: unknown } | { numPlanes: unknown; numIntersection: unknown } | property |
| dev | mrdoob__three.js#34585 | WebGLTextures | _gl | prop 116, meth 17 | (migration: its evidence conflicts: _gl.texElementImage2D i… | { generateMipmap: (a0: unknown) => unknown; TEXTURE_CUBE_MA… | method-call, property |
| dev | mrdoob__three.js#34585 | WebGLTextures | extensions | (none) | (flag-only: no evidence: no use of extensions fixes a type) | — (stays any) |  |
| dev | mrdoob__three.js#34585 | WebGLTextures | state | prop 1, meth 16 | { bindTexture: (a0: unknown, a1: unknown, a2: unknown) => u… | { bindTexture: (a0: unknown, a1: unknown, a2: unknown) => u… | method-call, property |
| dev | mrdoob__three.js#34585 | WebGLTextures | properties | meth 1 | { remove: (a0: unknown) => unknown } | { remove: (a0: unknown) => unknown } | method-call |
| dev | mrdoob__three.js#34585 | WebGLTextures | capabilities | prop 4, meth 1 | { maxTextures: number; getMaxAnisotropy: () => unknown; max… | { maxTextures: number; getMaxAnisotropy: () => unknown; max… | property, method-call |
| dev | mrdoob__three.js#34585 | WebGLTextures | utils | meth 1 | { convert: (a0: unknown, a1: unknown) => unknown } | { convert: (a0: unknown, a1: unknown) => unknown } | method-call |
| dev | mrdoob__three.js#34585 | WebGLTextures | info | prop 2 | { memory: { textures: unknown }; render: { frame: unknown }… | { memory: { textures: unknown }; render: { frame: unknown }… | property |
| dev | mrdoob__three.js#34585 | WebGLUniformsGroups | gl | prop 2, meth 7 | { getParameter: (a0: unknown) => unknown; MAX_UNIFORM_BUFFE… | { getParameter: (a0: unknown) => unknown; MAX_UNIFORM_BUFFE… | method-call, property |
| dev | mrdoob__three.js#34585 | WebGLUniformsGroups | info | prop 1 | { render: { frame: unknown } } | { render: { frame: unknown } } | property |
| dev | mrdoob__three.js#34585 | WebGLUniformsGroups | capabilities | (none) | (flag-only: no evidence: capabilities is never read) | — (stays any) |  |
| dev | mrdoob__three.js#34585 | WebGLUniformsGroups | state | meth 2 | { uniformBlockBinding: (a0: unknown, a1: unknown) => unknow… | { uniformBlockBinding: (a0: unknown, a1: unknown) => unknow… | method-call |
| hard | bluewave-labs__Checkmate#3288~h1 | SettingsDemoMonitors | { isAdmin, HEADER_SX, i… | prop 3 | (no finding) | { isAdmin: unknown; HEADER_SX: unknown; isLoading: unknown } | property |
| hard | bluewave-labs__Checkmate#3288~h1 | SettingsEmail | { 	isAdmin, 	HEADER_SX,… | prop 8, meth 1 | (no finding) | { isAdmin: unknown; HEADER_SX: unknown; isEmailPasswordSet:… | property, method-call |
| hard | bluewave-labs__Checkmate#3288~h1 | SettingsDemoMonitors | { isAdmin, HEADER_SX, i… | prop 3 | (no finding) | { isAdmin: unknown; HEADER_SX: unknown; isLoading: unknown } | property |
| hard | bluewave-labs__Checkmate#3288~h1 | SettingsGlobalThresholds | { 	isAdmin, 	HEADING_SX… | prop 4 | (no finding) | { isAdmin: unknown; HEADING_SX: unknown; control: unknown; … | property |
| hard | bluewave-labs__Checkmate#3288~h1 | SettingsPagespeed | { 	isAdmin, 	HEADING_SX… | prop 6, meth 2 | (no finding) | { isAdmin: unknown; HEADING_SX: unknown; isApiKeySet: boole… | property, method-call |
| hard | bluewave-labs__Checkmate#3288~h1 | SettingsStats | { isAdmin, HEADING_SX, … | prop 3 | (no finding) | { isAdmin: unknown; HEADING_SX: unknown; errors: unknown } | property |
| hard | bluewave-labs__Checkmate#3288~h1 | SettingsTimeZone | { HEADING_SX } | prop 1 | (no finding) | { HEADING_SX: unknown } | property |
| hard | bluewave-labs__Checkmate#3288~h1 | SettingsUI | { HEADING_SX } | prop 1 | (no finding) | { HEADING_SX: unknown } | property |
| hard | bluewave-labs__Checkmate#3288~h1 | SettingsURL | { HEADING_SX, control, … | prop 3 | (no finding) | { HEADING_SX: unknown; control: unknown; defaults: { showUR… | property |
| hard | facebook__react#36859~h1 | processExperimental | buildDir | site 2 | string | string | call-site |
| hard | facebook__react#36859~h1 | processExperimental | version | (none) | (flag-only: no evidence: version is never read) | — (stays any) |  |
| hard | mrdoob__three.js#34309~h3 | USDAParser.parseText | text | str 1 | string | string | string-method |
| hard | mrdoob__three.js#34309~h3 | USDAParser._extractPrimData | data | typeof 1, for-in 1, truthy 1 | (migration: the code tests its type at run time (data is te… | Record<string, Record<string, string> \| Record<string, unk… | for-in |
| hard | mrdoob__three.js#34309~h3 | USDAParser._extractPrimData | path | site 1 | string | string | call-site |
| hard | mrdoob__three.js#34309~h3 | USDAParser._extractPrimData | primFields | site 1 | (migration: its evidence conflicts: a caller at line 511 pa… | { typeName: string; } | call-site |
| hard | mrdoob__three.js#34309~h3 | USDAParser._extractPrimData | specsByPath | site 1 | { '/': { specType: number; fields: { upAxis: any; defaultPr… | { '/': { specType: number; fields: { upAxis: any; defaultPr… | call-site |
| hard | mrdoob__three.js#34309~h3 | USDAParser._extractPrimData | SpecType | prop 2, site 1 | { Relationship: unknown; Attribute: unknown } | { Attribute: number; Prim: number; Relationship: number; } | call-site |
| hard | mrdoob__three.js#34309~h3 | USDComposer._resolveAttributeValue | path | site 1 | string | string | call-site |
| hard | mrdoob__three.js#34309~h3 | USDComposer._resolveAttributeValue | visited | site 1 | (no finding) | Set<any> \| undefined | call-site |
| hard | mrdoob__three.js#34309~h3 | USDComposer._collectAttributesFromPath | path | site 2 | string | string | call-site |
| hard | mrdoob__three.js#34309~h3 | USDComposer._collectAttributesFromPath | attrs | site 3 | {} | — (stays any) |  |
| hard | mrdoob__three.js#34309~h3 | USDComposer._getMaterialBindingTarget | primPath | str 1 | string | string | string-method |
| hard | mrdoob__three.js#34309~h3 | USDComposer._getMaterialBindingSpec | primPath | str 1, site 1 | string | string | call-site |
| hard | mrdoob__three.js#34309~h3 | USDComposer._applyMaterialBinding | mesh | (none) | { material: unknown } | — (stays any) |  |
| hard | mrdoob__three.js#34309~h3 | USDComposer._applyMaterialBinding | primPath | str 1 | string | string | string-method |
| hard | nodejs__node#66154~h2 | StepsReadRequest.constructor | chunkSteps | (none) | (chunk: any) => void \| (value: any) => void | — (stays any) |  |
| hard | nodejs__node#66154~h2 | StepsReadRequest.constructor | closeSteps | (none) | () => void \| (chunk: any) => void | — (stays any) |  |
| hard | nodejs__node#66154~h2 | StepsReadRequest.constructor | errorSteps | (none) | () => void | — (stays any) |  |
| hard | nodejs__node#66154~h2 | readableStreamPipeTo | source | site 2, doc 1 | (migration: its evidence conflicts: a caller at line 427 pa… | this | call-site |
| hard | nodejs__node#66154~h2 | readableStreamPipeTo | dest | (none) | (flag-only: no evidence: no use of dest fixes a type) | — (stays any) |  |
| hard | nodejs__node#66154~h2 | readableStreamPipeTo | preventClose | site 2, truthy 1 | boolean | boolean | call-site |
| hard | nodejs__node#66154~h2 | readableStreamPipeTo | preventAbort | site 2, truthy 1 | boolean | boolean | call-site |
| hard | nodejs__node#66154~h2 | readableStreamPipeTo | preventCancel | site 2, truthy 1 | boolean | boolean | call-site |
| hard | nodejs__node#66154~h2 | readableStreamPipeTo | signal | prop 2 | { reason: { message: unknown }; aborted: unknown } \| undef… | { reason: { message: unknown }; aborted: unknown } \| undef… | property |
| hard | nodejs__node#66154~h2 | readableStreamDefaultTee | stream | doc 1 | ReadableStream | ReadableStream | sibling-jsdoc |
| hard | nodejs__node#66154~h2 | readableStreamDefaultTee | cloneForBranch2 | truthy 1 | (flag-only: no evidence: no use of cloneForBranch2 fixes a … | — (stays any) |  |
| hard | nodejs__node#66154~h2 | readableByteStreamTee | stream | doc 1 | ReadableStream | ReadableStream | sibling-jsdoc |
| hard | nodejs__node#66154~h2 | readableStreamBYOBReaderReadView | reader | site 1 | this | this | call-site |
| hard | nodejs__node#66154~h2 | readableStreamBYOBReaderReadView | view | site 1, doc 1 | ArrayBufferView<ArrayBufferLike> | ArrayBufferView<ArrayBufferLike> | call-site |
| hard | nodejs__node#66154~h2 | readableStreamBYOBReaderReadView | options | prop 1, site 1 | { min?: number \| undefined } \| null \| undefined | { min?: number \| undefined; } | call-site |
| hard | nodejs__node#66154~h2 | readableStreamDefaultControllerPull | controller | doc 1 | (flag-only: no evidence: no use of controller fixes a type) | ReadableStreamController | sibling-jsdoc |
| hard | nodejs__node#66154~h2 | readableByteStreamControllerCallPullIfN… | controller | doc 1 | (flag-only: no evidence: no use of controller fixes a type) | ReadableStreamController | sibling-jsdoc |
| hard | nodejs__node#66154~h2 | initializeTransformStream | stream | site 1 | this | this | call-site |
| hard | nodejs__node#66154~h2 | initializeTransformStream | startPromise | prop 1 | { promise: unknown } \| undefined | { promise: unknown } \| undefined | property |
| hard | nodejs__node#66154~h2 | initializeTransformStream | writableHighWaterMark | (none) | (flag-only: no evidence: no use of writableHighWaterMark fi… | — (stays any) |  |
| hard | nodejs__node#66154~h2 | initializeTransformStream | writableSizeAlgorithm | (none) | (flag-only: no evidence: no use of writableSizeAlgorithm fi… | — (stays any) |  |
| hard | nodejs__node#66154~h2 | initializeTransformStream | readableHighWaterMark | (none) | (flag-only: no evidence: no use of readableHighWaterMark fi… | — (stays any) |  |
| hard | nodejs__node#66154~h2 | initializeTransformStream | readableSizeAlgorithm | (none) | (flag-only: no evidence: no use of readableSizeAlgorithm fi… | — (stays any) |  |

Admission of 30 plain draws per unit. Each cell is the admitted count, with the count admitted only because a parameter is `any` in brackets:

| id | unit | admitted of 30 base (wide) | admitted of 30 head (wide) |
|---|---|---|---|
| mrdoob__three.js#34585 | TextureParametersDialog.constructor | 30 (30) | 11 (0) |
| mrdoob__three.js#34585 | createRawTexture | 30 (30) | 16 (0) |
| mrdoob__three.js#34585 | RendererProxy.constructor | 30 (30) | 16 (0) |
| mrdoob__three.js#34585 | RendererProxy.setRenderTarget | 30 (30) | 23 (0) |
| mrdoob__three.js#34585 | PMREMGenerator._setSize | 30 (30) | 21 (0) |
| mrdoob__three.js#34585 | PMREMGenerator._fromTexture | 30 (30) | 9 (0) |
| mrdoob__three.js#34585 | PMREMGenerator._compileMaterial | 30 (30) | 30 (30) |
| mrdoob__three.js#34585 | PMREMGenerator._getSourceTarget | 30 (0) | 30 (0) |
| mrdoob__three.js#34585 | PMREMGenerator._textureToCubemap | 30 (30) | 16 (0) |
| mrdoob__three.js#34585 | _createRenderTarget | 30 (30) | 4 (0) |
| mrdoob__three.js#34585 | _getMaterial | 30 (30) | 9 (0) |
| mrdoob__three.js#34585 | _getGGXMaterial | 30 (0) | 30 (0) |
| mrdoob__three.js#34585 | _getIntegrationMaterial | 30 (0) | 30 (0) |
| mrdoob__three.js#34585 | _getEquirectMaterial | 30 (0) | 30 (0) |
| mrdoob__three.js#34585 | _getBlurMaterial | 30 (0) | 30 (0) |
| mrdoob__three.js#34585 | _getCubemapMaterial | 30 (0) | 30 (0) |
| mrdoob__three.js#34585 | Fn()#0 | 30 (30) | 16 (0) |
| mrdoob__three.js#34585 | PMREMNode.updateBefore | 30 (30) | 16 (0) |
| mrdoob__three.js#34585 | PMREMNode.setup | 30 (30) | 16 (0) |
| mrdoob__three.js#34585 | WebGLCubeRenderTarget.constructor | 10 (0) | 10 (0) |
| mrdoob__three.js#34585 | WebGLRenderer.constructor | 6 (0) | 28 (0) |
| mrdoob__three.js#34585 | PMREMGenerator._setSize | 30 (30) | 21 (0) |
| mrdoob__three.js#34585 | PMREMGenerator._fromTexture | 30 (30) | 13 (0) |
| mrdoob__three.js#34585 | PMREMGenerator._compileMaterial | 30 (30) | 30 (30) |
| mrdoob__three.js#34585 | PMREMGenerator._getSourceTarget | 30 (0) | 30 (0) |
| mrdoob__three.js#34585 | PMREMGenerator._textureToCubemap | 30 (30) | 16 (0) |
| mrdoob__three.js#34585 | _createRenderTarget | 30 (30) | 4 (0) |
| mrdoob__three.js#34585 | _getMaterial | 30 (30) | 0 (0) |
| mrdoob__three.js#34585 | _getCubemapMaterial | 30 (0) | 30 (0) |
| mrdoob__three.js#34585 | WebGLBackground | 30 (30) | 1 (1) |
| mrdoob__three.js#34585 | WebGLEnvironments | 30 (30) | 30 (30) |
| mrdoob__three.js#34585 | WebGLProgram | 30 (30) | 3 (3) |
| mrdoob__three.js#34585 | WebGLPrograms | 30 (30) | 3 (3) |
| mrdoob__three.js#34585 | WebGLTextures | 30 (30) | 0 (0) |
| mrdoob__three.js#34585 | WebGLUniformsGroups | 30 (30) | 4 (4) |
| bluewave-labs__Checkmate#3288~h1 | SettingsDemoMonitors | 0 (0) | 30 (0) |
| bluewave-labs__Checkmate#3288~h1 | SettingsEmail | 0 (0) | 16 (0) |
| bluewave-labs__Checkmate#3288~h1 | SettingsDemoMonitors | 0 (0) | 30 (0) |
| bluewave-labs__Checkmate#3288~h1 | SettingsGlobalThresholds | 0 (0) | 16 (0) |
| bluewave-labs__Checkmate#3288~h1 | SettingsPagespeed | 0 (0) | 16 (0) |
| bluewave-labs__Checkmate#3288~h1 | SettingsStats | 0 (0) | 30 (0) |
| bluewave-labs__Checkmate#3288~h1 | SettingsTimeZone | 0 (0) | 30 (0) |
| bluewave-labs__Checkmate#3288~h1 | SettingsUI | 0 (0) | 30 (0) |
| bluewave-labs__Checkmate#3288~h1 | SettingsURL | 0 (0) | 16 (0) |
| facebook__react#36859~h1 | processExperimental | 30 (30) | 16 (16) |
| mrdoob__three.js#34309~h3 | USDAParser.parseText | 30 (30) | 17 (0) |
| mrdoob__three.js#34309~h3 | USDAParser._extractPrimData | 30 (30) | 0 (0) |
| mrdoob__three.js#34309~h3 | USDComposer._resolveAttributeValue | 16 (16) | 14 (0) |
| mrdoob__three.js#34309~h3 | USDComposer._collectAttributesFromPath | 30 (30) | 14 (14) |
| mrdoob__three.js#34309~h3 | USDComposer._getMaterialBindingTarget | 30 (30) | 14 (0) |
| mrdoob__three.js#34309~h3 | USDComposer._getMaterialBindingSpec | 30 (30) | 14 (0) |
| mrdoob__three.js#34309~h3 | USDComposer._applyMaterialBinding | 30 (30) | 14 (14) |
| nodejs__node#66154~h2 | StepsReadRequest.constructor | 30 (30) | 30 (30) |
| nodejs__node#66154~h2 | readableStreamPipeTo | 30 (30) | 0 (0) |
| nodejs__node#66154~h2 | readableStreamDefaultTee | 30 (30) | 0 (0) |
| nodejs__node#66154~h2 | readableByteStreamTee | 30 (30) | 0 (0) |
| nodejs__node#66154~h2 | readableStreamBYOBReaderReadView | 30 (30) | 0 (0) |
| nodejs__node#66154~h2 | readableStreamDefaultControllerPull | 30 (30) | 0 (0) |
| nodejs__node#66154~h2 | readableByteStreamControllerCallPullIfN… | 30 (30) | 0 (0) |
| nodejs__node#66154~h2 | initializeTransformStream | 30 (30) | 0 (0) |

## 2. The mechanism

The rules are in `langs/ts/design/w9cl-untyped-js-parameter.md`; the code is `exec/proposed.mjs`, read by `exec/spec.mjs specOf`. The rest:
- `exec/declared.mjs`: a proposed dictionary's key is judged against its own value.
- `exec/gen.mjs`: a keyed dictionary draws its keys.
- `exec/new-unit.mjs`: the `new:proposed-type` record.
- `tests/break.mjs`: three mechanisms registered.

**What stays the same.** The proof lane still refuses an untyped unit (`untyped-js`). A proposal is a claim about intent and is never a proof basis.

**Where the units are no longer refused.** Lane B now draws from the proposal, alongside the handle it drew before. The declaration a new unit is admitted by is now the proposal, not `any`.

**Pairs, red on c8eb6a1eef.** The pair folders were copied into a c8eb6a1eef worktree for this run. The unit `summary` was still named `describe` then; it was renamed after this run, and the rows are otherwise the same:
```
| pair | untyped_js_proposed | candidate.js area NEW                                   | PASS |             | {"verdict":"NEW","inputs":30,"faults":2}
| pair | untyped_js_proposed | candidate.js area records new:proposed-type             | FAIL |             | {"missing":[{"kind":"new:proposed-type","param":"data","type":"{ width: number; height: number }","from":["property"]}],"present":[],"records":[{"kind":"new:fault","input":0,"edge":"data"},{"kind":"new:fault","input":1,"edge":"data"},{"kind":"new:nan","input":2,"edge":"data"},{"kind":"new:proposed-test"}]}
| pair | untyped_js_proposed | candidate.js describe NEW                               | PASS |             | {"verdict":"NEW","inputs":30,"faults":23}
| pair | untyped_js_proposed | candidate.js describe records new:proposed-type         | FAIL |             | {"missing":[{"kind":"new:proposed-type","param":"data","type":"{ format: (a0: unknown) => unknown }","from":["method-call"]}],"present":[],"records":[{"kind":"new:fault","input":0,"edge":"data"},{"kind":"new:fault","input":1,"edge":"data"},{"kind":"new:fault","input":2,"edge":"data"},{"kind":"new:coverage","reason":"the test does not pass under lean's runner model on the candidate (selected 0, passed 0, failed 0, world 0, not modelled 0, unsettled 0; the test file did not load: Identifier 'describe' has already been declared)"}]}
| pair | untyped_js_proposed | candidate.js cap NEW                                    | PASS |             | {"verdict":"NEW","inputs":30,"faults":17}
| pair | untyped_js_proposed | candidate.js cap records new:proposed-type no new:fault | FAIL |             | {"missing":[{"kind":"new:proposed-type","param":"data","type":"number"}],"present":["new:fault"],"records":[{"kind":"new:fault","input":0,"edge":"data"},{"kind":"new:fault","input":1,"edge":"data"},{"kind":"new:fault","input":3,"edge":"data"},{"kind":"new:coverage","reason":"the test does not pass under lean's runner model on the candidate (selected 4, passed 3, failed 1, world 0, not modelled 0, unsettled 0; data.toFixed is not a function)"}]}
| pair | untyped_js_proposed | candidate.js badge NEW                                  | PASS |             | {"verdict":"NEW","inputs":30,"faults":25}
| pair | untyped_js_proposed | candidate.js badge records new:proposed-type            | FAIL |             | {"missing":[{"kind":"new:proposed-type","param":"name","type":"string","from":["call-site"]}],"present":[],"records":[{"kind":"new:fault","input":0,"edge":"name"},{"kind":"new:fault","input":1,"edge":"name"},{"kind":"new:fault","input":2,"edge":"name"},{"kind":"new:proposed-test"}]}
| pair | untyped_js_proposed | candidate.js constant NEW                               | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | untyped_js_proposed | candidate.js constant records no new:proposed-type      | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"}]}
| TOTAL | 10 checks | 4 FAILED |
| pair | untyped_js_for_in | lane B byDay WITNESS  | FAIL |             | PASS-bounded
| pair | untyped_js_for_in | lane B totals WITNESS | FAIL |             | PASS-bounded
| TOTAL | 2 checks | 2 FAILED |
```
**Pairs on the head:**
```
| pair | untyped_js_proposed | candidate.js area NEW                                   | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | untyped_js_proposed | candidate.js area records new:proposed-type             | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-type"},{"kind":"new:proposed-test"}]}
| pair | untyped_js_proposed | candidate.js summary NEW                                | PASS |             | {"verdict":"NEW","inputs":30,"faults":10}
| pair | untyped_js_proposed | candidate.js summary records new:proposed-type          | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-type"},{"kind":"new:proposed-test"},{"kind":"new:coverage","reason":"every admitted input reached the world (16 of 16): call arg0.format#fn; fault arg0.format#fn"}]}
| pair | untyped_js_proposed | candidate.js cap NEW                                    | PASS |             | {"verdict":"NEW","inputs":30,"faults":4}
| pair | untyped_js_proposed | candidate.js cap records new:proposed-type no new:fault | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-type"},{"kind":"new:proposed-test"}]}
| pair | untyped_js_proposed | candidate.js badge NEW                                  | PASS |             | {"verdict":"NEW","inputs":30,"faults":7}
| pair | untyped_js_proposed | candidate.js badge records new:proposed-type            | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-type"},{"kind":"new:proposed-test"}]}
| pair | untyped_js_proposed | candidate.js constant NEW                               | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | untyped_js_proposed | candidate.js constant records no new:proposed-type      | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"}]}
| TOTAL | 10 checks | ALL PASS |
| pair | untyped_js_for_in | lane B byDay WITNESS  | PASS |             | WITNESS
| pair | untyped_js_for_in | lane B totals WITNESS | PASS |             | WITNESS
| TOTAL | 2 checks | ALL PASS |
```
**Break rows** (`node tests/lib-break.mjs --pair untyped_js_for_in --jobs 2`):
```
| untyped_js_for_in | byDay | LEAN_BREAK=w9cl-proposed-type | WITNESS -> PASS-bounded | PASS |
| untyped_js_for_in | totals | LEAN_BREAK=w9cl-proposed-type | WITNESS -> PASS-bounded | PASS |
| untyped_js_for_in | byDay | LEAN_BREAK=w9cl-dict-keys | WITNESS -> PASS-bounded | PASS |
| untyped_js_for_in | totals | LEAN_BREAK=w9cl-dict-keys | WITNESS -> PASS-bounded | PASS |
lib-break: 4 rows, 0 failed
```
`w9cl-key-branches` has no pair row. In `totals`, its draws find the dictionary often enough either way: at n 30, 5 of 6 seeds witness with the break and 5 of 6 without. It is broken in `tests/w9cl-untyped-js.mjs` instead, and it is what decides h3 (section 3).

**Checks:**
```
node tests/opaque-unit.mjs --break  -> exit 1
FAIL step line var (wld, retb, u) := ext_block_x(wld, u);
FAIL step signature {"id":"block_x","ins":["World","U"],"out":"(World, Option<int>, U)"}
new-unit-test: 65 checks, 0 failed
w9bb-hard-ask exit 0 :: w9bb-hard-ask: 7 checks, 0 failed
w9bk-cpu-budget exit 0 :: w9bk-cpu-budget: 9 checks, 0 failed
w9bm-world-decided exit 0 :: w9bm-world-decided: 26 checks, 0 failed
w9bs-bounded-runs exit 0 :: w9bs-bounded-runs: 20 checks pass
w9cl-untyped-js exit 0 :: w9cl-untyped-js: 23 checks pass
[exited with code 0]
node tests/w9cl-untyped-js.mjs --break -> exit 1 (3 parts failed)
```

**Hunk for a merge lane's files.** I did not apply this, because the files belong to the merge lanes. It would carry the proposal onto a changed unit's row:
- `exec/run.mjs inputPlan` puts `spec.proposed` on the lane B certificate: `lanes.B.proposed = spec.proposed`.
- `pr.mjs`, where row records are built (around line 433), adds
  `for (const p of r.certificate?.lanes?.B?.proposed ?? []) if (p.type) records.push({ check: 'new:proposed-type', ...base, location: unitLocation, kind: 'coverage', reason: `parameter ${p.name}: proposed ${p.type} (${p.from.join(', ')})` })`.

## 3. Measurements

**three.js#34309~h3** (`python3 -I /root/da-bench/w9bx/work/scripts/one.py <tree> 'mrdoob__three.js#34309~h3' [LEAN_BREAK=..]`):

| tree | verdict | lane B | search reached/targets |
|---|---|---|---|
| c8eb6a1eef | PASS-bounded | PASS-bounded | 6/30, stop: no change left |
| head | WITNESS | WITNESS | 30/30, stop: every target branch reached by the draws |
| head, LEAN_BREAK=w9cl-proposed-type | PASS-bounded | PASS-bounded | 6/30, stop: no change left |
| head, LEAN_BREAK=w9cl-dict-keys | PASS-bounded | PASS-bounded | 18/30, stop: input bound |
| head, LEAN_BREAK=w9cl-key-branches | PASS-bounded | PASS-bounded | 30/30, stop: every target branch reached by the draws |

**The witness.** `data` is `{"T_P[] D.timeSamples": {"1": .., "0x1A": ..}, ..}`. The key is the pattern's sample followed by the suffix its branch tests, and that branch's loop reads the dictionary the key holds. On `"0x1A"`, `Number` reads 26 and `parseFloat` reads 0. Nothing here names the repository: the keys come from the unit's own literals, pattern and conversion.

**The census after** (section 1):
- 86 of 112 parameters now have a type: the drawn inputs are admitted by it rather than by `any`.
- Units with an input admitted by a type: 10 on base, 39 on head.
- Units with every parameter proposed: 36 of 60. Their remaining refusal is the proof lane's `untyped-js` alone.

**The quick set: NOT MEASURED.** The base run (`w9cl-quick-base2`, lean c8eb6a1eef) was stopped at 07:51:53 by my watchdog when `/` had 39 GB free, under the 40 GB line. It had done 5 of 27 sides and none was scored. I removed its checkouts and stopped. The commands to run, once there is room:
```
cd /root/runs/truth-main/research/open-code-review/d3
W=/root/da-bench/w9cl/work
git -C /root/lanes/w9cl-untyped-js-parameter/tree worktree add --detach $W/base c8eb6a1eef
nice -n 15 python3 -I bench/hour.py --lean $W/base --name w9cl-quick-base3 --set quick --no-lock --jobs 2 --renice 15 --work $W/hour-work --out $W/hour-out --oracle-work $W/oracle-work-base3 --floor-gb 41
nice -n 15 python3 -I bench/hour.py --lean /root/lanes/w9cl-untyped-js-parameter/tree --name w9cl-quick-head --set quick --no-lock --jobs 2 --renice 15 --work $W/hour-work --out $W/hour-out --oracle-work $W/oracle-work-head --floor-gb 41 --compare w9cl-quick-base3
```
All 20 quick mutants are JavaScript (Checkmate, svelte, three.js, react), so this comparison is the regression check this change still needs. hour.py sets the heap of each lean to the free RAM divided by the jobs (about 39 GB here); it has no flag to hold it at 3 GB.

## Before / after

| | c8eb6a1eef | head |
|---|---|---|
| three.js#34309~h3 | PASS-bounded | WITNESS |
| pair untyped_js_proposed (10 rows) | 4 FAIL | ALL PASS |
| pair untyped_js_for_in (2 rows) | 2 FAIL | ALL PASS |
| census: params with a proposal | 0 (`--any-type` is advisory, off) | 86 / 112 |
| census: admitted only because a parameter is `any` (30 draws per unit) | 1216 | 175 |
| census: units with an input admitted by a type | 10 / 60 | 39 / 60 |
| quick set flips | not measured | not measured |
