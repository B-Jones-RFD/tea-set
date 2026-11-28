import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { element } from '../src/runtime.js'
import { Cmd } from '../src/cmd.js'
import { Sub } from '../src/sub.js'
import { Task } from '../src/task.js'
import type {
  Cmd as CmdType,
  ErrorContext,
  Program,
  Sub as SubType,
} from '../src/types.js'
import { flush } from './test-utils.js'

// --- a small counter program used throughout ------------------------------

type Model = { count: number; tickMs: number | null; log: string[] }
type Msg =
  | { kind: 'Inc' }
  | { kind: 'IncTwice' }
  | { kind: 'Tick' }
  | { kind: 'SetTick'; ms: number | null }
  | { kind: 'Got'; value: number }
  | { kind: 'Fetch'; task: 'ok' | 'fail' }
  | { kind: 'Throw' }
  | { kind: 'Log'; text: string }

const interval = (ms: number): SubType<Msg> =>
  Sub.fromSource<Msg, { ms: number }>(
    'interval',
    { ms },
    ({ ms }, dispatch) => {
      const id = setInterval(() => dispatch({ kind: 'Tick' }), ms)
      return () => clearInterval(id)
    }
  )

const makeProgram = (
  overrides: Partial<Program<number, Model, Msg>> = {}
): Program<number, Model, Msg> => ({
  init: (start) => [{ count: start, tickMs: null, log: [] }, Cmd.none],
  update: (msg, model) => {
    switch (msg.kind) {
      case 'Inc':
        return [{ ...model, count: model.count + 1 }, Cmd.none]
      case 'IncTwice':
        return [
          model,
          Cmd.effect((dispatch) => {
            dispatch({ kind: 'Inc' })
            dispatch({ kind: 'Inc' })
          }),
        ]
      case 'Tick':
        return [{ ...model, count: model.count + 10 }, Cmd.none]
      case 'SetTick':
        return [{ ...model, tickMs: msg.ms }, Cmd.none]
      case 'Got':
        return [{ ...model, count: msg.value }, Cmd.none]
      case 'Fetch':
        return [
          model,
          msg.task === 'ok'
            ? Task.perform(
                (value: number) => ({ kind: 'Got', value }) as Msg,
                Task.succeed(42)
              )
            : Task.perform(
                (value: number) => ({ kind: 'Got', value }) as Msg,
                Task.fromPromise(async () => {
                  throw new Error('network')
                }, String) as never
              ),
        ]
      case 'Throw':
        throw new Error('update exploded')
      case 'Log':
        return [{ ...model, log: [...model.log, msg.text] }, Cmd.none]
    }
  },
  subscriptions: (model) =>
    model.tickMs === null ? Sub.none : interval(model.tickMs),
  view: () => {},
  ...overrides,
})

describe('element start-up', () => {
  it('passes flags to init, renders once, and performs the initial Cmd', () => {
    const view = vi.fn()
    const effect = vi.fn()
    const program = makeProgram({
      init: (start) => [
        { count: start, tickMs: null, log: [] },
        Cmd.effect(effect),
      ],
      view,
    })
    element({ program, flags: 7 })
    expect(view).toHaveBeenCalledTimes(1)
    expect(view.mock.calls[0]![0]).toEqual({ count: 7, tickMs: null, log: [] })
    expect(effect).toHaveBeenCalledTimes(1)
  })

  it('rethrows when init throws', () => {
    const program = makeProgram({
      init: () => {
        throw new Error('no model')
      },
    })
    expect(() => element({ program, onError: () => {} })).toThrow('no model')
  })

  it('messages dispatched during the initial Cmd are processed after start-up, in order', () => {
    const seen: number[] = []
    const program = makeProgram({
      init: (start) => [
        { count: start, tickMs: null, log: [] },
        Cmd.effect((dispatch) => {
          dispatch({ kind: 'Inc' })
          dispatch({ kind: 'Inc' })
        }),
      ],
      view: (model) => {
        seen.push(model.count)
      },
    })
    element({ program, flags: 0 })
    expect(seen).toEqual([0, 1, 2])
  })
})

