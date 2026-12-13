"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronDown, Plus, X } from "lucide-react";
import { useId, useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { formatNumber, parseMoney } from "@/lib/money";
import {
  COLOR_CLASSES,
  COLOR_LABELS,
  PRIORITIES,
  PRIORITY_LABELS,
  PROJECT_COLORS,
  PROJECT_TYPES,
  TYPE_LABELS,
} from "@/lib/projects/labels";
import type { Project } from "@/lib/projects/queries";
import {
  parseColor,
  parseLinks,
  projectFormSchema,
  type ProjectFormData,
  type ProjectFormInput,
} from "@/lib/projects/schemas";
import { cn } from "@/lib/utils";
import { Markdown } from "./markdown";

function toInput(project?: Project): ProjectFormInput {
  return {
    title: project?.title ?? "",
    type: project?.type ?? "own",
    client: project?.client ?? "",
    summary: project?.summary ?? "",
    description_md: project?.description_md ?? "",
    priority: project?.priority ?? "medium",
    deadline: project?.deadline ?? "",
    budget: project?.budget ? formatNumber(project.budget) : "",
    color: parseColor(project?.color),
    tags: project?.tags.join(", ") ?? "",
    links: parseLinks(project?.links),
    github_repo: project?.github_repo ?? "",
    github_branch: project?.github_branch ?? "",
  };
}

type ProjectFormProps = {
  /** The submit button lives in the dialog header and refers to this id. */
  id: string;
  project?: Project;
  /** `setError` shows what the server found wrong, e.g. a repository GitHub does not know. */
  onSubmit: (values: ProjectFormData, setError: SetFieldError) => void;
};

export type SetFieldError = (
  field: "github_repo" | "github_branch",
  message: string,
) => void;

export function ProjectForm({ id, project, onSubmit }: ProjectFormProps) {
  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm<ProjectFormInput, unknown, ProjectFormData>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: toInput(project),
  });
  const links = useFieldArray({ control, name: "links" });
  const description = useWatch({ control, name: "description_md" });
  const color = useWatch({ control, name: "color" });
  const [showMore, setShowMore] = useState(project !== undefined);
  const moreId = useId();

  return (
    <form
      id={id}
      noValidate
      className="flex flex-col gap-4"
      onSubmit={handleSubmit(
        (values) =>
          onSubmit(values, (field, message) =>
            setError(field, { message }, { shouldFocus: true }),
          ),
        (invalid) => {
          // A hidden field with an error would look like a dead button.
          if (
            invalid.budget ||
            invalid.links ||
            invalid.github_repo ||
            invalid.github_branch
          ) {
            setShowMore(true);
          }
        },
      )}
    >
      <Field label="Название" error={errors.title?.message}>
        {(props) => (
          <Input
            {...props}
            {...register("title")}
            autoFocus={!project}
            autoComplete="off"
            enterKeyHint="done"
          />
        )}
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Тип">
          {(props) => (
            <NativeSelect {...props} {...register("type")} className="w-full">
              {PROJECT_TYPES.map((type) => (
                <NativeSelectOption key={type} value={type}>
                  {TYPE_LABELS[type]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label="Приоритет">
          {(props) => (
            <NativeSelect
              {...props}
              {...register("priority")}
              className="w-full"
            >
              {PRIORITIES.map((priority) => (
                <NativeSelectOption key={priority} value={priority}>
                  {PRIORITY_LABELS[priority]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label="Клиент">
          {(props) => (
            <Input {...props} {...register("client")} autoComplete="off" />
          )}
        </Field>
        <Field label="Дедлайн" error={errors.deadline?.message}>
          {(props) => (
            <Input
              {...props}
              {...register("deadline")}
              type="date"
              // iOS centers the date and ignores the width without this.
              className="appearance-none text-left"
            />
          )}
        </Field>
      </div>

      {!showMore && (
        <Button
          type="button"
          variant="ghost"
          className="h-11 justify-start px-2"
          aria-expanded={false}
          aria-controls={moreId}
          onClick={() => setShowMore(true)}
        >
          <ChevronDown aria-hidden />
          Ещё поля
        </Button>
      )}
      <div
        id={moreId}
        className={cn("flex flex-col gap-4", !showMore && "hidden")}
      >
        <Field label="Кратко">
          {(props) => (
            <Textarea
              {...props}
              {...register("summary")}
              rows={2}
              placeholder="1–2 строки"
            />
          )}
        </Field>

        <Tabs defaultValue="edit">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor={`${id}-description`}>Описание</Label>
            <TabsList className="h-11!">
              <TabsTrigger value="edit" className="px-3">
                Текст
              </TabsTrigger>
              <TabsTrigger value="preview" className="px-3">
                Просмотр
              </TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="edit" keepMounted>
            <Textarea
              id={`${id}-description`}
              {...register("description_md")}
              className="min-h-32"
              placeholder="Можно с Markdown: **жирный**, - список, [ссылка](https://…)"
            />
          </TabsContent>
          <TabsContent
            value="preview"
            className="min-h-32 rounded-lg border p-3"
          >
            {description.trim() ? (
              <Markdown>{description}</Markdown>
            ) : (
              <p className="text-muted-foreground">Пока пусто</p>
            )}
          </TabsContent>
        </Tabs>

        <Field label="Бюджет, сом" error={errors.budget?.message}>
          {(props) => (
            <Input
              {...props}
              {...register("budget", {
                onBlur: (event: React.FocusEvent<HTMLInputElement>) => {
                  const amount = parseMoney(event.target.value);
                  if (amount) setValue("budget", formatNumber(amount));
                },
              })}
              inputMode="numeric"
              autoComplete="off"
              placeholder="35 000"
            />
          )}
        </Field>
        <Field label="Теги">
          {(props) => (
            <Input
              {...props}
              {...register("tags")}
              autoComplete="off"
              autoCapitalize="none"
              placeholder="дизайн, сайт"
            />
          )}
        </Field>
        <Field label="GitHub" error={errors.github_repo?.message}>
          {(props) => (
            <Input
              {...props}
              {...register("github_repo")}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="owner/name или ссылка"
            />
          )}
        </Field>
        <Field label="Ветка" error={errors.github_branch?.message}>
          {(props) => (
            <Input
              {...props}
              {...register("github_branch")}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="по умолчанию"
            />
          )}
        </Field>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm leading-none font-medium">
            Ссылки
          </legend>
          {links.fields.map((field, index) => {
            const error = errors.links?.[index]?.url?.message;
            const errorId = `${id}-link-${index}-error`;
            return (
              <div key={field.id}>
                <div className="flex gap-2">
                  <Input
                    {...register(`links.${index}.title`)}
                    aria-label={`Название ссылки ${index + 1}`}
                    placeholder="Figma"
                    className="w-2/5"
                  />
                  <Input
                    {...register(`links.${index}.url`)}
                    aria-label={`Адрес ссылки ${index + 1}`}
                    aria-invalid={!!error}
                    aria-describedby={error ? errorId : undefined}
                    type="url"
                    placeholder="https://…"
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-11"
                    aria-label={`Убрать ссылку ${index + 1}`}
                    onClick={() => links.remove(index)}
                  >
                    <X aria-hidden />
                  </Button>
                </div>
                {error && <FieldError id={errorId}>{error}</FieldError>}
              </div>
            );
          })}
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={() => links.append({ title: "", url: "" })}
          >
            <Plus aria-hidden />
            Добавить ссылку
          </Button>
        </fieldset>

        <fieldset>
          <legend className="mb-1 text-sm leading-none font-medium">
            Цвет
          </legend>
          <div className="-mx-1.5 flex flex-wrap">
            {([null, ...PROJECT_COLORS] as const).map((item) => (
              <label
                key={item ?? "none"}
                className="relative flex size-11 cursor-pointer items-center justify-center"
              >
                <input
                  type="radio"
                  name={`${id}-color`}
                  className="peer sr-only"
                  aria-label={item ? COLOR_LABELS[item] : "Без цвета"}
                  checked={color === item}
                  onChange={() => setValue("color", item)}
                />
                <span
                  className={cn(
                    "size-7 rounded-full ring-offset-2 ring-offset-popover peer-checked:ring-2 peer-checked:ring-foreground peer-focus-visible:ring-3 peer-focus-visible:ring-ring",
                    item ? COLOR_CLASSES[item] : "border-2 border-dashed",
                  )}
                />
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </form>
  );
}

type ControlProps = {
  id: string;
  "aria-invalid": boolean;
  "aria-describedby": string | undefined;
};

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: (props: ControlProps) => React.ReactNode;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children({
        id,
        "aria-invalid": !!error,
        "aria-describedby": error ? errorId : undefined,
      })}
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  );
}

function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} className="mt-1 text-sm text-destructive">
      {children}
    </p>
  );
}
