/**
 * Elm's Maybe: constructors and the `Maybe` namespace. Pure functions only.
 *
 * @module
 */

import type { Maybe as MaybeType } from './types.js'

/**
 * The `Maybe` type, re-exported so `Maybe` names both the type and the namespace.
 *
 * @category Maybe
 * @example
 * const port: Maybe<number> = Just(3000)
 */
export type Maybe<A> = MaybeType<A>

/**
 * Wrap a present value: `Just(3)` is a `Maybe<number>` holding `3`.
 *
 * @param value - The value to wrap.
 * @returns A `Just` holding `value`.
 * @category Maybe
 * @example
 * Just(3) // { kind: 'Just', value: 3 }
 */
export const Just = <A>(value: A): MaybeType<A> => ({ kind: 'Just', value })

/**
 * The absent value. Assignable to any `Maybe<A>`.
 *
 * @category Maybe
 * @example
 * Maybe.withDefault(0, Nothing) // 0
 */
export const Nothing: MaybeType<never> = { kind: 'Nothing' }

/**
 * Functions for working with `Maybe` values. Every function takes the `Maybe`
 * as its last argument, as in Elm. A function passed in is called
 * synchronously; if it throws, the error propagates to the caller unchanged.
 *
 * `map` obeys the functor laws (identity and composition) and `andThen` the
 * monad laws (left identity, right identity, associativity), so refactoring a
 * chain of them does not change its result.
 *
 * @category Maybe
 * @example
 * const port = Maybe.withDefault(3000, Maybe.map(Number, Maybe.fromNullable(process.env.PORT)))
 */
export const Maybe = {
  /**
   * Apply `f` to the value inside a `Just`; `Nothing` passes through.
   *
   * @param f - The function to apply to the value.
   * @param maybe - The `Maybe` to map over.
   * @returns `Just(f(value))`, or `Nothing`.
   * @example
   * Maybe.map((n) => n * 2, Just(3)) // Just(6)
   * Maybe.map((n) => n * 2, Nothing) // Nothing
   */
  map<A, B>(f: (a: A) => B, maybe: MaybeType<A>): MaybeType<B> {
    return maybe.kind === 'Just' ? Just(f(maybe.value)) : Nothing
  },

  /**
   * Combine two `Maybe`s with `f`; `Nothing` if either is `Nothing`.
   *
   * @param f - The function to combine the two values with.
   * @param ma - The first `Maybe`.
   * @param mb - The second `Maybe`.
   * @returns `Just(f(a, b))` when both are `Just`, or `Nothing`.
   * @example
   * Maybe.map2((a, b) => a + b, Just(1), Just(2)) // Just(3)
   * Maybe.map2((a, b) => a + b, Just(1), Nothing) // Nothing
   */
  map2<A, B, C>(
    f: (a: A, b: B) => C,
    ma: MaybeType<A>,
    mb: MaybeType<B>
  ): MaybeType<C> {
    return ma.kind === 'Just' && mb.kind === 'Just'
      ? Just(f(ma.value, mb.value))
      : Nothing
  },

  /**
   * Chain a computation that may itself produce `Nothing`.
   *
   * @param f - The function to apply to the value; it returns a `Maybe`.
   * @param maybe - The `Maybe` to chain from.
   * @returns The `Maybe` that `f` returns, or `Nothing`.
   * @example
   * const half = (n: number) => (n % 2 === 0 ? Just(n / 2) : Nothing)
   * Maybe.andThen(half, Just(4)) // Just(2)
   * Maybe.andThen(half, Just(3)) // Nothing
   */
  andThen<A, B>(f: (a: A) => MaybeType<B>, maybe: MaybeType<A>): MaybeType<B> {
    return maybe.kind === 'Just' ? f(maybe.value) : Nothing
  },

  /**
   * Unwrap a `Just`, or return `fallback` for `Nothing`.
   *
   * @param fallback - The value to return for `Nothing`.
   * @param maybe - The `Maybe` to unwrap.
   * @returns The value inside a `Just`, or `fallback`.
   * @example
   * Maybe.withDefault(0, Just(5)) // 5
   * Maybe.withDefault(0, Nothing) // 0
   */
  withDefault<A>(fallback: A, maybe: MaybeType<A>): A {
    return maybe.kind === 'Just' ? maybe.value : fallback
  },

  /**
   * Type guard: narrows to the `Just` variant.
   *
   * @param maybe - The `Maybe` to test.
   * @returns `true` if `maybe` is a `Just`.
   * @example
   * const m: Maybe<number> = Just(1)
   * if (Maybe.isJust(m)) m.value // 1, narrowed to the Just variant
   */
  isJust<A>(
    maybe: MaybeType<A>
  ): maybe is { readonly kind: 'Just'; readonly value: A } {
    return maybe.kind === 'Just'
  },

  /**
   * Type guard: narrows to the `Nothing` variant.
   *
   * @param maybe - The `Maybe` to test.
   * @returns `true` if `maybe` is `Nothing`.
   * @example
   * Maybe.isNothing(Nothing) // true
   * Maybe.isNothing(Just(1)) // false
   */
  isNothing<A>(maybe: MaybeType<A>): maybe is { readonly kind: 'Nothing' } {
    return maybe.kind === 'Nothing'
  },

  /**
   * Bring a nullable value in: `null` and `undefined` become `Nothing`; anything else is `Just`.
   *
   * @param value - The value that may be `null` or `undefined`.
   * @returns `Just(value)`, or `Nothing` for `null` and `undefined`.
   * @example
   * Maybe.fromNullable(0) // Just(0)
   * Maybe.fromNullable(null) // Nothing
   */
  fromNullable<A>(value: A | null | undefined): MaybeType<A> {
    return value === null || value === undefined ? Nothing : Just(value)
  },

  /**
   * Hand a value out to nullable-style code: `Just a` becomes `a`; `Nothing` becomes `null`.
   *
   * @param maybe - The `Maybe` to convert.
   * @returns The value inside a `Just`, or `null`.
   * @example
   * Maybe.toNullable(Just(1)) // 1
   * Maybe.toNullable(Nothing) // null
   */
  toNullable<A>(maybe: MaybeType<A>): A | null {
    return maybe.kind === 'Just' ? maybe.value : null
  },
}
