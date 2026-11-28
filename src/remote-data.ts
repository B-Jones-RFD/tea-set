/**
 * RemoteData: the state of a request as plain tagged data (`NotAsked`,
 * `Loading`, `Failure`, `Success`), its constructors, and the `RemoteData`
 * namespace of functions over it. Pure functions only.
 *
 * @module
 */

import type {
  Maybe as MaybeType,
  RemoteData as RemoteDataType,
  Result as ResultType,
} from './types.js'
import { Just, Nothing } from './maybe.js'

/**
 * The `RemoteData` type, re-exported so `RemoteData` names both the type and the namespace.
 *
 * @category RemoteData
 * @example
 * const users: RemoteData<string, string[]> = NotAsked
 */
export type RemoteData<E, A> = RemoteDataType<E, A>

/**
 * No request has been made yet. Assignable to any `RemoteData<E, A>`.
 *
 * @example
 * const users: RemoteData<string, string[]> = NotAsked
 *
 * @category RemoteData
 */
export const NotAsked: RemoteDataType<never, never> = { kind: 'NotAsked' }

/**
 * A request is in flight. Assignable to any `RemoteData<E, A>`.
 *
 * @example
 * const users: RemoteData<string, string[]> = Loading
 *
 * @category RemoteData
 */
export const Loading: RemoteDataType<never, never> = { kind: 'Loading' }

/**
 * The request failed with `error`.
 *
 * @param error - The error the request failed with.
 * @returns A `Failure` holding `error`.
 * @example
 * Failure('timeout') // { kind: 'Failure', error: 'timeout' }
 *
 * @category RemoteData
 */
export const Failure = <E>(error: E): RemoteDataType<E, never> => ({
  kind: 'Failure',
  error,
})

/**
 * The request succeeded with `value`.
 *
 * @param value - The value the request succeeded with.
 * @returns A `Success` holding `value`.
 * @example
 * Success(3) // { kind: 'Success', value: 3 }
 *
 * @category RemoteData
 */
export const Success = <A>(value: A): RemoteDataType<never, A> => ({
  kind: 'Success',
  value,
})

/**
 * Functions for working with `RemoteData` values. Every function takes the
 * `RemoteData` as its last argument, as in Elm. A function passed in is called
 * synchronously; if it throws, the error propagates to the caller unchanged.
 *
 * `map` and `mapError` obey the functor laws (identity and composition), so
 * refactoring a chain of them does not change its result.
 *
 * @example
 * case 'UsersReceived':
 *   return [{ ...model, users: RemoteData.fromResult(msg.result) }, Cmd.none]
 *
 * @category RemoteData
 */
export const RemoteData = {
  /**
   * Apply `f` to the value inside a `Success`; every other state passes through.
   *
   * @param f - The function to apply to the value.
   * @param data - The `RemoteData` to map over.
   * @returns `Success(f(value))`, or `data` unchanged for any other state.
   * @example
   * RemoteData.map((n) => n * 2, Success(3)) // Success(6)
   * RemoteData.map((n) => n * 2, Loading) // Loading
   */
  map<E, A, B>(
    f: (a: A) => B,
    data: RemoteDataType<E, A>
  ): RemoteDataType<E, B> {
    return data.kind === 'Success' ? Success(f(data.value)) : data
  },

  /**
   * Apply `f` to the error inside a `Failure`; every other state passes through.
   *
   * @param f - The function to apply to the error.
   * @param data - The `RemoteData` whose error to map.
   * @returns `Failure(f(error))`, or `data` unchanged for any other state.
   * @example
   * RemoteData.mapError((e) => e.toUpperCase(), Failure('timeout')) // Failure('TIMEOUT')
   * RemoteData.mapError((e) => e.toUpperCase(), Success(3)) // Success(3)
   */
  mapError<E, F, A>(
    f: (e: E) => F,
    data: RemoteDataType<E, A>
  ): RemoteDataType<F, A> {
    return data.kind === 'Failure' ? Failure(f(data.error)) : data
  },

  /**
   * Unwrap a `Success`, or return `fallback` for any other state.
   *
   * @param fallback - The value to return when `data` is not a `Success`.
   * @param data - The `RemoteData` to unwrap.
   * @returns The value inside a `Success`, or `fallback`.
   * @example
   * RemoteData.withDefault([], Success(['ada'])) // ['ada']
   * RemoteData.withDefault([], Loading) // []
   */
  withDefault<E, A>(fallback: A, data: RemoteDataType<E, A>): A {
    return data.kind === 'Success' ? data.value : fallback
  },

  /**
   * The usual end of a request: the `Result` delivered by `Task.attempt`
   * becomes `Success` (from `Ok`) or `Failure` (from `Err`).
   *
   * @param result - The `Result` to convert.
   * @returns `Success(value)` for an `Ok`, or `Failure(error)` for an `Err`.
   * @example
   * RemoteData.fromResult(Ok(3)) // Success(3)
   * RemoteData.fromResult(Err('timeout')) // Failure('timeout')
   */
  fromResult<E, A>(result: ResultType<E, A>): RemoteDataType<E, A> {
    return result.kind === 'Ok' ? Success(result.value) : Failure(result.error)
  },

  /**
   * `Success a` becomes `Just a`; every other state becomes `Nothing`.
   *
   * @param data - The `RemoteData` to convert.
   * @returns `Just(value)` for a `Success`, or `Nothing`.
   * @example
   * RemoteData.toMaybe(Success(3)) // Just(3)
   * RemoteData.toMaybe(Failure('timeout')) // Nothing
   */
  toMaybe<E, A>(data: RemoteDataType<E, A>): MaybeType<A> {
    return data.kind === 'Success' ? Just(data.value) : Nothing
  },

  /**
   * Type guard: narrows to the `Success` variant.
   *
   * @param data - The `RemoteData` to test.
   * @returns `true` when `data` is a `Success`.
   * @example
   * if (RemoteData.isSuccess(model.users)) {
   *   model.users.value // narrowed to the success value
   * }
   */
  isSuccess<E, A>(
    data: RemoteDataType<E, A>
  ): data is { readonly kind: 'Success'; readonly value: A } {
    return data.kind === 'Success'
  },

  /**
   * Type guard: narrows to the `Loading` variant.
   *
   * @param data - The `RemoteData` to test.
   * @returns `true` when `data` is `Loading`.
   * @example
   * RemoteData.isLoading(Loading) // true
   * RemoteData.isLoading(NotAsked) // false
   */
  isLoading<E, A>(
    data: RemoteDataType<E, A>
  ): data is { readonly kind: 'Loading' } {
    return data.kind === 'Loading'
  },
}
