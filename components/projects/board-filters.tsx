"use client";

import { ListFilter, Search } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  countFilters,
  hasFilters,
  NO_FILTERS,
  type ProjectFilters,
} from "@/lib/projects/filters";
import {
  PRIORITIES,
  PRIORITY_LABELS,
  PROJECT_TYPES,
  TYPE_LABELS,
} from "@/lib/projects/labels";

type BoardFiltersProps = {
  filters: ProjectFilters;
  /** Tags used on the board. */
  tags: string[];
  onChange: (filters: ProjectFilters) => void;
};

export function BoardFilters({ filters, tags, onChange }: BoardFiltersProps) {
  const searchRef = useRef<HTMLInputElement>(null);
  const count = countFilters(filters);

  // The URL updates a moment after typing, so the field keeps its own text and
  // follows the URL only when it changes elsewhere: reset or navigation.
  useEffect(() => {
    const input = searchRef.current;
    if (input && input !== document.activeElement) {
      input.value = filters.search;
    }
  }, [filters.search]);

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <div className="relative min-w-0 flex-1 md:max-w-xs">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          ref={searchRef}
          type="search"
          aria-label="Поиск по названию"
          placeholder="Поиск"
          autoComplete="off"
          enterKeyHint="search"
          className="pl-9"
          defaultValue={filters.search}
          onChange={(event) =>
            onChange({ ...filters, search: event.target.value })
          }
        />
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              className="h-11 px-3"
              aria-label={count > 0 ? `Фильтры: ${count}` : "Фильтры"}
            />
          }
        >
          <ListFilter aria-hidden />
          <span className="max-sm:hidden">Фильтры</span>
          {count > 0 && (
            <span className="min-w-5 rounded-full bg-brand px-1.5 text-xs leading-5 text-background">
              {count}
            </span>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <FilterGroup
            title="Тип"
            items={PROJECT_TYPES}
            getLabel={(type) => TYPE_LABELS[type]}
            selected={filters.types}
            onChange={(types) => onChange({ ...filters, types })}
          />
          <FilterGroup
            title="Приоритет"
            items={PRIORITIES}
            getLabel={(priority) => PRIORITY_LABELS[priority]}
            selected={filters.priorities}
            onChange={(priorities) => onChange({ ...filters, priorities })}
          />
          {/* Selected tags stay listed even when no project has them any more. */}
          <FilterGroup
            title="Теги"
            items={[...new Set([...filters.tags, ...tags])].sort((a, b) =>
              a.localeCompare(b, "ru"),
            )}
            getLabel={(tag) => tag}
            selected={filters.tags}
            onChange={(next) => onChange({ ...filters, tags: next })}
          />
        </DropdownMenuContent>
      </DropdownMenu>
      {hasFilters(filters) && (
        <Button
          variant="ghost"
          className="h-11 px-3"
          onClick={() => onChange(NO_FILTERS)}
        >
          Сбросить
        </Button>
      )}
    </div>
  );
}

function FilterGroup<T extends string>({
  title,
  items,
  getLabel,
  selected,
  onChange,
}: {
  title: string;
  items: readonly T[];
  getLabel: (item: T) => string;
  selected: T[];
  onChange: (selected: T[]) => void;
}) {
  if (items.length === 0) return null;
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel className="px-3 pt-3">{title}</DropdownMenuLabel>
      {items.map((item) => (
        <DropdownMenuCheckboxItem
          key={item}
          className="min-h-11 pl-3 text-base"
          checked={selected.includes(item)}
          onCheckedChange={(checked) =>
            onChange(
              checked
                ? [...selected, item]
                : selected.filter((other) => other !== item),
            )
          }
        >
          <span className="truncate">{getLabel(item)}</span>
        </DropdownMenuCheckboxItem>
      ))}
    </DropdownMenuGroup>
  );
}
