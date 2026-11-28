import { describe, it, expectTypeOf } from 'vitest'
import { Task } from '../src/task.js'
import type { Cmd, Result, Task as TaskType } from '../src/types.js'

type Msg = { kind: 'Got'; n: number }

declare const t: TaskType<string, number>
declare const tb: TaskType<string, boolean>
declare const safe: TaskType<never, number>
declare const tasks: TaskType<string, number>[]
declare const toMsg: (n: number) => Msg

describe('Task.succeed / Task.fail', () => {
  it('succeed(1) is Task<never, number>', () => {
    expectTypeOf(Task.succeed(1)).toEqualTypeOf<TaskType<never, number>>()
  })

  it("fail('e') is Task<string, never>", () => {
    expectTypeOf(Task.fail('e')).toEqualTypeOf<TaskType<string, never>>()
  })

  it('succeed fits a Task of any error type', () => {
    expectTypeOf(Task.succeed(1)).toExtend<TaskType<string, number>>()
  })
})

describe('Task.fromPromise', () => {
  it('takes A from the promise and E from onError', () => {
    expectTypeOf(
      Task.fromPromise(
        async () => 1,
        (e) => String(e)
      )
    ).toEqualTypeOf<TaskType<string, number>>()
  })

  it('hands fn an AbortSignal and onError an unknown', () => {
    Task.fromPromise(
      async (signal) => {
        expectTypeOf(signal).toEqualTypeOf<AbortSignal>()
        return 1
      },
      (e) => {
        expectTypeOf(e).toEqualTypeOf<unknown>()
        return 'e'
      }
    )
  })
})

describe('Task.map / Task.mapError', () => {
  it('map changes the value type and keeps the error type', () => {
    expectTypeOf(Task.map((n) => String(n), t)).toEqualTypeOf<
      TaskType<string, string>
    >()
  })

  it('mapError changes the error type and keeps the value type', () => {
    expectTypeOf(Task.mapError((e) => e.length, t)).toEqualTypeOf<
      TaskType<number, number>
    >()
  })
})

describe('Task.andThen / Task.map2 / Task.sequence', () => {
  it('andThen infers the next task value type', () => {
    const next = (n: number): TaskType<string, boolean> =>
      n > 0 ? Task.succeed(true) : Task.fail('neg')
    expectTypeOf(Task.andThen(next, t)).toEqualTypeOf<
      TaskType<string, boolean>
    >()
  })

  it('andThen rejects a next task with a different error type', () => {
    const next = (n: number): TaskType<number, boolean> => Task.fail(n)
    // @ts-expect-error E must be the same for both tasks
    Task.andThen(next, t)
  })

  it('map2 combines both value types with f', () => {
    expectTypeOf(Task.map2((n, b) => (b ? n : 0), t, tb)).toEqualTypeOf<
      TaskType<string, number>
    >()
  })

  it('sequence of Task<E, A>[] is Task<E, A[]>', () => {
    expectTypeOf(Task.sequence(tasks)).toEqualTypeOf<
      TaskType<string, number[]>
    >()
  })
})

describe('Task.perform / Task.attempt', () => {
  it('perform of a Task<never, A> returns Cmd<Msg>', () => {
    expectTypeOf(Task.perform(toMsg, safe)).toEqualTypeOf<Cmd<Msg>>()
  })

  it('perform rejects a task that can fail', () => {
    // @ts-expect-error perform accepts only Task<never, A>
    Task.perform(toMsg, t)
  })

  it("attempt's toMsg receives Result<E, A>", () => {
    const cmd = Task.attempt((r) => {
      expectTypeOf(r).toEqualTypeOf<Result<string, number>>()
      return { kind: 'Got' as const, n: r.kind === 'Ok' ? r.value : 0 }
    }, t)
    expectTypeOf(cmd).toEqualTypeOf<Cmd<Msg>>()
  })
})
