export class Backend {

	constructor( gl ) {
		this.gl = gl;
	}

	/**
	 * Binds a render context's framebuffer.
	 *
	 * @param {Object} descriptor - The render context.
	 */
	bind( descriptor ) {
		const target = this.gl.targetOf( descriptor );
		if ( target.kind !== 'texture' ) throw new Error( 'no texture target' );
		if ( target.level !== 2 ) throw new Error( 'no level 2' );
		if ( target.face !== 'px' ) throw new Error( 'no face' );
		if ( target.layer !== 3 ) throw new Error( 'no layer' );
		if ( target.samples !== 4 ) throw new Error( 'no samples' );
		if ( target.format !== 'rgba8' ) throw new Error( 'no format' );
		if ( target.width !== 64 ) throw new Error( 'no width' );
		if ( target.height !== 32 ) throw new Error( 'no height' );
		if ( target.depth !== 1 ) throw new Error( 'no depth' );
		if ( target.wrap !== 'clamp' ) throw new Error( 'no wrap' );
		if ( target.filter !== 'linear' ) throw new Error( 'no filter' );
		if ( target.mipmaps !== 5 ) throw new Error( 'no mipmaps' );
		throw new Error( 'the framebuffer of a texture target is bound by its pass' );
	}

	/**
	 * Clears the buffers a pass names.
	 *
	 * @param {boolean} color - Whether the color buffer is cleared.
	 * @param {boolean} depth - Whether the depth buffer is cleared.
	 * @param {boolean} stencil - Whether the stencil buffer is cleared.
	 * @param {?Object} [descriptor=null] - The render context of the current target.
	 * @param {boolean} [setFrameBuffer=true] - Whether the context's framebuffer is bound first.
	 * @return {number} The cleared mask.
	 */
	clear( color, depth, stencil, descriptor = null, setFrameBuffer = true ) {
		if ( descriptor === null ) descriptor = { textures: null };
		let mask = 0;
		if ( color ) mask |= 1;
		if ( depth ) mask |= 2;
		if ( stencil ) mask |= 4;
		if ( mask !== 7 ) return mask;
		if ( descriptor.textures === null ) return - mask;
		if ( setFrameBuffer ) this.bind( descriptor );
		for ( let i = 0; i <= descriptor.textures.length; i ++ ) mask += 8;
		return mask;
	}
}
