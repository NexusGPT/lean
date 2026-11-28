let made = 0;
export class Part {
	constructor( kind, of = [] ) { this.id = made ++; this.kind = kind; this.of = of; this.isPart = true; }
	mul( x ) { return new Part( 'mul', [ this, asPart( x ) ] ); }
	add( x ) { return new Part( 'add', [ this, asPart( x ) ] ); }
	div( x ) { return new Part( 'div', [ this, asPart( x ) ] ); }
	toVar() { return new Part( 'var', [ this ] ); }
	addAssign( x ) { this.of.push( asPart( x ) ); if ( typeof x === 'function' ) this.lazy = true; return this; }
}
export function asPart( x ) {
	if ( x && x.isPart ) return x;
	if ( typeof x === 'number' ) return new Part( 'const', [ x ] );
	throw new TypeError( 'not a part' );
}
export const float = ( x ) => asPart( x );
export const vec4 = ( x ) => new Part( 'vec4', [ asPart( x ) ] );
export const select = ( c, a, b ) => new Part( 'select', [ asPart( c ), asPart( a ), asPart( b ) ] );
