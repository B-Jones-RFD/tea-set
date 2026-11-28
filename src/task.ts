/**
 * Elm's Task: Promise-based, cancellable through an AbortSignal. Pure:
 * building a Task never runs anything; only the runtime calls `run`.
 *
 * @module
 */

import type { Cmd, Result as ResultType, Task as TaskType } from './types.js'
import { Ok, Err } from './result.js'

/**
 * The `Task` type, re-exported so `Task` names both the type and the namespace.
 *
 * @category Task
 * @example
 * const answer: Task<never, number> = Task.succeed(42)
 */
export type Task<E, A> = TaskType<E, A>

const task = <E, A>(run: TaskType<E, A>['run']): TaskType<E, A> => ({ run })

/** The reason a task receives when it is cancelled before it starts. */
const abortReason = (signal: AbortSignal): unknown =>
  signal.reason ?? new DOMException('The task was aborted', 'AbortError')

/**
 * Build, combine and run asynchronous work as `Task` values.
 *
 * A task describes work; nothing happens until it is turned into a `Cmd` with
 * `Task.attempt` or `Task.perform` and returned from `update`. The runtime then
 * runs it with the program's `AbortSignal`, so `stop()` cancels it. Every
 * combinator takes the task as its last argument, as in Elm. A function passed
 * to a combinator should not throw; if it does, the task rejects (see `Task`).
 *
 * `map` obeys the functor laws (identity and composition) and `andThen` the
 * monad laws (left identity, right identity, associativity), so refactoring a
 * chain of them does not change its result.
 *
 * @example
 * const fetchUser = (id: string): Task<HttpError, User> =>
 *   Task.fromPromise(
 *     async (signal) => {
 *       const res = await fetch(`/api/users/${id}`, { signal })
 *       if (!res.ok) throw new Error(`HTTP ${res.status}`)
 *       return (await res.json()) as User
 *     },
 *     (e) => ({ kind: 'Network', reason: String(e) })
 *   )
 *
 * // in update:
 * return [{ ...model, user: Loading }, Task.attempt((result) => ({ kind: 'UserReceived', result }), fetchUser(id))]
 *
 * @category Task
 */
