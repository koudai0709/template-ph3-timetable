<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreCourseRequest;
use App\Http\Requests\UpdateCourseRequest;
use App\Http\Resources\CourseResource;
use App\Models\Course;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CourseController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $validated = $request->validate([
            'day' => ['nullable', 'integer', 'between:1,5'],
        ]);

        $day = $validated['day'] ?? null;
        $query = Course::query();

        if ($day !== null) {
            $query->where('day', (int) $day);
        }

        $courses = $query->orderBy('day')->orderBy('period')->orderBy('id')->get();

        return CourseResource::collection($courses);
    }

    public function export(Request $request): StreamedResponse
    {
        Gate::authorize('export', Course::class);

        $validated = Validator::make($request->query(), [
            'day' => ['sometimes', 'required', 'integer', 'between:1,5'],
        ])->validate();
        $query = Course::query();
        if (isset($validated['day'])) {
            $query->where('day', (int) $validated['day']);
        }
        $courses = $query->orderBy('day')->orderBy('period')->orderBy('code')->get();
        $weekdays = [1 => '月', '火', '水', '木', '金'];

        return response()->streamDownload(function () use ($courses, $weekdays): void {
            $output = fopen('php://output', 'w');
            fputcsv($output, ['授業コード', '授業名', '担当', '曜日', '時限', '教室', '単位'], escape: '');
            foreach ($courses as $course) {
                fputcsv($output, [
                    $this->csvText($course->code),
                    $this->csvText($course->name),
                    $this->csvText($course->teacher ?? ''),
                    $weekdays[$course->day],
                    $course->period,
                    $this->csvText($course->room),
                    $course->credits,
                ], escape: '');
            }
            fclose($output);
        }, 'timetable.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    private function csvText(string $value): string
    {
        return preg_match('/^[=+@-]/', $value) ? "'".$value : $value;
    }

    public function show(Course $course): JsonResponse
    {
        $course->load(['tags', 'reviews.user']);

        return (new CourseResource($course))->response()->header('Cache-Control', 'private, no-store');
    }

    public function store(StoreCourseRequest $request): JsonResponse
    {
        $course = $this->saveCourse(new Course(), $request->validated());

        return (new CourseResource($course))->response()->setStatusCode(201);
    }

    public function update(UpdateCourseRequest $request, Course $course): CourseResource
    {
        $course = $this->saveCourse($course, $request->validated());

        return new CourseResource($course);
    }

    private function saveCourse(Course $course, array $attributes): Course
    {
        try {
            return DB::transaction(function () use (&$course, $attributes): Course {
                if ($course->exists) {
                    // 部分更新で省略された項目は、ロック取得時点の値を使う。
                    $course = Course::query()->lockForUpdate()->findOrFail($course->id);
                }
                $course->fill($attributes)->save();

                return $course;
            });
        } catch (UniqueConstraintViolationException $exception) {
            $sqlState = $exception->errorInfo[0] ?? null;
            $databaseMessage = explode("\n", $exception->errorInfo[2] ?? '', 2)[0];
            if ($sqlState !== '23505' || !str_contains($databaseMessage, '"'.Course::SLOT_UNIQUE.'"')) {
                throw $exception;
            }

            $existing = Course::inSlot($course->room, $course->day, $course->period)
                ->where('id', '!=', $course->id ?? 0)->first();

            throw ValidationException::withMessages([
                'room' => $existing?->roomConflictMessage() ?? '同じ教室・曜日・時限にすでに授業があります。',
            ]);
        }
    }
}
