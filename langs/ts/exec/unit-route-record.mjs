// A static description of the module's public surface, never evidence that a
// caller ran, its arguments were admitted or its receiver can be constructed.
import path from 'node:path';
import {ts, topLevelFunctions, implicitConstructorUnit, sourceText, MODULE_UNIT, TYPES_UNIT} from '../common.mjs';
import {componentSetupMember, RENDERED} from '../components.mjs';

const NAME_LIMIT=160;
const CALL_NODE_LIMIT=65536;
const nameOf=name=>typeof name==='string' && name.length<=NAME_LIMIT ? name : undefined;

function localChecker(sf) {
  const options={noLib:true,noResolve:true,allowJs:true,types:[],target:ts.ScriptTarget.Latest};
  const own=name=>path.resolve(name)===path.resolve(sf.fileName);
  const host={getSourceFile:name=>own(name)?sf:undefined, fileExists:own, readFile:name=>own(name)?sf.text:undefined,
    getDefaultLibFileName:()=>'', getCurrentDirectory:()=>process.cwd(), getCanonicalFileName:name=>name,
    useCaseSensitiveFileNames:()=>true, getNewLine:()=>'\n', writeFile:()=>{}};
  return ts.createProgram([sf.fileName],options,host).getTypeChecker();
}

export function unitRouteIndex(sf, units, component={}) {
  const index=new Map([[MODULE_UNIT,{shape:'module-level',access:'load'}],[TYPES_UNIT,{shape:'type-only',access:'none'}]]);
  const checker=localChecker(sf), exports=new Map(), target=new Map(), callers=new Map();
  const module=checker.getSymbolAtLocation(sf)??sf.symbol;
  if (module) for (const exp of checker.getExportsOfModule(module)) {
    if (exp.declarations?.some(d=>ts.isExportSpecifier(d) && (d.isTypeOnly || d.parent.parent.isTypeOnly))) continue;
    const symbol=exp.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exp) : exp;
    if (symbol?.flags & ts.SymbolFlags.Value) exports.set(symbol,exp.getName());
    for (const decl of exp.declarations??[]) {
      if (ts.isExportAssignment(decl) && ts.isIdentifier(decl.expression)) {
        const value=checker.getSymbolAtLocation(decl.expression);
        if (value) exports.set(value,exp.getName());
      }
    }
  }
  // The binder identifies real CommonJS exports. Restrict a value alias to a
  // single, unconditional assignment in the module, never a lookalike local.
  if (sf.commonJsModuleIndicator && module?.exports) {
    const remember=(rhs,binding)=>{
      if (ts.isIdentifier(rhs)) {
        const symbol=checker.getSymbolAtLocation(rhs);
        if (symbol) exports.set(symbol,binding);
      }
    };
    for (const [key,symbol] of module.exports) {
      if (symbol.declarations?.length!==1) continue;
      const decl=symbol.declarations[0], expr=ts.isBinaryExpression(decl)?decl:decl.parent;
      if (!ts.isBinaryExpression(expr) || expr.operatorToken.kind!==ts.SyntaxKind.EqualsToken ||
          !ts.isExpressionStatement(expr.parent) || expr.parent.parent!==sf) continue;
      if (key!=='export=') remember(expr.right,String(key));
      else if (ts.isObjectLiteralExpression(expr.right)) {
        for (const property of expr.right.properties) {
          if (ts.isPropertyAssignment(property) && (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)))
            remember(property.initializer,property.name.text);
          if (ts.isShorthandPropertyAssignment(property)) {
            const value=checker.getShorthandAssignmentValueSymbol(property);
            if (value) exports.set(value,property.name.text);
          }
        }
      } else remember(expr.right,'default');
    }
  }
  const declaredName=u=>u.className?u.cls?.name:ts.isVariableStatement(u.node)?u.node.declarationList.declarations[0]?.name:u.node.name;
  const queue=[];
  for (const [key,u] of units) {
    const decl=declaredName(u), sym=decl && checker.getSymbolAtLocation(decl);
    const property=u.method && checker.getSymbolAtLocation(u.fn.name??u.node.name);
    if (property) target.set(property,key); else if (sym) target.set(sym,key);
    const binding=exports.get(sym);
    const record=(shape,access,extra={})=>({shape,access,...extra});
    let route;
    if (component.rendered && key===RENDERED) route=record('component-render','component');
    else if (component.rendered?.component===key) route=record('component-entry','component');
    else if (u.form==='callback') route=record(u.enclosingUnit?'nested-unit':'callback','unestablished',
      u.enclosingUnit?{form:'callback',enclosing:nameOf(u.enclosingUnit)}:{});
    else if (u.literal && u.form==='export-default' && component.setupMember===u.method) route=record('component-setup','component',{member:nameOf(u.method)});
    else if (u.className) {
      const hidden=u.node.modifiers?.some(m=>m.kind===ts.SyntaxKind.PrivateKeyword || m.kind===ts.SyntaxKind.ProtectedKeyword);
      route=binding && !hidden ? record('public-class-member','public',{binding:nameOf(binding),member:nameOf(u.method),receiver:u.method==='constructor'?'construct':u.isStatic?'class':'instance'}) : record('class-member','unestablished');
    } else if (u.literal) {
      const declaration=ts.isVariableStatement(u.statement)?u.statement.declarationList.declarations.find(d=>ts.isIdentifier(d.name)&&d.name.text===u.binding):null;
      const owner=u.form==='export-default'?'default':declaration?exports.get(checker.getSymbolAtLocation(declaration.name)):null;
      route=owner?record('exported-object-member','public',{binding:nameOf(owner),member:nameOf(u.method)}):record('object-member','unestablished');
    } else route=binding?record('top-level-export','public',{binding:nameOf(binding)}):record('module-local','unestablished');
    index.set(key,route);
    if (route.access==='public' && route.binding && (!u.method || route.member)) queue.push([key,u.method?route.binding+'.'+route.member:route.binding]);
  }
  // Resolve actual call expressions to declaration symbols. A reference, a
  // same-spelled local, or code inside an undriven callback supplies no edge.
  let budget=CALL_NODE_LIMIT;
  for (const [unit,u] of units) {
    if (budget<=0) break;
    const walk=n=>{
      if (--budget<0 || ts.isFunctionLike(n) || ts.isClassLike(n)) return;
      if (ts.isCallExpression(n)) {
        const callee=ts.isPropertyAccessExpression(n.expression)?n.expression.name:n.expression;
        const key=target.get(checker.getSymbolAtLocation(callee));
        if (key && key!==unit) {
          if (!callers.has(unit)) callers.set(unit,new Set());
          callers.get(unit).add(key);
        }
      }
      ts.forEachChild(n,walk);
    };
    if (u.body) walk(u.body);
  }
  const seen=new Set(queue.map(([key])=>key));
  for (let i=0;i<queue.length;i++) {
    const [from,entry]=queue[i];
    for (const to of callers.get(from)??[]) {
      if (seen.has(to)) continue;
      seen.add(to); queue.push([to,entry]);
      const old=index.get(to);
      if (old.access==='unestablished') index.set(to,{shape:'exported-caller',access:'indirect',caller:nameOf(entry),unitShape:old.shape});
    }
  }
  if (budget<=0) for (const r of index.values()) if (r.access==='unestablished') r.reason='call scan bound';
  return index;
}

