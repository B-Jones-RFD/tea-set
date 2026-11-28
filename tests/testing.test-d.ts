import { describe, it, expectTypeOf } from 'vitest'
import { flattenCmd, runCmd, CmdError } from '../src/testing.js'
import type { RunCmdOptions } from '../src/testing.js'
import type { Cmd } from '../src/cmd.js'
import type { CmdLeaf, Dispatch, ErrorStep } from '../src/types.js'

type Msg = { kind: 'N'; n: number } | { kind: 'S'; s: string }

declare const cmd: Cmd<Msg>

describe('flattenCmd', () => {
  it('returns the leaves of the same Msg', () => {
    expectTypeOf(flattenCmd(cmd)).toEqualTypeOf<CmdLeaf<Msg>[]>()
  })

  it('rejects a value that is not a Cmd', () => {
    // @ts-expect-error a string is not a Cmd
    flattenCmd('not a cmd')
  })
})

describe('runCmd', () => {
  it('resolves with the Msg array', () => {
    expectTypeOf(runCmd(cmd)).toEqualTypeOf<Promise<Msg[]>>()
  })

  it('takes options whose dispatch is a Dispatch of the same Msg', () => {
    type Options = NonNullable<Parameters<typeof runCmd<Msg>>[1]>
    expectTypeOf<Options>().toEqualTypeOf<RunCmdOptions<Msg>>()
    expectTypeOf<NonNullable<Options['dispatch']>>().toEqualTypeOf<
      Dispatch<Msg>
    >()
  })

  it('rejects a dispatch for a different Msg', () => {
    // @ts-expect-error a Msg is not a number
    void runCmd<Msg>(cmd, { dispatch: (n: number) => void n })
  })
})

describe('CmdError', () => {
  it('is an Error whose step is an ErrorStep', () => {
    const error = new CmdError('effect', new Error('boom'))
    expectTypeOf(error).toExtend<Error>()
    expectTypeOf(error.step).toEqualTypeOf<ErrorStep>()
  })

  it('rejects a step that is not an ErrorStep', () => {
    // @ts-expect-error 'nope' is not an ErrorStep
    new CmdError('nope', null)
  })
})
