import { describe, it, expectTypeOf } from 'vitest'
import { Ok, Err, Result, assertNever } from '../src/result.js'
import type { Maybe } from '../src/types.js'

declare const r: Result<string, number>
declare const m: Maybe<number>

describe('Ok / Err', () => {
  it('Ok(1) is Result<never, number>', () => {
    expectTypeOf(Ok(1)).toEqualTypeOf<Result<never, number>>()
  })

  it("Err('e') is Result<string, never>", () => {
    expectTypeOf(Err('e')).toEqualTypeOf<Result<string, never>>()
  })

  it('both fit Result<string, number>', () => {
    expectTypeOf(Ok(1)).toExtend<Result<string, number>>()
    expectTypeOf(Err('e')).toExtend<Result<string, number>>()
  })
})

describe('Result.map', () => {
  it('keeps E and infers B', () => {
    expectTypeOf(Result.map((n: number) => String(n), r)).toEqualTypeOf<
      Result<string, string>
    >()
  })

  it('rejects a function over the wrong value type', () => {
    // @ts-expect-error r holds a number, not a string
    Result.map((s: string) => s.length, r)
  })
})

describe('Result.mapError', () => {
  it('keeps A and infers F', () => {
    expectTypeOf(Result.mapError((e: string) => e.length, r)).toEqualTypeOf<
      Result<number, number>
    >()
  })

  it('rejects a function over the wrong error type', () => {
    // @ts-expect-error r's error is a string, not a number
    Result.mapError((e: number) => e + 1, r)
  })
})

describe('Result.andThen', () => {
  it('keeps E and infers B from the chained Result', () => {
    const f = (n: number): Result<string, boolean> => Ok(n > 0)
    expectTypeOf(Result.andThen(f, r)).toEqualTypeOf<Result<string, boolean>>()
  })

  it('accepts a chained Ok or Err without annotations', () => {
    expectTypeOf(Result.andThen((n: number) => Ok(n + 1), r)).toEqualTypeOf<
      Result<string, number>
    >()
  })

  it('rejects a chained Result with a different error type', () => {
    const g = (n: number): Result<number, boolean> => Ok(n > 0)
    // @ts-expect-error the chained error type must match r's
    Result.andThen(g, r)
  })
})

describe('Result.withDefault', () => {
  it('returns the value type', () => {
    expectTypeOf(Result.withDefault(0, r)).toEqualTypeOf<number>()
  })

  it('rejects a fallback of another type', () => {
    // @ts-expect-error the fallback must be a number
    Result.withDefault('none', r)
  })
})

describe('Result.toMaybe / Result.fromMaybe', () => {
  it('toMaybe gives Maybe<A>', () => {
    expectTypeOf(Result.toMaybe(r)).toEqualTypeOf<Maybe<number>>()
  })

  it('fromMaybe infers E from the error and A from the Maybe', () => {
    expectTypeOf(Result.fromMaybe('missing', m)).toEqualTypeOf<
      Result<string, number>
    >()
  })
})

describe('Result.isOk / Result.isErr', () => {
  it('isOk narrows to the Ok variant', () => {
    if (Result.isOk(r)) {
      expectTypeOf(r).toEqualTypeOf<{
        readonly kind: 'Ok'
        readonly value: number
      }>()
      expectTypeOf(r.value).toEqualTypeOf<number>()
    }
  })

  it('isErr narrows to the Err variant', () => {
    if (Result.isErr(r)) {
      expectTypeOf(r).toEqualTypeOf<{
        readonly kind: 'Err'
        readonly error: string
      }>()
      expectTypeOf(r.error).toEqualTypeOf<string>()
    }
  })
})

describe('assertNever', () => {
  it('accepts never and returns never', () => {
    // The whole signature: expect-type cannot take never as its subject.
    expectTypeOf(assertNever).toEqualTypeOf<(value: never) => never>()
  })

  it('rejects a value that is not never', () => {
    // @ts-expect-error a number is not never
    assertNever(1)
  })
})
