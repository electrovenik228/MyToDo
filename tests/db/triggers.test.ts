import { afterAll, beforeAll, describe, expect, test } from "vitest";
import {
  adminClient,
  createUser,
  deleteUser,
  fillAllTables,
  must,
  type TestUser,
} from "./helpers";

const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";
const CHECK_VIOLATION = "23514";

let user: TestUser;

beforeAll(async () => {
  user = await createUser();
});

afterAll(async () => {
  await deleteUser(user);
});

describe("new user", () => {
  test("gets a profile with defaults", async () => {
    const profile = await must(
      user.client.from("profiles").select("*").single(),
    );
    expect(profile).toMatchObject({
      user_id: user.id,
      timezone: "Asia/Bishkek",
      morning_time: "09:30:00",
      midday_time: "14:00:00",
      evening_time: "22:30:00",
    });
  });

  test("gets the default categories", async () => {
    const rows = await must(
      user.client.from("categories").select("kind, name"),
    );
    const names = (kind: string) =>
      rows
        .filter((row) => row.kind === kind)
        .map((row) => row.name)
        .sort();
    expect(names("income")).toEqual(
      ["Клиентские проекты", "Свои продукты", "Зарплата", "Прочее"].sort(),
    );
    expect(names("expense")).toEqual(
      [
        "Еда",
        "Транспорт",
        "Подписки и сервисы ИИ",
        "Техника",
        "Учёба",
        "Спорт",
        "Зарплаты команде",
        "Прочее",
      ].sort(),
    );
  });
});

describe("projects", () => {
  test("creation and status changes are logged, other edits are not", async () => {
    const { client } = user;
    const { id } = await must(
      client
        .from("projects")
        .insert({ title: "Журнал", status: "in_progress" })
        .select("id")
        .single(),
    );
    await must(
      client
        .from("projects")
        .update({ title: "Новое имя" })
        .eq("id", id)
        .select(),
    );
    await must(
      client.from("projects").update({ status: "done" }).eq("id", id).select(),
    );
    const log = await must(
      client
        .from("project_status_log")
        .select("from_status, to_status")
        .eq("project_id", id)
        .order("changed_at"),
    );
    expect(log).toEqual([
      { from_status: null, to_status: "in_progress" },
      { from_status: "in_progress", to_status: "done" },
    ]);
  });

  test("updated_at moves on every edit", async () => {
    const { client } = user;
    const before = await must(
      client
        .from("projects")
        .insert({ title: "Время" })
        .select("id, updated_at")
        .single(),
    );
    const after = await must(
      client
        .from("projects")
        .update({ title: "Время 2" })
        .eq("id", before.id)
        .select("updated_at")
        .single(),
    );
    expect(Date.parse(after.updated_at)).toBeGreaterThan(
      Date.parse(before.updated_at),
    );
  });
});

