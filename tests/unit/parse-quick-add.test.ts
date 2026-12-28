import { describe, expect, test } from "vitest";
import { matchProject, parseQuickAdd } from "@/lib/parse-quick-add";

// Monday 14 December 2026, 10:00 in Bishkek.
const now = new Date("2026-12-14T04:00:00Z");
const projects = [
  { id: "site", title: "Site" },
  { id: "shop", title: "Интернет-магазин" },
  { id: "eng", title: "Английский" },
  { id: "sitemap", title: "Sitemap tool" },
  { id: "yolka", title: "Ёлка" },
];
const parse = (input: string, at: Date = now) =>
  parseQuickAdd(input, { projects, now: at });

describe("the example from SPEC", () => {
  test("«Созвон с клиентом завтра 14:00 #site !1»", () => {
    expect(parse("Созвон с клиентом завтра 14:00 #site !1")).toEqual({
      title: "Созвон с клиентом",
      dueDate: "2026-12-15",
      dueTime: "14:00",
      priority: 1,
      project: { id: "site", title: "Site" },
      unknownProject: null,
    });
  });
});

describe("relative days", () => {
  test.each([
    ["сегодня", "2026-12-14"],
    ["завтра", "2026-12-15"],
    ["послезавтра", "2026-12-16"],
    ["Завтра", "2026-12-15"],
  ])("%s", (word, day) => {
    expect(parse(`Купить хлеб ${word}`)).toMatchObject({
      title: "Купить хлеб",
      dueDate: day,
    });
  });

  test("the word can stand first", () => {
    expect(parse("завтра позвонить маме")).toMatchObject({
      title: "позвонить маме",
      dueDate: "2026-12-15",
    });
  });

  test("tomorrow crosses into the next year", () => {
    const newYearsEve = new Date("2026-12-31T06:00:00Z");
    expect(parse("Салат завтра", newYearsEve).dueDate).toBe("2027-01-01");
  });
});

describe("weekdays", () => {
  test.each([
    ["в пятницу", "2026-12-18"],
    ["пт", "2026-12-18"],
    ["пятница", "2026-12-18"],
    ["во вторник", "2026-12-15"],
    ["в среду", "2026-12-16"],
    ["сб", "2026-12-19"],
    ["в воскресенье", "2026-12-20"],
  ])("%s", (words, day) => {
    expect(parse(`Отчёт ${words}`)).toMatchObject({
      title: "Отчёт",
      dueDate: day,
    });
  });

  test("today's weekday means today", () => {
    expect(parse("Планёрка в понедельник").dueDate).toBe("2026-12-14");
    expect(parse("Планёрка пн").dueDate).toBe("2026-12-14");
  });

  test("an accusative form without «в» stays in the title", () => {
    expect(parse("Настроить среду разработки")).toMatchObject({
      title: "Настроить среду разработки",
      dueDate: null,
    });
  });

  test("«в» before an ordinary word stays in the title", () => {
    expect(parse("Сходить в магазин")).toMatchObject({
      title: "Сходить в магазин",
      dueDate: null,
      dueTime: null,
    });
  });
});

describe("dates", () => {
  test("15.12 is this year when still ahead", () => {
    expect(parse("Оплатить 15.12")).toMatchObject({
      title: "Оплатить",
      dueDate: "2026-12-15",
    });
  });

  test("a day that has passed means next year", () => {
    expect(parse("Налоги 10.01").dueDate).toBe("2027-01-10");
  });

  test("today's date is today", () => {
    expect(parse("Сдать 14.12").dueDate).toBe("2026-12-14");
  });

  test("with the year it is exactly that day, even in the past", () => {
    expect(parse("Сверка 15.12.2026").dueDate).toBe("2026-12-15");
    expect(parse("Сверка 01.03.2026").dueDate).toBe("2026-03-01");
  });

  test("single digits work", () => {
    expect(parse("Встреча 5.1").dueDate).toBe("2027-01-05");
  });

  test("an impossible date stays in the title", () => {
    expect(parse("Отчёт 31.02")).toMatchObject({
      title: "Отчёт 31.02",
      dueDate: null,
    });
    expect(parse("Отчёт 32.12.2026").dueDate).toBeNull();
  });

  test("29.02 goes to the next leap year within reach", () => {
    // 2027 is common, 2028 too far: from December 2027 the nearest is 2028.
    const dec2027 = new Date("2027-12-01T06:00:00Z");
    expect(parse("Високосный 29.02", dec2027).dueDate).toBe("2028-02-29");
    expect(parse("Високосный 29.02").dueDate).toBeNull();
  });
});

