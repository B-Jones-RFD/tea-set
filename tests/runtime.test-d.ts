import { describe, it, expectTypeOf } from 'vitest'
import { element } from '../src/runtime.js'
import type { Dispatch, ErrorContext, Program, Running } from '../src/types.js'

type Model = { count: number }
type Msg = { kind: 'Inc' } | { kind: 'Set'; value: number }

declare const program: Program<number, Model, Msg>
declare const noFlags: Program<void, Model, Msg>

describe('element', () => {
  it('infers Msg from the program and returns Running<Msg>', () => {
    expectTypeOf(element({ program, flags: 1 })).toEqualTypeOf<Running<Msg>>()
  })

  it('accepts a program without flags', () => {
    expectTypeOf(element({ program: noFlags })).toEqualTypeOf<Running<Msg>>()
  })

  it('types flags from the program', () => {
    // @ts-expect-error the program's init takes a number, not a string
    element({ program, flags: 'seven' })
  })

  it('gives dispatch the program message type', () => {
    const app = element({ program, flags: 1 })
    expectTypeOf(app.dispatch).toEqualTypeOf<Dispatch<Msg>>()
    app.dispatch({ kind: 'Set', value: 2 })
    // @ts-expect-error 'Nope' is not a Msg
    app.dispatch({ kind: 'Nope' })
    // @ts-expect-error a Set message needs its value
    app.dispatch({ kind: 'Set' })
  })

  it('types the onError context as ErrorContext<Msg>', () => {
    element({
      program,
      flags: 1,
      onError: (error, context) => {
        expectTypeOf(error).toEqualTypeOf<unknown>()
        expectTypeOf(context).toEqualTypeOf<ErrorContext<Msg>>()
        expectTypeOf(context.msg).toEqualTypeOf<Msg | undefined>()
      },
    })
  })
})
