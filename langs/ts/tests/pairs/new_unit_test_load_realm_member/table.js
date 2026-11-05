// (lane w9dr) a JavaScript module whose constants are made at load from the realm's own members of a host global
// (Math.PI, Math.floor, Date.UTC): no value of the world, so a unit reading them is the program's own. Its node is a
// Proxy (a dynamic name), so the reach reads the whole file, its top-level loops with it

// a module constant made from Math's own members, read by top-level loops at load
const steps = [ 0.5, 1.5, 1 / 3, Math.PI, Math.PI * 2, 1 / Math.PI, Math.floor( 7.5 ) ];
const epochDay = Date.UTC( 2020, 0, 1 ) / 86400000;

const scaleCache = new Map();
for ( const step of steps ) scaleCache.set( step, step * 2 );
for ( const step of steps ) scaleCache.set( - step, - step * 2 );

export const scaleNode = ( value ) => new Proxy( { value }, { get: ( target, key ) => key === 'scaled' ? scaleCache.get( target.value ) ?? target.value * 2 : key === 'day' ? epochDay : target[ key ] } );