describe("time", () => {
  test.each([
    ["14:00", "14:00"],
    ["9:30", "09:30"],
    ["в 14", "14:00"],
    ["в 9", "09:00"],
    ["в 9:30", "09:30"],
    ["0:00", "00:00"],
    ["23:59", "23:59"],
  ])("%s", (words, time) => {
    expect(parse(`Звонок завтра ${words}`)).toMatchObject({
      title: "Звонок",
      dueDate: "2026-12-15",
      dueTime: time,
    });
  });

  test("a time without a date means today", () => {
    expect(parse("Обед в 13")).toMatchObject({
      title: "Обед",
      dueDate: "2026-12-14",
      dueTime: "13:00",
    });
  });

  test("an impossible time stays in the title", () => {
    expect(parse("Код 25:00")).toMatchObject({
      title: "Код 25:00",
      dueTime: null,
    });
    expect(parse("Пробежка в 24").dueTime).toBeNull();
  });
});

describe("priority", () => {
  test.each([1, 2, 3, 4])("!%i", (priority) => {
    expect(parse(`Важное !${priority}`)).toMatchObject({
      title: "Важное",
      priority,
    });
  });

  test("none given is null, !5 stays in the title", () => {
    expect(parse("Задача").priority).toBeNull();
    expect(parse("Задача !5")).toMatchObject({
      title: "Задача !5",
      priority: null,
    });
  });
});

describe("projects", () => {
  test("case does not matter", () => {
    expect(parse("Деплой #SITE").project?.id).toBe("site");
  });

  test("the same title wins over a longer one", () => {
    // «Site» and «Sitemap tool» both start with «site».
    expect(matchProject("site", projects)?.id).toBe("site");
    expect(matchProject("sitem", projects)?.id).toBe("sitemap");
  });

  test("a start of the title is enough", () => {
    expect(parse("Слова #англ").project?.id).toBe("eng");
  });

  test("spaces and dashes are ignored", () => {
    expect(parse("Склад #интернетмагазин").project?.id).toBe("shop");
    expect(parse("Склад #Интернет-Магазин").project?.id).toBe("shop");
  });

  test("a part in the middle matches too", () => {
    expect(parse("Фото #магазин").project?.id).toBe("shop");
  });

  test("ё and е are the same", () => {
    expect(parse("Купить #елка").project?.id).toBe("yolka");
  });

  test("an unknown project stays in the title and is reported", () => {
    expect(parse("Идея #космос")).toMatchObject({
      title: "Идея #космос",
      project: null,
      unknownProject: "космос",
    });
  });

  test("a lone # is just text", () => {
    expect(parse("Номер # 5")).toMatchObject({
      title: "Номер # 5",
      unknownProject: null,
    });
  });
});

describe("everything together", () => {
  test("order does not matter", () => {
    expect(parse("!2 #англ в пятницу в 19 Урок")).toEqual({
      title: "Урок",
      dueDate: "2026-12-18",
      dueTime: "19:00",
      priority: 2,
      project: { id: "eng", title: "Английский" },
      unknownProject: null,
    });
  });

  test("the first date wins, the second stays in the title", () => {
    expect(parse("Перенести завтра на пт")).toMatchObject({
      title: "Перенести на пт",
      dueDate: "2026-12-15",
    });
  });

  test("extra spaces are removed", () => {
    expect(parse("   Купить   молоко   завтра  ").title).toBe("Купить молоко");
  });

  test("an empty line gives an empty title", () => {
    expect(parse("завтра 14:00").title).toBe("");
    expect(parse("").title).toBe("");
  });
});

describe("Bishkek time zone", () => {
  test("«сегодня» at 23:30 in Bishkek is that same Bishkek day", () => {
    // 23:30 on 13 December in Bishkek is 17:30 UTC.
    const lateEvening = new Date("2026-12-13T17:30:00Z");
    expect(parse("Последнее дело сегодня", lateEvening).dueDate).toBe(
      "2026-12-13",
    );
  });

  test("«сегодня» at 00:30 is the new Bishkek day, though UTC is behind", () => {
    // 00:30 on 14 December in Bishkek is still the 13th in UTC.
    const afterMidnight = new Date("2026-12-13T18:30:00Z");
    expect(parse("Сон сегодня", afterMidnight).dueDate).toBe("2026-12-14");
    expect(parse("Сон завтра", afterMidnight).dueDate).toBe("2026-12-15");
  });

  test("a weekday at 00:30 Monday counts from Monday", () => {
    // Sunday 18:30 UTC is Monday 00:30 in Bishkek.
    const mondayNight = new Date("2026-12-13T18:30:00Z");
    expect(parse("Стендап пн", mondayNight).dueDate).toBe("2026-12-14");
  });
});
