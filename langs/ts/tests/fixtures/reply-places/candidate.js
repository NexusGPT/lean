import { float, vec4, select } from './parts.js';

/**
 * Emits a lookup for each axis.
 *
 * @param {Volume} volume - The volume.
 * @param {SourcePart} source - The source.
 * @param {Part<vec3>} uvw - The coordinates.
 * @param {Part<float>} level - The level.
 * @param {Part<vec3>} direction - The direction.
 * @return {Part<vec4>} The result.
 */
export function sampleAxes( volume, source, uvw, level, direction ) {

	const weights = direction.mul( direction ).toVar();
	const half = float( 0.5 ).div( volume.width ).toVar();
	const u = uvw.x.clamp( half, level.ceil() ).toVar();

	const result = vec4( 0 ).toVar();

	for ( let axis = 0; axis < 3; axis ++ ) {

		const component = [ 'x', 'y', 'z' ][ axis ];
		const block = float( axis * 2 ).add( select( direction[ component ].lessThan( 0 ), 1, 0 ) );

		result.addAssign( source.sample( block.add( u ) ).level( level ).mul( weights[ component ] ) );

	}

	return result;

}
