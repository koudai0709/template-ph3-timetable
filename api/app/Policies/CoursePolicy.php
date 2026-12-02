<?php

namespace App\Policies;

use App\Models\Course;
use App\Models\User;

class CoursePolicy
{
    public function export(User $user): bool
    {
        return $user->is_admin === true && $user->email === 'admin@example.com';
    }

    public function create(User $user): bool
    {
        return $user->is_admin === true;
    }

    public function update(User $user, Course $course): bool
    {
        return $user->is_admin === true;
    }
}
