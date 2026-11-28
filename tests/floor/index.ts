/**
 * Type-checks the built package as a caller on the oldest supported TypeScript
 * would see it (pnpm run check:types-floor, after pnpm run build). Use every
 * export at least once, so each published declaration is checked.
 */
import {
  Cmd,
  CmdError,
  Err,
  External,
  Failure,
  Internal,
  Just,
  Loading,
  Maybe,
  NotAsked,
  Nothing,
  Ok,
  RemoteData,
  Result,
  Sub,
  Success,
  Task,
  assertNever,
  delegate,
  element,
  flattenCmd,
  flattenSubs,
  raise,
  runCmd,
  translate,
  updateChild,
} from '@b-jones-rfd/tea-set'
import type {
  ChildMsg,
  CmdLeaf,
  Dispatch,
  ElementOptions,
  ErrorContext,
  ErrorStep,
  Program,
  Running,
  RunCmdOptions,
  SubSource,
  Teardown,
  Translator,
  UpdateChildOptions,
} from '@b-jones-rfd/tea-set'

// Maybe
const port: number = Maybe.withDefault(
  3000,
  Maybe.andThen(
    (n: number) => (n > 0 ? Just(n) : Nothing),
    Maybe.map(Number, Maybe.fromNullable<string>('8080'))
  )
)
const sum: Maybe<number> = Maybe.map2(
  (a: number, b: number) => a + b,
  Just(1),
  Just(2)
)
const nullable: number | null = Maybe.toNullable(sum)
const maybeFlags: boolean = Maybe.isJust(sum) && !Maybe.isNothing(sum)

// Result
const parsed: Result<string, number> = Result.andThen(
  (n: number) => (n > 0 ? Ok(n) : Err('not positive')),
  Result.mapError(
    (e: string) => e.toUpperCase(),
    Result.map((n: number) => n * 2, Ok(port))
  )
)
const fromMaybe: Result<string, number> = Result.fromMaybe(
  'missing',
  Result.toMaybe(parsed)
)
const resultValue: number = Result.withDefault(0, fromMaybe)
const resultFlags: boolean = Result.isOk(parsed) || Result.isErr(parsed)

// RemoteData
const states: RemoteData<string, number>[] = [
  NotAsked,
  Loading,
  Failure('boom'),
  Success(1),
]
const remote: RemoteData<number, string> = RemoteData.mapError(
  (e: string) => e.length,
  RemoteData.map((n: number) => String(n), RemoteData.fromResult(parsed))
)
const remoteValue: string = RemoteData.withDefault('none', remote)
const remoteMaybe: Maybe<string> = RemoteData.toMaybe(remote)
const remoteFlags: boolean =
  RemoteData.isSuccess(remote) || RemoteData.isLoading(remote)

// Task
const fetched: Task<string, number> = Task.fromPromise(
  async (signal: AbortSignal) => (signal.aborted ? 0 : 1),
  (error: unknown) => String(error)
)
const combined: Task<string, number[]> = Task.sequence([
  Task.map2((a: number, b: number) => a + b, fetched, Task.succeed(2)),
  Task.andThen(
    (n: number) => (n > 0 ? Task.succeed(n) : Task.fail('zero')),
    fetched
  ),
  Task.mapError(
    (e: string) => e,
    Task.map((n: number) => n, fetched)
  ),
])

// A program
type Model = { readonly count: number }
type Msg =
  | { readonly kind: 'Added'; readonly by: number }
  | { readonly kind: 'Loaded'; readonly result: Result<string, number[]> }
  | { readonly kind: 'Ticked' }

const ticks: SubSource<Msg> | undefined = flattenSubs(
  Sub.batch(
    Sub.none,
    Sub.fromSource(
      'time/every',
      { ms: 1000 },
      (params: { ms: number }, dispatch: Dispatch<Msg>) => {
        const id = setInterval(() => dispatch({ kind: 'Ticked' }), params.ms)
        const teardown: Teardown = () => clearInterval(id)
        return teardown
      }
    )
  )
)[0]