export function recordUnitRoutes(rows,ledger,deferred) {
  const files=new Map(ledger.files.map(f=>[f.file,f]));
  const groups=new Map();
  for (const row of rows) {
    const f=files.get(row.file);
    if (!f) {
      row.records=[...(row.records??[]),{kind:'unit:route',side:'candidate',shape:'unclassified',access:'unestablished',reason:'no source in the change manifest'}];
      continue;
    }
    if (!groups.has(f)) groups.set(f,[]);
    groups.get(f).push(row);
  }
  for (const [file,group] of groups) {
    const source=ledger.sources.get(file.id), compiled=ledger.components?.get(file.id), indices=new Map();
    const read=side=>{
      if (indices.has(side)) return indices.get(side);
      const component=compiled?.[side], text=component?.code??source?.[side];
      let index=new Map();
      if (typeof text==='string' && (component?.code || /\.[cm]?[jt]sx?$/i.test(file.file))) {
        const fileName=((side==='new'?file.newPath:file.oldPath)??file.file)+(component?.ext??'');
        try {
          const sf=ts.createSourceFile(fileName,component?.code??sourceText(text,fileName),ts.ScriptTarget.Latest,true);
          const units=topLevelFunctions(sf);
          for (const st of sf.statements) { const ctor=implicitConstructorUnit(st); if (ctor) units.set(ctor.name,ctor); }
          index=unitRouteIndex(sf,units,{setupMember:component && componentSetupMember(file.file),rendered:component?.rendered});
          index.set(deferred,{shape:'module-level',access:'deferred'});
        } catch { /* An unreadable surface is unknown; the original verdict stands. */ }
      }
      indices.set(side,index);return index;
    };
    for (const row of group) {
      const useParent=source?.new==null || row.decision==='removed';
      let side=useParent?'old':'new', route=read(side).get(row.unit);
      if (!route && !useParent && file.units?.old?.some(u=>u.name===row.unit) && !file.units?.new?.some(u=>u.name===row.unit)) {
        side='old';route=read(side).get(row.unit);
      }
      const fact={kind:'unit:route',side:side==='new'?'candidate':'parent',...(route??{shape:'unclassified',access:'unestablished'})};
      row.records=[...(row.records??[]).filter(r=>r.kind!=='unit:route'),fact];
    }
  }
}
