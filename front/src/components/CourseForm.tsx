import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { useNavigate, useOutletContext } from "react-router";
import {
  courseFields,
  createCourse,
  updateCourse,
  type CourseFieldErrors,
  type CourseWriteInput,
} from "../api/courses.ts";
import { errorMessages } from "../pages/courseLoadState.ts";
import type { LayoutContext } from "../pages/Layout.tsx";
import type { Course } from "../types.ts";

type FieldName = keyof CourseWriteInput;
const inputClass = "w-full rounded border border-slate-300 p-2 aria-invalid:border-red-600";

function Field({ name, label, errors, children }: {
  name: FieldName;
  label: string;
  errors: CourseFieldErrors;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={name} className="block font-medium">{label}</label>
      {children}
      {errors[name] && (
        <ul id={`${name}-errors`} role="alert" className="text-sm text-red-700">
          {errors[name].map((message, index) => <li key={index}>{message}</li>)}
        </ul>
      )}
    </div>
  );
}

function readText(data: FormData, field: FieldName): string {
  const value = data.get(field);
  return typeof value === "string" ? value.trim() : "";
}

function readNumber(data: FormData, field: FieldName): number | null {
  const value = readText(data, field);
  return value === "" ? null : Number(value);
}

function readInput(data: FormData): CourseWriteInput {
  return {
    code: readText(data, "code"),
    name: readText(data, "name"),
    teacher: readText(data, "teacher") || null,
    day: readNumber(data, "day"),
    period: readNumber(data, "period"),
    room: readText(data, "room"),
    credits: readNumber(data, "credits"),
    required: data.has("required"),
  };
}

function changedFields(input: CourseWriteInput, course: Course): Partial<CourseWriteInput> {
  const changes: Partial<CourseWriteInput> = {};

  function copyIfChanged<K extends FieldName>(field: K): void {
    if (input[field] !== course[field]) {
      changes[field] = input[field];
    }
  }

  courseFields.forEach(copyIfChanged);
  return changes;
}

export function CourseForm({ course }: { course?: Course }) {
  const navigate = useNavigate();
  const { refreshCatalog } = useOutletContext<LayoutContext>();
  const [errors, setErrors] = useState<CourseFieldErrors>({});
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);

  function field(name: FieldName) {
    return {
      id: name,
      name,
      "aria-invalid": errors[name] !== undefined,
      "aria-describedby": errors[name] ? `${name}-errors` : undefined,
    };
  }

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (inFlight.current) return;

    const input = readInput(new FormData(event.currentTarget));
    setMessage("");
    if (Array.from(input.name).length > 100) {
      setErrors({ name: ["授業名は100文字以内で入力してください。"] });
      return;
    }

    inFlight.current = true;
    setSubmitting(true);
    setErrors({});

    try {
      const result = course
        ? await updateCourse(course.id, changedFields(input, course))
        : await createCourse(input);

      if (result.status === "validation") {
        setErrors(result.errors);
      } else if (result.status === "error") {
        setMessage(result.reason === "server" ? "授業を保存できませんでした" : errorMessages[result.reason]);
      } else {
        refreshCatalog();
        void navigate(`/courses/${result.data.id}`);
      }
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  return (
    <form className="max-w-lg space-y-4" onSubmit={submit}>
      {message && <p role="alert" className="text-red-700">{message}</p>}
      <Field name="code" label="授業コード" errors={errors}>
        <input {...field("code")} className={inputClass} defaultValue={course?.code} required pattern="[A-Z]{2,3}[0-9]{3}" />
      </Field>
      <Field name="name" label="授業名" errors={errors}>
        <input {...field("name")} className={inputClass} defaultValue={course?.name} required />
      </Field>
      <Field name="teacher" label="担当" errors={errors}>
        <input {...field("teacher")} className={inputClass} defaultValue={course?.teacher ?? ""} />
      </Field>
      <Field name="day" label="曜日" errors={errors}>
        <select {...field("day")} className={inputClass} defaultValue={course?.day ?? ""} required>
          <option value="">選択してください</option>
          <option value="1">月</option>
          <option value="2">火</option>
          <option value="3">水</option>
          <option value="4">木</option>
          <option value="5">金</option>
        </select>
      </Field>
      <Field name="period" label="時限" errors={errors}>
        <input {...field("period")} className={inputClass} defaultValue={course?.period} type="number" min={1} max={6} step={1} required />
      </Field>
      <Field name="room" label="教室" errors={errors}>
        <input {...field("room")} className={inputClass} defaultValue={course?.room} required />
      </Field>
      <Field name="credits" label="単位" errors={errors}>
        <input {...field("credits")} className={inputClass} defaultValue={course?.credits} type="number" min={1} max={4} step={1} required />
      </Field>
      <Field name="required" label="必修" errors={errors}>
        <input {...field("required")} type="checkbox" defaultChecked={course?.required ?? false} />
      </Field>
      <button type="submit" disabled={submitting} className="rounded bg-blue-800 px-4 py-2 text-white disabled:opacity-50">
        {submitting ? "送信中…" : course ? "更新する" : "登録する"}
      </button>
    </form>
  );
}