describe('element update loop', () => {
  it('calls view after every update with the new model', () => {
    const seen: number[] = []
    const app = element({
      program: makeProgram({ view: (m) => void seen.push(m.count) }),
      flags: 0,
    })
    app.dispatch({ kind: 'Inc' })
    app.dispatch({ kind: 'Inc' })
    expect(seen).toEqual([0, 1, 2])
  })

  it('queues re-entrant dispatches and processes them in order, not recursively', () => {
    const order: string[] = []
    const program = makeProgram({
      update: (msg, model) => {
        order.push(`update:${msg.kind}`)
        return makeProgram().update(msg, model)
      },
      view: (model) => {
        order.push(`view:${model.count}`)
      },
    })
    const app = element({ program, flags: 0 })
    order.length = 0
    app.dispatch({ kind: 'IncTwice' })
    expect(order).toEqual([
      'update:IncTwice',
      'view:0',
      'update:Inc',
      'view:1',
      'update:Inc',
      'view:2',
    ])
  })

  it('a dispatch from inside view is queued', () => {
    let once = false
    const seen: number[] = []
    const program = makeProgram({
      view: (model, dispatch) => {
        seen.push(model.count)
        if (!once) {
          once = true
          dispatch({ kind: 'Inc' })
        }
      },
    })
    element({ program, flags: 0 })
    expect(seen).toEqual([0, 1])
  })

  it('delivers a performed task result as a Msg', async () => {
    const seen: number[] = []
    const app = element({
      program: makeProgram({ view: (m) => void seen.push(m.count) }),
      flags: 0,
    })
    app.dispatch({ kind: 'Fetch', task: 'ok' })
    await flush()
    expect(seen).toEqual([0, 0, 42])
  })
})

describe('element subscriptions', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('starts, restarts on params change, and tears down', () => {
    const seen: number[] = []
    const app = element({
      program: makeProgram({ view: (m) => void seen.push(m.count) }),
      flags: 0,
    })
    expect(vi.getTimerCount()).toBe(0)

    app.dispatch({ kind: 'SetTick', ms: 100 })
    expect(vi.getTimerCount()).toBe(1)
    vi.advanceTimersByTime(250)
    expect(seen.at(-1)).toBe(20)

    app.dispatch({ kind: 'SetTick', ms: 1000 }) // params changed → restarted
    expect(vi.getTimerCount()).toBe(1)
    vi.advanceTimersByTime(250)
    expect(seen.at(-1)).toBe(20)
    vi.advanceTimersByTime(750)
    expect(seen.at(-1)).toBe(30)

    app.dispatch({ kind: 'Inc' }) // same key, same params → left running
    vi.advanceTimersByTime(1000)
    expect(seen.at(-1)).toBe(41)

    app.dispatch({ kind: 'SetTick', ms: null })
    expect(vi.getTimerCount()).toBe(0)
  })

  it('does not restart a subscription when params are structurally equal', () => {
    const start = vi.fn(() => () => {})
    const program = makeProgram({
      subscriptions: () => Sub.fromSource('s', { a: [1, { b: 2 }] }, start),
    })
    const app = element({ program, flags: 0 })
    app.dispatch({ kind: 'Inc' })
    app.dispatch({ kind: 'Inc' })
    expect(start).toHaveBeenCalledTimes(1)
  })

  it('namespaced subscriptions from Sub.map are independent', () => {
    const starts: string[] = []
    const src = (key: string) =>
      Sub.fromSource<string, null>(key, null, () => {
        starts.push(key)
        return () => {}
      })
    const program = makeProgram({
      subscriptions: () =>
        Sub.batch(
          Sub.map('left', (): Msg => ({ kind: 'Inc' }), src('tick')),
          Sub.map('right', (): Msg => ({ kind: 'Inc' }), src('tick'))
        ),
    })
    element({ program, flags: 0 })
    expect(starts).toEqual(['tick', 'tick'])
  })
})