const program: Program<number, Model, Msg> = {
  init: (start: number) => [
    { count: start },
    Cmd.batch(
      Task.attempt(
        (result: Result<string, number[]>): Msg => ({ kind: 'Loaded', result }),
        combined
      ),
      Task.perform(
        (by: number): Msg => ({ kind: 'Added', by }),
        Task.succeed(1)
      )
    ),
  ],
  update: (msg: Msg, model: Model): [Model, Cmd<Msg>] => {
    switch (msg.kind) {
      case 'Added':
        return [{ count: model.count + msg.by }, Cmd.none]
      case 'Loaded':
        return [
          model,
          Cmd.effect((dispatch: Dispatch<Msg>) =>
            dispatch({ kind: 'Added', by: 0 })
          ),
        ]
      case 'Ticked':
        return [model, Cmd.map((m: Msg) => m, Cmd.none)]
      default:
        return assertNever(msg)
    }
  },
  subscriptions: () => (ticks ? ticks : Sub.none),
  view: () => undefined,
}

const step: ErrorStep = 'update'
const onError = (error: unknown, context: ErrorContext<Msg>): void => {
  void [error, context.step, context.msg, step]
}
const options: ElementOptions<number, Model, Msg> = {
  program,
  flags: 0,
  onError,
}
const running: Running<Msg> = element(options)
running.dispatch({ kind: 'Added', by: 1 })
running.stop()

// Parent / child composition
type ChildModel = { readonly text: string }
type ChildInternal = { readonly kind: 'Typed'; readonly text: string }
type ChildEvent = { readonly kind: 'Submitted'; readonly text: string }
type ParentModel = { readonly child: ChildModel }
type ParentMsg =
  | {
      readonly kind: 'Child'
      readonly msg: ChildMsg<ChildInternal, ChildEvent>
    }
  | { readonly kind: 'Searched'; readonly text: string }

const childUpdate = (
  msg: ChildMsg<ChildInternal, ChildEvent>,
  model: ChildModel
): [ChildModel, Cmd<ChildMsg<ChildInternal, ChildEvent>>] =>
  msg.kind === 'Internal'
    ? [
        { text: msg.msg.text },
        raise<ChildInternal, ChildEvent>({
          kind: 'Submitted',
          text: msg.msg.text,
        }),
      ]
    : [model, Cmd.none]

const translator: Translator<ChildInternal, ChildEvent, ParentMsg> = {
  onInternal: (msg: ChildInternal) => ({ kind: 'Child', msg: Internal(msg) }),
  onExternal: (msg: ChildEvent) => ({ kind: 'Searched', text: msg.text }),
}
const toParent: (msg: ChildMsg<ChildInternal, ChildEvent>) => ParentMsg =
  translate(translator)
const childOptions: UpdateChildOptions<
  ParentModel,
  ParentMsg,
  ChildModel,
  ChildInternal,
  ChildEvent
> = {
  get: (parent: ParentModel) => parent.child,
  set: (parent: ParentModel, child: ChildModel) => ({ ...parent, child }),
  translator,
  update: childUpdate,
}
const parentStep: (
  msg: ChildMsg<ChildInternal, ChildEvent>,
  parent: ParentModel
) => [ParentModel, Cmd<ParentMsg>] = updateChild(childOptions)
const delegated: [ChildModel, Cmd<ParentMsg>] = delegate(
  toParent,
  childUpdate(External({ kind: 'Submitted', text: 'x' }), { text: '' })
)

// Testing helpers
const leaves: CmdLeaf<Msg>[] = flattenCmd(program.init(0)[1])
const runOptions: RunCmdOptions<Msg> = { signal: new AbortController().signal }
const dispatched: Promise<Msg[]> = runCmd(program.init(0)[1], runOptions)
const cmdError: CmdError = new CmdError('effect', new Error('boom'))
const cmdErrorStep: ErrorStep = cmdError.step

export const used = [
  nullable,
  maybeFlags,
  resultValue,
  resultFlags,
  states,
  remoteValue,
  remoteMaybe,
  remoteFlags,
  parentStep,
  delegated,
  leaves,
  dispatched,
  cmdErrorStep,
]
