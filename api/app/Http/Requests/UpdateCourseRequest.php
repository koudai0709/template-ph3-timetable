<?php

namespace App\Http\Requests;

class UpdateCourseRequest extends StoreCourseRequest
{
    public function rules(): array
    {
        $rules = $this->courseRules($this->route('course'));

        foreach ($rules as $field => $fieldRules) {
            $rules[$field] = ['sometimes', ...$fieldRules];
        }

        return $rules;
    }
}
