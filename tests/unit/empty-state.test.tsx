import { render, screen } from "@testing-library/react";
import { ListTodo } from "lucide-react";
import { expect, it } from "vitest";
import { EmptyState } from "@/components/empty-state";

it("shows the title and the hint", () => {
  render(
    <EmptyState icon={ListTodo} title="Задач пока нет" hint="Подсказка" />,
  );

  expect(
    screen.getByRole("heading", { name: "Задач пока нет" }),
  ).toBeInTheDocument();
  expect(screen.getByText("Подсказка")).toBeInTheDocument();
});
