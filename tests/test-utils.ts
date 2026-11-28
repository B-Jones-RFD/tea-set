// Builders shared by the test files (Standard §5). No Node APIs: the browser
// run imports this too.
import * as fc from 'fast-check'
import { Just, Nothing } from '../src/maybe.js'
import { Ok, Err } from '../src/result.js'
import { NotAsked, Loading, Failure, Success } from '../src/remote-data.js'
import { Task } from '../src/task.js'
import type {
  Maybe,
  Result,
  RemoteData,
  Task as TaskType,
} from '../src/types.js'

export const inc = (n: number): number => n + 1
export const dbl = (n: number): number => n * 2

/** A signal that is never aborted. */
export const live = (): AbortSignal => new AbortController().signal

/** Run a task with a live signal unless one is given. */
export const runTask = <E, A>(
  t: TaskType<E, A>,
  signal: AbortSignal = live()
): Promise<Result<E, A>> => t.run(signal)

/** Wait one macrotask, so settled tasks have delivered their messages. */
export const flush = (): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, 0))

// Arbitraries for the law tests.
export const maybeArb = <A>(a: fc.Arbitrary<A>): fc.Arbitrary<Maybe<A>> =>
  fc.oneof(
    fc.constant<Maybe<A>>(Nothing),
    a.map((v): Maybe<A> => Just(v))
  )

export const resultArb = <E, A>(
  e: fc.Arbitrary<E>,
  a: fc.Arbitrary<A>
): fc.Arbitrary<Result<E, A>> =>
  fc.oneof(
    e.map((v): Result<E, A> => Err(v)),
    a.map((v): Result<E, A> => Ok(v))
  )

export const remoteDataArb = <E, A>(
  e: fc.Arbitrary<E>,
  a: fc.Arbitrary<A>
): fc.Arbitrary<RemoteData<E, A>> =>
  fc.oneof(
    fc.constant<RemoteData<E, A>>(NotAsked),
    fc.constant<RemoteData<E, A>>(Loading),
    e.map((v): RemoteData<E, A> => Failure(v)),
    a.map((v): RemoteData<E, A> => Success(v))
  )

export const taskArb = <E, A>(
  e: fc.Arbitrary<E>,
  a: fc.Arbitrary<A>
): fc.Arbitrary<TaskType<E, A>> =>
  fc.oneof(
    e.map((v): TaskType<E, A> => Task.fail(v)),
    a.map((v): TaskType<E, A> => Task.succeed(v))
  )
