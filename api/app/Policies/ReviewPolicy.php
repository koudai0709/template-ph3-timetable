<?php

namespace App\Policies;

use App\Models\Course;
use App\Models\Review;
use App\Models\User;

class ReviewPolicy
{
    public function create(User $user, Course $course): bool
    {
        return !$user->is_admin && $user->entries()
            ->where('course_id', $course->id)
            ->where('status', 'approved')
            ->exists();
    }

    public function deleteFromApi(User $user, Review $review): bool
    {
        return $user->is_admin || $this->delete($user, $review);
    }

    // レビューを消せるのは、書いた本人だけ
    public function delete(User $user, Review $review): bool
    {
        return $user->id == $review->user_id;
    }
}
