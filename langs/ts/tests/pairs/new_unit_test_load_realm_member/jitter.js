// (lane w9dr) a module constant drawn from Math.random at load (a value the world answered), read by a loop at load;
// its node is a Proxy, so the reach reads the whole file
const seeds = [ Math.random(), 0.25 ];

const seedCache = new Map();
for ( const seed of seeds ) seedCache.set( seed, seed * 2 );

export const seedNode = ( value ) => new Proxy( { value }, { get: ( target, key ) => key === 'seeded' ? seedCache.get( target.value ) ?? target.value : target[ key ] } );
