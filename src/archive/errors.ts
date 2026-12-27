/** An error with a next step, not just a cause. */
export class ArchiveError extends Error {
  readonly nextStep: string
  constructor(message: string, nextStep: string) {
    super(message)
    this.name = 'ArchiveError'
    this.nextStep = nextStep
  }
}

export interface ReadableError { message: string; nextStep: string }

/** Anything thrown while opening an archive, as something worth reading. */
export function describeError(cause: unknown): ReadableError {
  if (cause instanceof ArchiveError) return { message: cause.message, nextStep: cause.nextStep }
  return {
    message: (cause as Error)?.message || 'The archive could not be read.',
    nextStep: 'Check that this is an unmodified X export, then try again.',
  }
}
