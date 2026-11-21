// a stand-in transform: it compiles the new module syntax lean writes (named and namespace imports) to CommonJS
module.exports = {
  process(src) {
    const code = src
      .replace(/^import \{ ([^}]*) \} from ('[^']*'|"[^"]*");$/gm, (all, names, spec) => 'const { ' + names.replace(/([\w$]+) as ([\w$]+)/g, '$1: $2') + ' } = require(' + spec + ');')
      .replace(/^import \* as ([\w$]+) from ('[^']*'|"[^"]*");$/gm, 'const $1 = require($2);');
    return { code };
  },
};
