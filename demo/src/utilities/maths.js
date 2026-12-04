// From folio-2025 by Bruno Simon (MIT), the subset used here. See THIRD_PARTY_NOTICES.md

export function clamp(input, min, max)
{
    return Math.max(min, Math.min(input, max))
}

export function remapClamp(input, inLow, inHigh, outLow, outHigh)
{
    return clamp(((input - inLow) * (outHigh - outLow)) / (inHigh - inLow) + outLow, outLow < outHigh ? outLow : outHigh, outLow > outHigh ? outLow : outHigh)
}

export function lerp(start, end, ratio)
{
    return (1 - ratio) * start + ratio * end
}

export function smoothstep(value, min, max)
{
    const x = clamp((value - min) / (max - min), 0, 1)
    return x * x * (3 - 2 * x)
}
