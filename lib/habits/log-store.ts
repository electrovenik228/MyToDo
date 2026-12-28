/** What the check button and its undo do, and a queue that saves fast taps safely. */

/**
 * The check button: below the goal it fills the goal in, a completed day is cleared.
 * The previous value is kept by the caller for «Отменить».
 */
export const toggledValue = (value: number, target: number): number =>
  value >= target ? 0 : target;

export type LogKey = `${string}:${string}`;
export const logKey = (habitId: string, day: string): LogKey =>
  `${habitId}:${day}`;

/** Values on screen that the loaded history does not have yet. */
export type PendingLogs = ReadonlyMap<LogKey, number>;
export const NO_PENDING: PendingLogs = new Map();

type Entry = {
  habitId: string;
  day: string;
  /** The last value the server has confirmed. */
  confirmed: number;
  desired: number;
  /** A request, or the reload after it, is running. */
  running: boolean;
};

type Options = {
  /** The value in the loaded history. */
  read: (habitId: string, day: string) => number;
  /** Saves the total of the day, so sending it twice changes nothing. */
  send: (habitId: string, day: string, value: number) => Promise<void>;
  /** Writes a confirmed value to the loaded history. */
  write: (habitId: string, day: string, value: number) => void;
  reload: () => Promise<void>;
  /** The screen is already back at the confirmed value. */
  onError: () => void;
};

/**
 * Each habit and day has at most one request in flight; the next one carries the
 * latest total. Pending values lie over the loaded history until a reload that
 * started after the save, so a background refetch cannot bring an old value back.
 */
export function createLogStore({
  read,
  send,
  write,
  reload,
  onError,
}: Options) {
  const entries = new Map<LogKey, Entry>();
  const listeners = new Set<() => void>();
  let pending = NO_PENDING;

  function publish() {
    pending = new Map(
      [...entries].map(([key, entry]) => [key, entry.desired] as const),
    );
    for (const listener of listeners) listener();
  }

  async function run(key: LogKey, entry: Entry) {
    entry.running = true;
    const { habitId, day } = entry;
    let saved = false;
    for (;;) {
      if (entry.desired !== entry.confirmed) {
        const value = entry.desired;
        try {
          await send(habitId, day, value);
        } catch {
          // Taps made meanwhile go back too: the toast asks to try again.
          entries.delete(key);
          publish();
          onError();
          return;
        }
        entry.confirmed = value;
        write(habitId, day, value);
        saved = true;
        continue;
      }
      if (!saved) break;
      saved = false;
      // A failed reload is not a failed save: the value is already in the history.
      await reload().catch(() => undefined);
      // Tapped again during the reload: save that as well.
    }
    entries.delete(key);
    publish();
  }

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getPending: () => pending,
    /** Changes the value on screen at once. Returns the value it replaced. */
    change(
      habitId: string,
      day: string,
      update: (value: number) => number,
    ): number {
      const key = logKey(habitId, day);
      let entry = entries.get(key);
      const previous = entry ? entry.desired : read(habitId, day);
      const next = update(previous);
      if (next === previous) return previous;
      if (!entry) {
        entry = {
          habitId,
          day,
          confirmed: previous,
          desired: next,
          running: false,
        };
        entries.set(key, entry);
      }
      entry.desired = next;
      publish();
      if (!entry.running) void run(key, entry);
      return previous;
    },
  };
}
export type LogStore = ReturnType<typeof createLogStore>;