describe('element stop', () => {
  it('tears down subscriptions and ignores later dispatches', () => {
    vi.useFakeTimers()
    try {
      const view = vi.fn()
      const app = element({ program: makeProgram({ view }), flags: 0 })
      app.dispatch({ kind: 'SetTick', ms: 10 })
      expect(vi.getTimerCount()).toBe(1)
      app.stop()
      expect(vi.getTimerCount()).toBe(0)
      const calls = view.mock.calls.length
      app.dispatch({ kind: 'Inc' })
      expect(view.mock.calls.length).toBe(calls)
    } finally {
      vi.useRealTimers()
    }
  })

  it('aborts in-flight tasks: no Msg arrives after stop', async () => {
    const seen: number[] = []
    let release!: () => void
    const gate = new Promise<void>((resolve) => (release = resolve))
    const program = makeProgram({
      view: (m) => void seen.push(m.count),
      init: () => [
        { count: 0, tickMs: null, log: [] },
        Task.perform(
          (value: number): Msg => ({ kind: 'Got', value }),
          Task.fromPromise(async (signal) => {
            expect(signal.aborted).toBe(false)
            await gate
            return 99
          }, String) as never
        ),
      ],
    })
    const app = element({ program })
    app.stop()
    release()
    await flush()
    expect(seen).toEqual([0])
  })

  it('hands the program signal to tasks so they can cancel their own work', () => {
    const box: { signal?: AbortSignal } = {}
    const program = makeProgram({
      init: () => [
        { count: 0, tickMs: null, log: [] },
        Task.attempt(
          (): Msg => ({ kind: 'Inc' }),
          Task.fromPromise((signal) => {
            box.signal = signal
            return new Promise<number>(() => {})
          }, String)
        ),
      ],
    })
    const app = element({ program })
    expect(box.signal?.aborted).toBe(false)
    app.stop()
    expect(box.signal?.aborted).toBe(true)
  })

  // Three sources whose first teardown throws; records which were torn down.
  const threeSources = () => {
    const tornDown: string[] = []
    const source = (key: string, fails: boolean): SubType<string> =>
      Sub.fromSource<string, null>(key, null, () => () => {
        tornDown.push(key)
        if (fails) throw new Error(`teardown ${key}`)
      })
    const program: Program<void, null, string> = {
      init: () => [null, Cmd.none],
      update: (_msg, model) => [model, Cmd.none],
      view: () => {},
      subscriptions: () =>
        Sub.batch(source('a', true), source('b', false), source('c', true)),
    }
    return { program, tornDown }
  }

  it('without onError, tears down every source and then rethrows the first error', () => {
    const { program, tornDown } = threeSources()
    const app = element({ program })
    expect(() => app.stop()).toThrow('teardown a')
    expect(tornDown).toEqual(['a', 'b', 'c'])
  })

  it('with onError, tears down every source and reports each failure', () => {
    const { program, tornDown } = threeSources()
    const onError = vi.fn()
    const app = element({ program, onError })
    app.stop()
    expect(tornDown).toEqual(['a', 'b', 'c'])
    expect(onError).toHaveBeenCalledTimes(2)
    expect(
      onError.mock.calls.map(([error, context]) => [
        (error as Error).message,
        context,
      ])
    ).toEqual([
      ['teardown a', { step: 'sub-teardown' }],
      ['teardown c', { step: 'sub-teardown' }],
    ])
  })

  it('a second stop() is a no-op', () => {
    const { program, tornDown } = threeSources()
    const onError = vi.fn()
    const app = element({ program, onError })
    app.stop()
    app.stop()
    expect(tornDown).toEqual(['a', 'b', 'c'])
    expect(onError).toHaveBeenCalledTimes(2)
  })
})

