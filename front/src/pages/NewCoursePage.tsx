import { CourseForm } from "../components/CourseForm.tsx";

export function NewCoursePage() {
  return (
    <section className="space-y-3">
      <h1 className="text-2xl font-bold">授業を登録</h1>
      <CourseForm />
    </section>
  );
}
