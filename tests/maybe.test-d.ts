import { describe, it, expectTypeOf } from 'vitest'
import { Just, Nothing, Maybe } from '../src/maybe.js'

declare const m: Maybe<number>
declare const s: Maybe<string>
declare const x: string | null | undefined

describe('Just / Nothing', () => {
  it('Just(1) is Maybe<number>', () => {
    expectTypeOf(Just(1)).toEqualTypeOf<Maybe<number>>()
  })

  it('Nothing is Maybe<never> and fits a Maybe of any type', () => {
    expectTypeOf(Nothing).toEqualTypeOf<Maybe<never>>()
    expectTypeOf(Nothing).toExtend<Maybe<string>>()
    expectTypeOf(Nothing).toExtend<Maybe<number>>()
  })
})

describe('Maybe.map', () => {
  it('infers the result type from f', () => {
    expectTypeOf(Maybe.map(String, Just(1))).toEqualTypeOf<Maybe<string>>()
    expectTypeOf(Maybe.map((n) => n > 0, m)).toEqualTypeOf<Maybe<boolean>>()
  })

  it('rejects f whose argument does not match the value', () => {
    // @ts-expect-error string parameter, number value
    Maybe.map((t: string) => t, m)
  })
})

describe('Maybe.map2', () => {
  it('infers the tuple returned by f', () => {
    expectTypeOf(
      Maybe.map2((a: number, b: string) => [a, b] as const, m, s)
    ).toEqualTypeOf<Maybe<readonly [number, string]>>()
  })

  it('rejects arguments in the wrong order', () => {
    // @ts-expect-error Maybe<string> where Maybe<number> is expected
    Maybe.map2((a: number, b: string) => [a, b] as const, s, m)
  })
})

describe('Maybe.andThen', () => {
  it("infers B from f's return type", () => {
    expectTypeOf(
      Maybe.andThen((n: number) => Just(String(n)), m)
    ).toEqualTypeOf<Maybe<string>>()
  })

  it('rejects f that does not return a Maybe', () => {
    // @ts-expect-error f returns number, not Maybe
    Maybe.andThen((n: number) => n, m)
  })
})

describe('Maybe.withDefault', () => {
  it('returns the value type', () => {
    expectTypeOf(Maybe.withDefault(0, m)).toEqualTypeOf<number>()
  })

  it('rejects a fallback of another type', () => {
    // @ts-expect-error string fallback for Maybe<number>
    Maybe.withDefault('zero', m)
  })
})

describe('Maybe.isJust / Maybe.isNothing', () => {
  it('isJust narrows so value is A', () => {
    if (Maybe.isJust(m)) {
      expectTypeOf(m.value).toEqualTypeOf<number>()
    }
  })

  it('isNothing narrows to the Nothing variant', () => {
    if (Maybe.isNothing(m)) {
      expectTypeOf(m).toEqualTypeOf<{ readonly kind: 'Nothing' }>()
    }
  })

  it('are type guards over Maybe<A>', () => {
    expectTypeOf(Maybe.isJust(m)).toEqualTypeOf<boolean>()
    expectTypeOf(Maybe.isNothing(m)).toEqualTypeOf<boolean>()
  })
})

describe('Maybe.fromNullable / Maybe.toNullable', () => {
  it('fromNullable strips null and undefined', () => {
    expectTypeOf(Maybe.fromNullable(x)).toEqualTypeOf<Maybe<string>>()
  })

  it('toNullable gives A | null', () => {
    expectTypeOf(Maybe.toNullable(m)).toEqualTypeOf<number | null>()
  })
})
