<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\CourseResource;
use App\Models\TimetableEntry;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class TimetableEntryController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $entries = $request->user()->entries()->with('course')->orderBy('id')->get();

        return response()->json(['data' => $entries->map($this->entryData(...))]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'course_id' => [
                'bail', 'required', 'integer:strict', 'between:1,2147483647',
                Rule::exists('courses', 'id'),
                Rule::unique('timetable_entries', 'course_id')->where('user_id', $user->id),
            ],
        ], [
            'course_id.unique' => 'この授業にはすでに申請しています。',
            'course_id.*' => '授業を一覧から選んでください。',
        ]);

        $entry = $user->entries()->firstOrCreate(['course_id' => $data['course_id']]);
        if (!$entry->wasRecentlyCreated) {
            throw ValidationException::withMessages([
                'course_id' => 'この授業にはすでに申請しています。',
            ]);
        }

        // DB の既定値で入った pending を応答にも含める。
        $entry->refresh()->load('course');

        return response()->json(['data' => $this->entryData($entry)], 201);
    }

    public function destroy(TimetableEntry $entry): Response
    {
        Gate::authorize('delete', $entry);
        $entry->delete();

        return response()->noContent();
    }

    private function entryData(TimetableEntry $entry): array
    {
        return [
            'id' => (int) $entry->id,
            'status' => $entry->status,
            'course' => new CourseResource($entry->course),
        ];
    }
}
