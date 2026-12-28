import { beforeEach, describe, expect, test, vi, type Mock } from "vitest";
import {
  createLogStore,
  logKey,
  toggledValue,
  type LogStore,
} from "@/lib/habits/log-store";

const HABIT = "h1";
const DAY = "2026-12-28";
const KEY = logKey(HABIT, DAY);
const plus = (value: number) => value + 1;
const flush = () => new Promise((resolve) => setTimeout(resolve));

type Request = {
  value: number;
  resolve: () => void;
  reject: (error: Error) => void;
};

let server: number;
/** What the history query has loaded. */
let loaded: number;
let requests: Request[];
let reload: Mock<() => Promise<void>>;
let onError: Mock<() => void>;
let store: LogStore;

const shown = () => store.getPending().get(KEY) ?? loaded;

beforeEach(() => {
  server = 0;
  loaded = 0;
  requests = [];
  reload = vi.fn(async () => {});
  onError = vi.fn();
  store = createLogStore({
    read: () => loaded,
    send: (_habit, _day, value) =>
      new Promise<void>((resolve, reject) => {
        requests.push({
          value,
          resolve: () => {
            server = value;
            resolve();
          },
          reject,
        });
      }),
    write: (_habit, _day, value) => {
      loaded = value;
    },
    reload: () => reload(),
    onError: () => onError(),
  });
});

describe("fast taps", () => {
  test("every tap is on screen at once, one request at a time", async () => {
    for (let i = 1; i <= 10; i++) {
      store.change(HABIT, DAY, plus);
      expect(shown()).toBe(i);
    }
    expect(requests.map((r) => r.value)).toEqual([1]);

    requests[0].resolve();
    await flush();
    // The rest goes in one request with the total.
    expect(requests.map((r) => r.value)).toEqual([1, 10]);
    requests[1].resolve();
    await flush();
    expect(server).toBe(10);
    expect(shown()).toBe(10);
    expect(store.getPending().size).toBe(0);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  test("a tap during the reload is saved too", async () => {
    let finishReload = () => {};
    reload.mockImplementationOnce(
      () => new Promise<void>((resolve) => (finishReload = resolve)),
    );
    store.change(HABIT, DAY, plus);
    requests[0].resolve();
    await flush();
    store.change(HABIT, DAY, plus);
    expect(shown()).toBe(2);
    finishReload();
    await flush();
    requests[1].resolve();
    await flush();
    expect(server).toBe(2);
    expect(shown()).toBe(2);
  });

  test("an old answer of a background reload does not show through", async () => {
    let finishReload = () => {};
    reload.mockImplementationOnce(
      () => new Promise<void>((resolve) => (finishReload = resolve)),
    );
    store.change(HABIT, DAY, plus);
    requests[0].resolve();
    await flush();
    // A refetch that had started before the save lands after it.
    loaded = 0;
    expect(shown()).toBe(1);
    loaded = server;
    finishReload();
    await flush();
    expect(store.getPending().size).toBe(0);
    expect(shown()).toBe(1);
  });

  test("back to the confirmed value while saving sends it again", async () => {
    store.change(HABIT, DAY, plus);
    store.change(HABIT, DAY, () => 0);
    requests[0].resolve();
    await flush();
    expect(requests.map((r) => r.value)).toEqual([1, 0]);
    requests[1].resolve();
    await flush();
    expect(server).toBe(0);
  });

  test("days and habits do not wait for each other", () => {
    store.change(HABIT, DAY, plus);
    store.change(HABIT, "2026-12-27", plus);
    store.change("h2", DAY, plus);
    expect(requests).toHaveLength(3);
  });

  test("no change, no request", () => {
    store.change(HABIT, DAY, () => 0);
    expect(requests).toHaveLength(0);
    expect(store.getPending().size).toBe(0);
  });
});

describe("errors", () => {
  test("the value returns to the last confirmed one", async () => {
    loaded = 3;
    store.change(HABIT, DAY, plus);
    requests[0].resolve();
    await flush();
    expect(shown()).toBe(4);

    store.change(HABIT, DAY, plus);
    store.change(HABIT, DAY, plus);
    expect(shown()).toBe(6);
    requests[1].reject(new Error("offline"));
    await flush();
    expect(shown()).toBe(4);
    expect(onError).toHaveBeenCalledTimes(1);

    // And the next tap starts from it.
    store.change(HABIT, DAY, plus);
    expect(requests.at(-1)?.value).toBe(5);
  });

  test("a failed second request keeps what the first one saved", async () => {
    store.change(HABIT, DAY, plus);
    store.change(HABIT, DAY, plus);
    requests[0].resolve();
    await flush();
    requests[1].reject(new Error("offline"));
    await flush();
    expect(server).toBe(1);
    expect(shown()).toBe(1);
  });

  test("a failed reload is not a failed save", async () => {
    reload.mockRejectedValueOnce(new Error("offline"));
    store.change(HABIT, DAY, plus);
    requests[0].resolve();
    await flush();
    expect(shown()).toBe(1);
    expect(onError).not.toHaveBeenCalled();
  });
});

describe("check button", () => {
  test("fills the goal in, a completed day is cleared", () => {
    expect(toggledValue(0, 1)).toBe(1);
    expect(toggledValue(1, 1)).toBe(0);
    expect(toggledValue(4, 10)).toBe(10);
    expect(toggledValue(12, 10)).toBe(0);
  });

  test("4 of 10 → done → undo → 4", async () => {
    loaded = server = 4;
    const previous = store.change(HABIT, DAY, (v) => toggledValue(v, 10));
    expect(shown()).toBe(10);
    requests[0].resolve();
    await flush();
    expect(server).toBe(10);

    store.change(HABIT, DAY, () => previous);
    expect(shown()).toBe(4);
    requests[1].resolve();
    await flush();
    expect(server).toBe(4);
    expect(shown()).toBe(4);
  });

  test("undo before the first request has finished", async () => {
    loaded = server = 4;
    const previous = store.change(HABIT, DAY, (v) => toggledValue(v, 10));
    store.change(HABIT, DAY, () => previous);
    requests[0].resolve();
    await flush();
    requests[1].resolve();
    await flush();
    expect(server).toBe(4);
  });
});