describe("debts", () => {
  async function createDebt(amount: number) {
    const { id } = await must(
      user.client
        .from("debts")
        .insert({
          direction: "owed_to_me",
          counterparty: "Асан",
          amount,
          opened_on: "2026-12-01",
        })
        .select("id")
        .single(),
    );
    return id;
  }
  const pay = (debt_id: string, amount: number) =>
    user.client
      .from("debt_payments")
      .insert({ debt_id, amount, paid_on: "2026-12-05" })
      .select("id")
      .single();
  const getDebt = (id: string) =>
    must(
      user.client
        .from("debts_with_balance")
        .select("status, paid, balance")
        .eq("id", id)
        .single(),
    );

  test("50 000 closes after 20 000 + 30 000", async () => {
    const id = await createDebt(50_000);
    await must(pay(id, 20_000));
    expect(await getDebt(id)).toEqual({
      status: "open",
      paid: 20_000,
      balance: 30_000,
    });
    await must(pay(id, 30_000));
    expect(await getDebt(id)).toEqual({
      status: "closed",
      paid: 50_000,
      balance: 0,
    });
  });

  test("overpayment is rejected and changes nothing", async () => {
    const id = await createDebt(1000);
    await must(pay(id, 900));
    const { error } = await pay(id, 101);
    expect(error).toMatchObject({
      code: CHECK_VIOLATION,
      message: "debt_overpaid",
    });
    expect(await getDebt(id)).toEqual({
      status: "open",
      paid: 900,
      balance: 100,
    });
  });

  test("several payments in one request cannot overpay", async () => {
    const id = await createDebt(1000);
    const { error } = await user.client.from("debt_payments").insert([
      { debt_id: id, amount: 600, paid_on: "2026-12-05" },
      { debt_id: id, amount: 600, paid_on: "2026-12-05" },
    ]);
    expect(error?.message).toBe("debt_overpaid");
    expect((await getDebt(id)).paid).toBe(0);
  });

  test("parallel payments cannot overpay", async () => {
    const id = await createDebt(1000);
    const results = await Promise.all(
      Array.from({ length: 8 }, () => pay(id, 600)),
    );
    expect(results.filter(({ error }) => !error)).toHaveLength(1);
    expect((await getDebt(id)).paid).toBe(600);
  });

  test("reducing or deleting a payment reopens the debt", async () => {
    const id = await createDebt(1000);
    const payment = await must(pay(id, 1000));
    await must(
      user.client
        .from("debt_payments")
        .update({ amount: 400 })
        .eq("id", payment.id)
        .select(),
    );
    expect(await getDebt(id)).toEqual({
      status: "open",
      paid: 400,
      balance: 600,
    });
    await must(
      user.client.from("debt_payments").delete().eq("id", payment.id).select(),
    );
    expect((await getDebt(id)).balance).toBe(1000);
  });

  test("moving a payment recalculates both debts", async () => {
    const [from, to] = [await createDebt(1000), await createDebt(1000)];
    const payment = await must(pay(from, 1000));
    await must(
      user.client
        .from("debt_payments")
        .update({ debt_id: to })
        .eq("id", payment.id)
        .select(),
    );
    expect((await getDebt(from)).status).toBe("open");
    expect((await getDebt(to)).status).toBe("closed");
  });

  test("the amount cannot drop below what is paid", async () => {
    const id = await createDebt(1000);
    await must(pay(id, 500));
    const { error } = await user.client
      .from("debts")
      .update({ amount: 499 })
      .eq("id", id);
    expect(error?.message).toBe("debt_overpaid");
  });

  test("status sent by the client is ignored", async () => {
    const id = await createDebt(1000);
    await must(
      user.client
        .from("debts")
        .update({ status: "closed" })
        .eq("id", id)
        .select(),
    );
    expect((await getDebt(id)).status).toBe("open");
  });
});

describe("links between tables", () => {
  test("deletes follow the rules of the spec", async () => {
    const owner = await createUser();
    const { client } = owner;
    const ids = await fillAllTables(owner);

    const category = await client
      .from("categories")
      .delete()
      .eq("id", ids.categories);
    expect(category.error?.code).toBe(FOREIGN_KEY_VIOLATION);

    await must(
      client.from("projects").delete().eq("id", ids.projects).select(),
    );
    const task = await must(
      client.from("tasks").select("project_id").eq("id", ids.tasks).single(),
    );
    expect(task.project_id).toBeNull();
    const transaction = await must(
      client
        .from("transactions")
        .select("project_id, user_id")
        .eq("id", ids.transactions)
        .single(),
    );
    expect(transaction).toEqual({ project_id: null, user_id: owner.id });
    expect(await must(client.from("project_commits").select("id"))).toEqual([]);
    expect(await must(client.from("project_status_log").select("id"))).toEqual(
      [],
    );

    await must(
      client
        .from("debt_payments")
        .delete()
        .eq("id", ids.debt_payments)
        .select(),
    );
    expect(await must(client.from("transactions").select("id"))).toEqual([]);
    await deleteUser(owner);
  });

  test("an expense cannot use an income category", async () => {
    const { id: category_id } = await must(
      user.client
        .from("categories")
        .select("id")
        .eq("kind", "income")
        .limit(1)
        .single(),
    );
    const transaction = await user.client.from("transactions").insert({
      kind: "expense",
      amount: 1,
      category_id,
      occurred_on: "2026-12-01",
    });
    expect(transaction.error?.code).toBe(FOREIGN_KEY_VIOLATION);
    const budget = await user.client
      .from("budgets")
      .insert({ category_id, month: "2026-12-01", limit_amount: 1 });
    expect(budget.error?.code).toBe(FOREIGN_KEY_VIOLATION);
  });
});

test("the same digest cannot be logged twice", async () => {
  const digest = {
    user_id: user.id,
    kind: "evening",
    channel: "telegram",
    scheduled_for: "2026-12-01T16:30:00Z",
  } as const;
  const admin = adminClient();
  await must(admin.from("notification_log").insert(digest).select());
  const { error } = await admin.from("notification_log").insert(digest);
  expect(error?.code).toBe(UNIQUE_VIOLATION);
});
