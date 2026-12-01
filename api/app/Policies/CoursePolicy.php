<?php

namespace App\Policies;

use App\Models\Course;
use App\Models\User;

class CoursePolicy
{
    public function create(User $user): bool
    {
        return $user->is_admin === true;
    }

    public function update(User $user, Course $course): bool
    {
        return $user->is_admin === true;
    }
}
