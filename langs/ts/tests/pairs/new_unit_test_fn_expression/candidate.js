// units no parent holds that hand out a function their JSDoc types only `Function` (lib's Function: no parameters): the
// function is a function expression of this file, returned as it is, wrapped by a call that hands its arguments on, or
// found inside what such a call returns (design/hs-fn-drive.md); lean drives it on arguments drawn by that expression's
// own parameters and the reads its body makes of them

/**
 * @param {number} limit - The bound.
 * @return {Function} A function `( sample, options ) => string`.
 */
export function makeTracer( limit ) {
	return ( sample, options ) => {
		if ( options.fast && ! options.exact ) return 'fast';
		if ( sample > limit ) return 'over';
		return 'under';
	};
}

const once = ( fn ) => {
	let done = false, last;
	return ( ...args ) => {
		if ( ! done ) { done = true; last = fn( ...args ); }
		return last;
	};
};

/**
 * @param {string} prefix - The greeting.
 * @return {Function} The greeter, which takes a user.
 */
export function makeGreeter( prefix ) {
	return once( ( user ) => ( user.admin ? `${ prefix } admin` : `${ prefix } guest` ) );
}

const node = ( impl ) => ( ...inputs ) => ( { impl, inputs } );

/**
 * @param {string} name - The shade's name.
 * @return {Function} The shade node function, which takes its inputs.
 */
export function makeShade( name ) {
	return node( ( inputs, builder ) => {
		if ( builder.flags.linear && ! builder.flags.gamma ) return inputs.scale > 1 ? `${ name }: bright` : `${ name }: linear`;
		return `${ name }: gamma`;
	} );
}

const LoudGreeter = once( ( user ) => ( user.vip ? 'HELLO VIP' : 'HELLO' ) );
const QuietGreeter = once( ( user ) => ( user.vip ? 'hello vip' : 'hello' ) );

/**
 * @param {boolean} loud - Whether the greeter shouts.
 * @return {Function} One of the module's greeters.
 */
export function pickGreeter( loud ) {
	return loud ? LoudGreeter : QuietGreeter;
}
