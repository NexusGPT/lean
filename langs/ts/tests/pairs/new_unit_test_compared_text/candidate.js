// (lane hs-compared-members) a JavaScript unit whose parameter declares no type: a member it reads through a text
// transform (`String(...)`, `.trim()`) and tests with `startsWith`; `return 'json'` runs only on an input whose `body`
// starts with '{'. The type lean proposes for the parameter (`{ body: unknown }`) names the member and says nothing of it
export function bodyKind(request) {
  const text = String(request.body).trim();
  if (text.startsWith('{')) {
    return 'json';
  }
  return 'form';
}