export const Task = {
  /**
   * A task that immediately succeeds with `value`.
   *
   * @param value - The value the task succeeds with.
   * @returns A task that never fails and resolves to `Ok(value)`.
   * @example
   * Task.succeed(3) // a Task that succeeds with 3
   */
  succeed<A>(value: A): TaskType<never, A> {
    return task(async () => Ok(value))
  },

  /**
   * A task that immediately fails with `error`.
   *
   * @param error - The error the task fails with.
   * @returns A task that resolves to `Err(error)`.
   * @example
   * Task.fail('not found') // a Task that fails with 'not found'
   */
  fail<E>(error: E): TaskType<E, never> {
    return task(async () => Err(error))
  },

  /**
   * Wrap Promise-returning work. `fn` receives the program's `AbortSignal`
   * (pass it to `fetch`, timers, …) so cancellation reaches the work. A
   * rejection or throw is mapped to `E` by `onError`; if the signal is already
   * aborted, `fn` is not called at all and the task fails with
   * `onError(signal.reason)`.
   *
   * @param fn - The work to run, given the program's `AbortSignal`.
   * @param onError - Maps a rejection, throw or abort reason to the task's error.
   * @returns A task that succeeds with `fn`'s value or fails with `onError(error)`.
   * @example
   * Task.fromPromise(
   *   (signal) => fetch('/api/health', { signal }).then((res) => res.ok),
   *   (e) => String(e)
   * ) // a Task<string, boolean>
   */
  fromPromise<E, A>(
    fn: (signal: AbortSignal) => Promise<A>,
    onError: (error: unknown) => E
  ): TaskType<E, A> {
    return task(async (signal) => {
      if (signal.aborted) return Err(onError(abortReason(signal)))
      try {
        return Ok(await fn(signal))
      } catch (error) {
        return Err(onError(error))
      }
    })
  },

  /**
   * Transform the success value of a task.
   *
   * @param f - The function to apply to the success value.
   * @param t - The task to map over.
   * @returns A task that succeeds with `f(value)`, or fails with `t`'s error.
   * @example
   * Task.map((n) => n * 2, Task.succeed(3)) // a Task that succeeds with 6
   * Task.map((n: number) => n * 2, Task.fail('oops')) // a Task that fails with 'oops'
   */
  map<E, A, B>(f: (a: A) => B, t: TaskType<E, A>): TaskType<E, B> {
    return task(async (signal) => {
      const result = await t.run(signal)
      return result.kind === 'Ok' ? Ok(f(result.value)) : result
    })
  },

  /**
   * Transform the error of a task — e.g. to unify error types before `Task.andThen`.
   *
   * @param f - The function to apply to the error.
   * @param t - The task whose error to map.
   * @returns A task that fails with `f(error)`, or succeeds with `t`'s value.
   * @example
   * Task.mapError((e) => ({ kind: 'Network', reason: e }), Task.fail('timeout'))
   * // a Task that fails with { kind: 'Network', reason: 'timeout' }
   */
  mapError<E, F, A>(f: (e: E) => F, t: TaskType<E, A>): TaskType<F, A> {
    return task(async (signal) => {
      const result = await t.run(signal)
      return result.kind === 'Err' ? Err(f(result.error)) : result
    })
  },

  /**
   * Run `t`, then the task produced from its value. An `Err` short-circuits.
   *
   * @param f - Produces the next task from `t`'s success value.
   * @param t - The task to run first.
   * @returns A task that succeeds with the second task's value, or fails with the first `Err`.
   * @example
   * Task.andThen((n) => Task.succeed(n + 1), Task.succeed(1)) // a Task that succeeds with 2
   */
  andThen<E, A, B>(
    f: (a: A) => TaskType<E, B>,
    t: TaskType<E, A>
  ): TaskType<E, B> {
    return task(async (signal) => {
      const result = await t.run(signal)
      return result.kind === 'Ok' ? f(result.value).run(signal) : result
    })
  },

  /**
   * Run two tasks in order and combine their values with `f`.
   *
   * @param f - Combines the two success values.
   * @param ta - The task to run first.
   * @param tb - The task to run second.
   * @returns A task that succeeds with `f(a, b)`, or fails with the first `Err`.
   * @example
   * Task.map2((a, b) => a + b, Task.succeed(1), Task.succeed(2)) // a Task that succeeds with 3
   */
  map2<E, A, B, C>(
    f: (a: A, b: B) => C,
    ta: TaskType<E, A>,
    tb: TaskType<E, B>
  ): TaskType<E, C> {
    return Task.andThen((a) => Task.map((b) => f(a, b), tb), ta)
  },

  /**
   * Run tasks one after another, collecting their values; the first `Err` wins.
   *
   * @param tasks - The tasks to run, in order.
   * @returns A task that succeeds with every value in order, or fails with the first `Err`.
   * @example
   * Task.sequence([Task.succeed(1), Task.succeed(2)]) // a Task that succeeds with [1, 2]
   */
  sequence<E, A>(tasks: ReadonlyArray<TaskType<E, A>>): TaskType<E, A[]> {
    return task(async (signal) => {
      const values: A[] = []
      for (const t of tasks) {
        const result = await t.run(signal)
        if (result.kind === 'Err') return result
        values.push(result.value)
      }
      return Ok(values)
    })
  },

  /**
   * Turn a task that cannot fail into a command delivering its value as a
   * `Msg`. Should the task produce an `Err` anyway, the runtime reports it to
   * `onError` with step `'perform'`.
   *
   * @param toMsg - Turns the task's value into a `Msg`.
   * @param t - The task to run; its error type is `never`.
   * @returns A `Cmd` the runtime runs, dispatching `toMsg(value)`.
   * @example
   * Task.perform((now) => ({ kind: 'GotTime', now }), Task.succeed(Date.now()))
   */
  perform<A, Msg>(toMsg: (a: A) => Msg, t: TaskType<never, A>): Cmd<Msg> {
    return { kind: 'Perform', task: t, toMsg }
  },

  /**
   * Turn a task that may fail into a command delivering its `Result` as a
   * `Msg`, so `update` handles success and failure in one branch.
   *
   * @param toMsg - Turns the task's `Result` into a `Msg`.
   * @param t - The task to run.
   * @returns A `Cmd` the runtime runs, dispatching `toMsg(result)`.
   * @example
   * Task.attempt((result) => ({ kind: 'UserReceived', result }), fetchUser(id))
   */
  attempt<E, A, Msg>(
    toMsg: (r: ResultType<E, A>) => Msg,
    t: TaskType<E, A>
  ): Cmd<Msg> {
    return { kind: 'Attempt', task: t, toMsg }
  },
}
