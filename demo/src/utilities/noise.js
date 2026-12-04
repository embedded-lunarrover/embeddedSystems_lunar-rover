// Deterministic randomness for the procedural surface detail: the same craters and rocks on every load.

export function random(seed)
{
    // mulberry32
    let a = seed >>> 0
    return () =>
    {
        a = (a + 0x6D2B79F5) >>> 0
        let t = a
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

function hash(x, y)
{
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263)
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

// Smooth value noise in [-1, 1]
function noise2(x, y)
{
    const ix = Math.floor(x)
    const iy = Math.floor(y)
    const fx = x - ix
    const fy = y - iy
    const ux = fx * fx * (3 - 2 * fx)
    const uy = fy * fy * (3 - 2 * fy)
    const a = hash(ix, iy)
    const b = hash(ix + 1, iy)
    const c = hash(ix, iy + 1)
    const d = hash(ix + 1, iy + 1)
    return (a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy) * 2 - 1
}

export function fbm(x, y, octaves)
{
    let value = 0
    let amplitude = 0.5
    for(let i = 0; i < octaves; i++)
    {
        value += noise2(x, y) * amplitude
        x = x * 2.03 + 17.1
        y = y * 2.03 - 9.7
        amplitude *= 0.5
    }
    return value
}
