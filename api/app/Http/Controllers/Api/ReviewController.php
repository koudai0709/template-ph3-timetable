<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ReviewResource;
use App\Models\Course;
use App\Models\Review;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class ReviewController extends Controller
{
    public function store(Request $request, Course $course): JsonResponse
    {
        Gate::authorize('create', [Review::class, $course]);

        $validated = $request->validate([
            'body' => ['required', 'string', 'max:500'],
        ], [
            'body.required' => 'レビューを入力してください。',
            'body.string' => 'レビューは文字列で入力してください。',
            'body.max' => 'レビューは500文字以内で入力してください。',
        ]);

        $user = $request->user();
        $review = DB::transaction(function () use ($user, $course, $validated): Review {
            // 同じ投稿者の重複確認と保存を直列化する。
            $user->newQuery()->lockForUpdate()->findOrFail($user->id);

            if ($user->reviews()->where('course_id', $course->id)->exists()) {
                throw ValidationException::withMessages([
                    'body' => 'この授業にはすでにレビューを投稿しています。',
                ]);
            }

            return $user->reviews()->create([
                'course_id' => $course->id,
                'body' => $validated['body'],
            ]);
        });

        return (new ReviewResource($review->setRelation('user', $user)))->response()->setStatusCode(201);
    }

    public function destroy(Review $review): Response
    {
        Gate::authorize('deleteFromApi', $review);
        $review->delete();

        return response()->noContent();
    }
}
