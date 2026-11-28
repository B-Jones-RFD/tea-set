/**
 * Elm's Result: constructors, the `Result` namespace, and `assertNever` for
 * exhaustive `switch` handling. Pure functions only.
 *
 * @module
 */

import type { Maybe as MaybeType, Result as ResultType } from './types.js'
import { Just, Nothing } from './maybe.js'

/**
 * The `Result` type, re-exported so `Result` names both the type and the namespace.
 *
 * @category Result
 * @example
 * const parsed: Result<string, number> = Ok(42)
 */
export type Result<E, A> = ResultType<E, A>

/**
 * Wrap a successful value. Assignable to any `Result<E, A>`.
 *
 * @param value - The successful value.
 * @returns An `Ok` holding `value`.
 * @category Result
 * @example
 * const r: Result<string, number> = Ok(3) // { kind: 'Ok', value: 3 }
 */
export const Ok = <A>(value: A): ResultType<never, A> => ({ kind: 'Ok', value })

/**
 * Wrap an error. Assignable to any `Result<E, A>`.
 *
 * @param error - The error value.
 * @returns An `Err` holding `error`.
 * @category Result
 * @example
 * const r: Result<string, number> = Err('missing') // { kind: 'Err', error: 'missing' }
 */
export const Err = <E>(error: E): ResultType<E, never> => ({
  kind: 'Err',
  error,
})

/**
 * Functions for working with `Result` values. Every function takes the
 * `Result` as its last argument, as in Elm. A function passed in is called
 * synchronously; if it throws, the error propagates to the caller unchanged.
 *
 * `map` and `mapError` obey the functor laws (identity and composition) and
 * `andThen` the monad laws (left identity, right identity, associativity), so
 * refactoring a chain of them does not change its result.
 *
 * @category Result
 * @example
 * const age = Result.andThen(nonNegative, Result.fromMaybe('missing', Maybe.fromNullable(input.age)))
 */
export const Result = {
  /**
   * Apply `f` to the value inside an `Ok`; an `Err` passes through.
   *
   * @param f - The function to apply to the value.
   * @param result - The `Result` to map over.
   * @returns `Ok(f(value))`, or the `Err` unchanged.
   * @example
   * Result.map((n) => n * 2, Ok(3)) // Ok(6)
   * Result.map((n: number) => n * 2, Err('bad')) // Err('bad')
   */
  map<E, A, B>(f: (a: A) => B, result: ResultType<E, A>): ResultType<E, B> {
    return result.kind === 'Ok' ? Ok(f(result.value)) : result
  },

  /**
   * Apply `f` to the error inside an `Err`; an `Ok` passes through.
   *
   * @param f - The function to apply to the error.
   * @param result - The `Result` whose error to map.
   * @returns `Err(f(error))`, or the `Ok` unchanged.
   * @example
   * Result.mapError((e) => e.toUpperCase(), Err('bad')) // Err('BAD')
   * Result.mapError((e: string) => e.toUpperCase(), Ok(3)) // Ok(3)
   */
  mapError<E, F, A>(
    f: (e: E) => F,
    result: ResultType<E, A>
  ): ResultType<F, A> {
    return result.kind === 'Err' ? Err(f(result.error)) : result
  },

  /**
   * Chain a computation that may itself fail. The first `Err` short-circuits.
   *
   * @param f - The next step, given the `Ok` value.
   * @param result - The `Result` to chain from.
   * @returns The `Result` of `f(value)`, or the `Err` unchanged.
   * @example
   * const half = (n: number) => (n % 2 === 0 ? Ok(n / 2) : Err('odd'))
   * Result.andThen(half, Ok(4)) // Ok(2)
   * Result.andThen(half, Ok(3)) // Err('odd')
   */
  andThen<E, A, B>(
    f: (a: A) => ResultType<E, B>,
    result: ResultType<E, A>
  ): ResultType<E, B> {
    return result.kind === 'Ok' ? f(result.value) : result
  },

  /**
   * Unwrap an `Ok`, or return `fallback` for an `Err`.
   *
   * @param fallback - The value to return for an `Err`.
   * @param result - The `Result` to unwrap.
   * @returns The `Ok` value, or `fallback`.
   * @example
   * Result.withDefault(0, Ok(3)) // 3
   * Result.withDefault(0, Err('bad')) // 0
   */
  withDefault<E, A>(fallback: A, result: ResultType<E, A>): A {
    return result.kind === 'Ok' ? result.value : fallback
  },

  /**
   * Drop the error: `Ok a` becomes `Just a`; `Err` becomes `Nothing`.
   *
   * @param result - The `Result` to convert.
   * @returns `Just(value)` for an `Ok`, or `Nothing` for an `Err`.
   * @example
   * Result.toMaybe(Ok(3)) // Just(3)
   * Result.toMaybe(Err('bad')) // Nothing
   */
  toMaybe<E, A>(result: ResultType<E, A>): MaybeType<A> {
    return result.kind === 'Ok' ? Just(result.value) : Nothing
  },

  /**
   * Supply an error for the absent case: `Just a` becomes `Ok a`; `Nothing` becomes `Err error`.
   *
   * @param error - The error to use when the `Maybe` is `Nothing`.
   * @param maybe - The `Maybe` to convert.
   * @returns `Ok(value)` for a `Just`, or `Err(error)` for `Nothing`.
   * @example
   * Result.fromMaybe('missing', Just(3)) // Ok(3)
   * Result.fromMaybe('missing', Nothing) // Err('missing')
   */
  fromMaybe<E, A>(error: E, maybe: MaybeType<A>): ResultType<E, A> {
    return maybe.kind === 'Just' ? Ok(maybe.value) : Err(error)
  },

  /**
   * Type guard: narrows to the `Ok` variant.
   *
   * @param result - The `Result` to test.
   * @returns `true` if `result` is an `Ok`.
   * @example
   * if (Result.isOk(parsed)) console.log(parsed.value)
   */
  isOk<E, A>(
    result: ResultType<E, A>
  ): result is { readonly kind: 'Ok'; readonly value: A } {
    return result.kind === 'Ok'
  },

  /**
   * Type guard: narrows to the `Err` variant.
   *
   * @param result - The `Result` to test.
   * @returns `true` if `result` is an `Err`.
   * @example
   * if (Result.isErr(parsed)) console.error(parsed.error)
   */
  isErr<E, A>(
    result: ResultType<E, A>
  ): result is { readonly kind: 'Err'; readonly error: E } {
    return result.kind === 'Err'
  },
}

/**
 * Stands in for Elm's exhaustive `case`. Put it in the `default` branch of a
 * `switch` over a tagged union: if every variant is handled the argument has
 * type `never` and this compiles; add a variant to the union without handling
 * it and the call becomes a type error. Throws if somehow reached at runtime.
 *
 * @param value - The value no branch handled; typed `never` when the `switch` is exhaustive.
 * @returns Never returns.
 * @throws {Error} Always, with message `Unhandled variant: …`, if reached at runtime.
 * @category Result
 * @example
 * switch (msg.kind) {
 *   case 'Incremented': return [{ ...model, count: model.count + 1 }, Cmd.none]
 *   case 'Reset':       return [{ ...model, count: 0 }, Cmd.none]
 *   default:            return assertNever(msg)
 * }
 */
export function assertNever(value: never): never {
  throw new Error(`Unhandled variant: ${describe(value)}`)
}

// JSON.stringify throws on cycles and BigInt; the error assertNever reports
// must be its own.
const describe = (value: unknown): string => {
  try {
    return JSON.stringify(value) ?? String(value)
  } catch {
    return String(value)
  }
}