describe('element error handling', () => {
  it('update throw: onError gets step and msg, model unchanged, loop continues', () => {
    const seen: number[] = []
    const errors: ErrorContext<Msg>[] = []
    const app = element({
      program: makeProgram({ view: (m) => void seen.push(m.count) }),
      flags: 5,
      onError: (_error, context) => void errors.push(context),
    })
    app.dispatch({ kind: 'Throw' })
    expect(errors).toEqual([{ step: 'update', msg: { kind: 'Throw' } }])
    expect(seen).toEqual([5]) // no re-render for the failed step
    app.dispatch({ kind: 'Inc' })
    expect(seen).toEqual([5, 6])
  })

  it('rethrows out of dispatch when no onError is given, and keeps working afterwards', () => {
    const seen: number[] = []
    const app = element({
      program: makeProgram({ view: (m) => void seen.push(m.count) }),
      flags: 0,
    })
    expect(() => app.dispatch({ kind: 'Throw' })).toThrow('update exploded')
    app.dispatch({ kind: 'Inc' })
    expect(seen).toEqual([0, 1])
  })

  it('view throw is reported and the updated model is kept', () => {
    const errors: ErrorContext<Msg>[] = []
    const seen: number[] = []
    let calls = 0
    const app = element({
      program: makeProgram({
        view: (m) => {
          if (++calls === 2) throw new Error('render')
          seen.push(m.count)
        },
      }),
      flags: 0,
      onError: (_e, c) => void errors.push(c),
    })
    app.dispatch({ kind: 'Inc' }) // view throws on this render
    expect(errors).toEqual([{ step: 'view', msg: { kind: 'Inc' } }])
    app.dispatch({ kind: 'Inc' })
    expect(seen).toEqual([0, 2]) // the update that preceded the failing view was kept
    expect(errors).toHaveLength(1)
  })

  it('subscriptions / sub-start / sub-teardown / effect are reported with their step', () => {
    const errors: string[] = []
    let phase: 'subs' | 'start' | 'teardown' | 'ok' = 'ok'
    const program = makeProgram({
      subscriptions: () => {
        if (phase === 'subs') throw new Error('subs')
        if (phase === 'ok') return Sub.none
        return Sub.fromSource('s', phase, () => {
          if (phase === 'start') throw new Error('start')
          return () => {
            throw new Error('teardown')
          }
        })
      },
    })
    const app = element({
      program,
      flags: 0,
      onError: (_e, c) => void errors.push(c.step),
    })
    phase = 'subs'
    app.dispatch({ kind: 'Inc' })
    phase = 'start'
    app.dispatch({ kind: 'Inc' })
    phase = 'teardown'
    app.dispatch({ kind: 'Inc' }) // starts fine (params changed from 'start' to 'teardown')
    phase = 'ok'
    app.dispatch({ kind: 'Inc' }) // tears down → throws
    app.dispatch({ kind: 'IncTwice' })
    expect(errors).toEqual(['subscriptions', 'sub-start', 'sub-teardown'])

    const effectErrors: string[] = []
    const app2 = element({
      program: makeProgram({
        update: () => [
          { count: 0, tickMs: null, log: [] },
          Cmd.effect(() => {
            throw new Error('effect')
          }),
        ],
      }),
      flags: 0,
      onError: (_e, c) => void effectErrors.push(c.step),
    })
    app2.dispatch({ kind: 'Inc' })
    expect(effectErrors).toEqual(['effect'])
  })

  it('a failing performed task is routed to onError with step perform', async () => {
    const errors: ErrorContext<Msg>[] = []
    const seen: number[] = []
    const app = element({
      program: makeProgram({ view: (m) => void seen.push(m.count) }),
      flags: 0,
      onError: (_e, c) => void errors.push(c),
    })
    app.dispatch({ kind: 'Fetch', task: 'fail' })
    await flush()
    expect(errors).toEqual([
      { step: 'perform', msg: { kind: 'Fetch', task: 'fail' } },
    ])
    expect(seen).toEqual([0, 0])
  })

  // A program whose 'Inc' returns `cmd` instead of incrementing.
  const onInc = (cmd: CmdType<Msg>): Program<number, Model, Msg> =>
    makeProgram({
      update: (msg, model) =>
        msg.kind === 'Inc' ? [model, cmd] : makeProgram().update(msg, model),
    })

  // Records each reported error as [message, context].
  const recorder = () => {
    const errors: [string, ErrorContext<Msg>][] = []
    const onError = (error: unknown, context: ErrorContext<Msg>) =>
      void errors.push([(error as Error).message, context])
    return { errors, onError }
  }

  it('an attempted task whose toMsg throws is reported with step attempt', async () => {
    const { errors, onError } = recorder()
    const app = element({
      program: onInc(
        Task.attempt((): Msg => {
          throw new Error('toMsg')
        }, Task.succeed(1))
      ),
      flags: 0,
      onError,
    })
    app.dispatch({ kind: 'Inc' })
    await flush()
    expect(errors).toEqual([
      ['toMsg', { step: 'attempt', msg: { kind: 'Inc' } }],
    ])
  })

  it('an attempted task rejecting because caller code threw is reported with step attempt', async () => {
    const { errors, onError } = recorder()
    const toMsg = vi.fn((): Msg => ({ kind: 'Tick' }))
    const app = element({
      program: onInc(
        Task.attempt(
          toMsg,
          Task.map(() => {
            throw new Error('mapper')
          }, Task.succeed(1))
        )
      ),
      flags: 0,
      onError,
    })
    app.dispatch({ kind: 'Inc' })
    await flush()
    expect(errors).toEqual([
      ['mapper', { step: 'attempt', msg: { kind: 'Inc' } }],
    ])
    expect(toMsg).not.toHaveBeenCalled() // a rejection is not delivered as an Err
  })

  it('a performed task rejecting because caller code threw is reported with step perform', async () => {
    const { errors, onError } = recorder()
    const app = element({
      program: onInc(
        Task.perform(
          (): Msg => ({ kind: 'Tick' }),
          Task.map(() => {
            throw new Error('mapper')
          }, Task.succeed(1))
        )
      ),
      flags: 0,
      onError,
    })
    app.dispatch({ kind: 'Inc' })
    await flush()
    expect(errors).toEqual([
      ['mapper', { step: 'perform', msg: { kind: 'Inc' } }],
    ])
  })

  it('without onError, messages queued behind a rethrown failure run on the next dispatch', () => {
    const seen: number[] = []
    const program = makeProgram({
      update: (msg, model) =>
        msg.kind === 'IncTwice'
          ? [
              model,
              Cmd.effect((dispatch) => {
                dispatch({ kind: 'Throw' })
                dispatch({ kind: 'Inc' })
              }),
            ]
          : makeProgram().update(msg, model),
      view: (m) => void seen.push(m.count),
    })
    const app = element({ program, flags: 0 })
    expect(() => app.dispatch({ kind: 'IncTwice' })).toThrow('update exploded')
    expect(seen).toEqual([0, 0]) // the queued Inc has not run
    app.dispatch({ kind: 'Inc' })
    expect(seen).toEqual([0, 0, 1, 2]) // the queued Inc, then the new one
  })

  it('an error thrown by onError leaves dispatch', () => {
    const app = element({
      program: makeProgram(),
      flags: 0,
      onError: () => {
        throw new Error('onError exploded')
      },
    })
    expect(() => app.dispatch({ kind: 'Throw' })).toThrow('onError exploded')
  })
})
