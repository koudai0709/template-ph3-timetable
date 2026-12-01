<?php

namespace App\Http\Requests;

use App\Models\Course;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreCourseRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', Course::class);
    }

    public function rules(): array
    {
        return $this->courseRules();
    }

    protected function courseRules(?Course $course = null): array
    {
        $uniqueCode = Rule::unique('courses', 'code');
        $roomRules = ['bail', 'required', 'string', 'not_regex:/\x00/'];

        if ($course !== null) {
            $uniqueCode->ignore($course);
        }
        if ($course === null || $this->input('room') !== $course->room) {
            $roomRules[] = Rule::exists('rooms', 'code');
        }

        return [
            'code' => ['bail', 'required', 'string', 'regex:/\A[A-Z]{2,3}[0-9]{3}\z/', $uniqueCode],
            'name' => ['bail', 'required', 'string', 'max:100', 'not_regex:/\x00/'],
            'teacher' => ['bail', 'nullable', 'string', 'max:50', 'not_regex:/\x00/'],
            'day' => ['bail', 'required', 'integer:strict', 'between:1,5'],
            'period' => ['bail', 'required', 'integer:strict', 'between:1,6'],
            'room' => $roomRules,
            'credits' => ['bail', 'required', 'integer:strict', 'between:1,4'],
            'required' => ['bail', 'required', 'boolean:strict'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->hasAny(['room', 'day', 'period'])) {
                    return;
                }

                $course = $this->route('course');
                $room = $this->input('room', $course?->room);
                $day = $this->input('day', $course?->day);
                $period = $this->input('period', $course?->period);

                if ($course !== null && $room === $course->room && $day === $course->day && $period === $course->period) {
                    return;
                }

                $query = Course::where('room', $room)->where('day', $day)->where('period', $period);
                if ($course !== null) {
                    $query->where('id', '!=', $course->id);
                }

                $existing = $query->orderBy('id')->first();
                if ($existing !== null) {
                    $days = [1 => '月', '火', '水', '木', '金'];
                    $weekday = $days[$day];
                    $validator->errors()->add('room', "{$room} の{$weekday}{$period}にはすでに {$existing->name} があります");
                }
            },
        ];
    }

    public function messages(): array
    {
        return [
            '*.required' => ':attributeは必須です。',
            '*.string' => ':attributeは文字列で入力してください。',
            '*.integer' => ':attributeは整数で入力してください。',
            '*.between' => ':attributeは:min〜:maxの範囲で入力してください。',
            '*.not_regex' => ':attributeに使用できない文字が含まれています。',
            'code.regex' => '授業コードは英大文字2〜3文字と数字3桁で入力してください。',
            'code.unique' => 'この授業コードはすでに使われています。',
            'name.max' => '授業名は100文字以内で入力してください。',
            'teacher.max' => '担当は50文字以内で入力してください。',
            'room.exists' => '指定した教室は存在しません。',
            'required.boolean' => '必修は真偽値で指定してください。',
        ];
    }

    public function attributes(): array
    {
        return [
            'code' => '授業コード',
            'name' => '授業名',
            'teacher' => '担当',
            'day' => '曜日',
            'period' => '時限',
            'room' => '教室',
            'credits' => '単位',
            'required' => '必修',
        ];
    }
}
