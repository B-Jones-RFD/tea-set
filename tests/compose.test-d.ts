import { describe, it, expectTypeOf } from 'vitest'
import {
  Internal,
  External,
  raise,
  translate,
  delegate,
  updateChild,
} from '../src/compose.js'
import { Cmd } from '../src/cmd.js'
import type { ChildMsg, Cmd as CmdType, Translator } from '../src/types.js'

type CounterModel = { count: number }
type CounterInternal = { kind: 'Increment' } | { kind: 'Reset' }
type CounterExternal = { kind: 'LimitReached'; count: number }
type CounterMsg = ChildMsg<CounterInternal, CounterExternal>

type ParentModel = { counter: CounterModel; alerts: string[] }
type ParentMsg =
  { kind: 'CounterMsg'; msg: CounterMsg } | { kind: 'Alert'; text: string }

declare const internal: CounterInternal
declare const external: CounterExternal
declare const counterUpdate: (
  msg: CounterMsg,
  model: CounterModel
) => [CounterModel, CmdType<CounterMsg>]

const translator: Translator<CounterInternal, CounterExternal, ParentMsg> = {
  onInternal: (msg) => ({ kind: 'CounterMsg', msg: Internal(msg) }),
  onExternal: (ev) => ({ kind: 'Alert', text: String(ev.count) }),
}

describe('Internal / External', () => {
  it('Internal(x) is ChildMsg<I, never> and fits any ChildMsg<I, X>', () => {
    expectTypeOf(Internal(internal)).toEqualTypeOf<
      ChildMsg<CounterInternal, never>
    >()
    expectTypeOf(Internal(internal)).toExtend<CounterMsg>()
  })

  it('External(x) is ChildMsg<never, X> and fits any ChildMsg<I, X>', () => {
    expectTypeOf(External(external)).toEqualTypeOf<
      ChildMsg<never, CounterExternal>
    >()
    expectTypeOf(External(external)).toExtend<CounterMsg>()
  })
})

describe('raise', () => {
  it('is a Cmd of the full ChildMsg', () => {
    expectTypeOf(
      raise<CounterInternal, CounterExternal>(external)
    ).toEqualTypeOf<CmdType<CounterMsg>>()
  })

  it('rejects an event that is not the External type', () => {
    // @ts-expect-error 'Nope' is not a CounterExternal
    raise<CounterInternal, CounterExternal>({ kind: 'Nope' })
  })
})

describe('translate', () => {
  it('turns a Translator<I, X, P> into ChildMsg<I, X> => P', () => {
    expectTypeOf(translate(translator)).toEqualTypeOf<
      (msg: ChildMsg<CounterInternal, CounterExternal>) => ParentMsg
    >()
  })

  it('rejects a message from another child', () => {
    const toParent = translate(translator)
    // @ts-expect-error a string is not a CounterInternal
    toParent(Internal('other'))
  })
})

describe('delegate', () => {
  it('keeps the model type and relabels the Cmd', () => {
    const step: readonly [CounterModel, CmdType<CounterMsg>] = [
      { count: 0 },
      Cmd.none,
    ]
    expectTypeOf(delegate(translate(translator), step)).toEqualTypeOf<
      [CounterModel, CmdType<ParentMsg>]
    >()
  })
})

describe('updateChild', () => {
  it('infers every type argument from its options', () => {
    const counter = updateChild({
      get: (parent: ParentModel) => parent.counter,
      set: (parent, child) => ({ ...parent, counter: child }),
      translator,
      update: counterUpdate,
    })
    expectTypeOf(counter).toEqualTypeOf<
      (
        msg: ChildMsg<CounterInternal, CounterExternal>,
        parent: ParentModel
      ) => [ParentModel, CmdType<ParentMsg>]
    >()
  })
})
