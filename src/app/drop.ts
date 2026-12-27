/**
 * What was dropped: a folder handle, or a file.
 *
 * A DataTransfer is only readable while the drop event is being dispatched.
 * After the first await its `files` and `items` are empty, so everything has
 * to be taken from it up front. Reading `files` after asking for a handle is
 * how a dropped ZIP used to vanish without a word in Chrome.
 */

export type Dropped =
  | { kind: 'directory'; handle: FileSystemDirectoryHandle }
  | { kind: 'file'; file: File }

type HandleItem = DataTransferItem & {
  getAsFileSystemHandle?: () => Promise<FileSystemHandle | null>
}

export async function readDrop(transfer: DataTransfer): Promise<Dropped | null> {
  const file = transfer.files[0]
  const pending = Array.from(transfer.items as Iterable<HandleItem>)
    .map((item) => item.getAsFileSystemHandle?.().catch(() => null))

  for (const handle of await Promise.all(pending)) {
    if (handle?.kind === 'directory') {
      return { kind: 'directory', handle: handle as FileSystemDirectoryHandle }
    }
  }
  return file ? { kind: 'file', file } : null
}
