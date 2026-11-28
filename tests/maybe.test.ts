import { describe, it, expect } from 'vitest'
import * as fc from 'fast-check'
import { Just, Nothing, Maybe } from '../src/maybe.js'
import type { Maybe as MaybeType } from '../src/types.js'
import { maybeArb } from './test-utils.js'

describe('Maybe', () => {
  it('constructs tagged data', () => {
    expect(Just(1)).toEqual({ kind: 'Just', value: 1 })
    expect(Nothing).toEqual({ kind: 'Nothing' })
  })

  it('map2 requires both sides', () => {
    expect(Maybe.map2((a, b) => a + b, Just(1), Just(2))).toEqual(Just(3))
    expect(
      Maybe.map2((a: number, b: number) => a + b, Just(1), Nothing)
    ).toEqual(Nothing)
    expect(
      Maybe.map2((a: number, b: number) => a + b, Nothing, Just(2))
    ).toEqual(Nothing)
  })

  it('andThen chains and short-circuits', () => {
    const half = (n: number) => (n % 2 === 0 ? Just(n / 2) : Nothing)
    expect(Maybe.andThen(half, Just(8))).toEqual(Just(4))
    expect(Maybe.andThen(half, Maybe.andThen(half, Just(8)))).toEqual(Just(2))
    expect(Maybe.andThen(half, Just(3))).toEqual(Nothing)
    expect(Maybe.andThen(half, Nothing)).toEqual(Nothing)
  })

  it('withDefault', () => {
    expect(Maybe.withDefault(0, Just(5))).toBe(5)
    expect(Maybe.withDefault(0, Nothing)).toBe(0)
  })

  it('isJust / isNothing narrow', () => {
    const m: MaybeType<number> = Just(1)
    expect(Maybe.isJust(m)).toBe(true)
    expect(Maybe.isNothing(m)).toBe(false)
    if (Maybe.isJust(m)) expect(m.value).toBe(1)
    expect(Maybe.isNothing(Nothing)).toBe(true)
  })

  it('fromNullable / toNullable round-trip', () => {
    expect(Maybe.fromNullable(null)).toEqual(Nothing)
    expect(Maybe.fromNullable(undefined)).toEqual(Nothing)
    expect(Maybe.fromNullable(0)).toEqual(Just(0))
    expect(Maybe.fromNullable('')).toEqual(Just(''))
    expect(Maybe.toNullable(Just('a'))).toBe('a')
    expect(Maybe.toNullable(Nothing)).toBeNull()
  })
})

describe('Maybe laws', () => {
  const m = maybeArb(fc.integer())
  const a = fc.integer()
  const f = fc.func<[number], number>(fc.integer())
  const k = fc.func<[number], MaybeType<number>>(maybeArb(fc.integer()))

  it('map identity', () => {
    fc.assert(
      fc.property(m, (x) => {
        expect(Maybe.map((v: number) => v, x)).toEqual(x)
      })
    )
  })

  it('map composition', () => {
    fc.assert(
      fc.property(m, f, f, (x, f1, g) => {
        expect(Maybe.map((v: number) => g(f1(v)), x)).toEqual(
          Maybe.map(g, Maybe.map(f1, x))
        )
      })
    )
  })

  it('andThen left identity', () => {
    fc.assert(
      fc.property(a, k, (v, k1) => {
        expect(Maybe.andThen(k1, Just(v))).toEqual(k1(v))
      })
    )
  })

  it('andThen right identity', () => {
    fc.assert(
      fc.property(m, (x) => {
        expect(Maybe.andThen((v: number) => Just(v), x)).toEqual(x)
      })
    )
  })

  it('andThen associativity', () => {
    fc.assert(
      fc.property(m, k, k, (x, k1, k2) => {
        expect(Maybe.andThen(k2, Maybe.andThen(k1, x))).toEqual(
          Maybe.andThen((v: number) => Maybe.andThen(k2, k1(v)), x)
        )
      })
    )
  })
})
