import { describe, it, expect } from 'vitest'
import * as fc from 'fast-check'
import { Ok, Err, Result, assertNever } from '../src/result.js'
import { Just, Nothing } from '../src/maybe.js'
import type { Maybe, Result as ResultType } from '../src/types.js'
import { inc, resultArb } from './test-utils.js'

describe('Result', () => {
  it('constructs tagged data', () => {
    expect(Ok(1)).toEqual({ kind: 'Ok', value: 1 })
    expect(Err('e')).toEqual({ kind: 'Err', error: 'e' })
  })

  it('map passes Err through', () => {
    expect(Result.map(inc, Err('e'))).toEqual(Err('e'))
  })

  it('mapError touches only Err', () => {
    expect(Result.mapError((e: string) => e.length, Err('abc'))).toEqual(Err(3))
    expect(Result.mapError((e: string) => e.length, Ok(1))).toEqual(Ok(1))
  })

  it('andThen chains and short-circuits on Err', () => {
    const parse = (s: string): ResultType<string, number> =>
      /^\d+$/.test(s) ? Ok(Number(s)) : Err(`not a number: ${s}`)
    const positive = (n: number): ResultType<string, number> =>
      n > 0 ? Ok(n) : Err('not positive')
    expect(Result.andThen(positive, parse('42'))).toEqual(Ok(42))
    expect(Result.andThen(positive, parse('0'))).toEqual(Err('not positive'))
    expect(Result.andThen(positive, parse('x'))).toEqual(Err('not a number: x'))
  })

  it('withDefault', () => {
    expect(Result.withDefault(0, Ok(5))).toBe(5)
    expect(Result.withDefault(0, Err('e'))).toBe(0)
  })

  it('toMaybe / fromMaybe', () => {
    expect(Result.toMaybe(Ok(1))).toEqual(Just(1))
    expect(Result.toMaybe(Err('e'))).toEqual(Nothing)
    expect(Result.fromMaybe('missing', Just(1))).toEqual(Ok(1))
    expect(Result.fromMaybe('missing', Nothing as Maybe<number>)).toEqual(
      Err('missing')
    )
  })

  it('isOk / isErr narrow', () => {
    const r: ResultType<string, number> = Err('e')
    expect(Result.isOk(r)).toBe(false)
    expect(Result.isErr(r)).toBe(true)
    if (Result.isErr(r)) expect(r.error).toBe('e')
  })
})

describe('Result laws', () => {
  const results = resultArb(fc.string(), fc.integer())
  const numFn = fc.func<[number], number>(fc.integer())
  const strFn = fc.func<[string], string>(fc.string())
  const chain = fc.func<[number], ResultType<string, number>>(
    resultArb(fc.string(), fc.integer())
  )

  it('map identity: map(x => x, r) equals r', () => {
    fc.assert(
      fc.property(results, (r) => {
        expect(Result.map((x: number) => x, r)).toEqual(r)
      })
    )
  })

  it('map composition: map(g ∘ f, r) equals map(g, map(f, r))', () => {
    fc.assert(
      fc.property(numFn, numFn, results, (f, g, r) => {
        expect(Result.map((x: number) => g(f(x)), r)).toEqual(
          Result.map(g, Result.map(f, r))
        )
      })
    )
  })

  it('mapError identity: mapError(e => e, r) equals r', () => {
    fc.assert(
      fc.property(results, (r) => {
        expect(Result.mapError((e: string) => e, r)).toEqual(r)
      })
    )
  })

  it('mapError composition: mapError(g ∘ f, r) equals mapError(g, mapError(f, r))', () => {
    fc.assert(
      fc.property(strFn, strFn, results, (f, g, r) => {
        expect(Result.mapError((e: string) => g(f(e)), r)).toEqual(
          Result.mapError(g, Result.mapError(f, r))
        )
      })
    )
  })

  it('andThen left identity: andThen(f, Ok(a)) equals f(a)', () => {
    fc.assert(
      fc.property(chain, fc.integer(), (f, a) => {
        expect(Result.andThen(f, Ok(a))).toEqual(f(a))
      })
    )
  })

  it('andThen right identity: andThen(Ok, r) equals r', () => {
    fc.assert(
      fc.property(results, (r) => {
        expect(
          Result.andThen((x: number): ResultType<string, number> => Ok(x), r)
        ).toEqual(r)
      })
    )
  })

  it('andThen associativity', () => {
    fc.assert(
      fc.property(chain, chain, results, (f, g, r) => {
        expect(Result.andThen(g, Result.andThen(f, r))).toEqual(
          Result.andThen((x: number) => Result.andThen(g, f(x)), r)
        )
      })
    )
  })
})

describe('assertNever', () => {
  it('throws with the offending value when reached at runtime', () => {
    expect(() => assertNever({ kind: 'Bogus' } as never)).toThrow(
      'Unhandled variant: {"kind":"Bogus"}'
    )
  })

  it('still throws its own error for a cyclic value', () => {
    const cyclic: { self?: unknown } = {}
    cyclic.self = cyclic
    expect(() => assertNever(cyclic as never)).toThrow(
      'Unhandled variant: [object Object]'
    )
  })

  it('still throws its own error for a BigInt', () => {
    expect(() => assertNever(10n as never)).toThrow('Unhandled variant: 10')
  })

  it('names undefined, which JSON.stringify cannot', () => {
    expect(() => assertNever(undefined as never)).toThrow(
      'Unhandled variant: undefined'
    )
  })

  it('makes a non-exhaustive switch a compile error', () => {
    const describe = (r: ResultType<string, number>): string => {
      switch (r.kind) {
        case 'Ok':
          return 'ok'
        default:
          // @ts-expect-error — the 'Err' branch is missing, so `r` is not `never`
          return assertNever(r)
      }
    }
    expect(describe(Ok(1))).toBe('ok')
  })
})
