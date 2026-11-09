export class Backend {

	constructor( gl ) {
		this.gl = gl;
	}

	/**
	 * Clears the buffers a pass names.
	 *
	 * @param {boolean} color - Whether the color buffer is cleared.
	 * @param {boolean} depth - Whether the depth buffer is cleared.
	 * @param {boolean} stencil - Whether the stencil buffer is cleared.
	 * @param {?Object} [descriptor=null] - The render context of the current target.
	 * @return {number} The cleared mask.
	 */
	clear( color, depth, stencil, descriptor = null ) {
		if ( descriptor === null ) descriptor = { textures: null };
		let mask = 0;
		if ( color ) mask |= 1;
		if ( depth ) mask |= 2;
		if ( stencil ) mask |= 4;
		if ( mask !== 7 ) return mask;
		if ( descriptor.textures === null ) return - mask;
		for ( let i = 0; i <= descriptor.textures.length; i ++ ) mask += 8;
		return mask;
	}
}
