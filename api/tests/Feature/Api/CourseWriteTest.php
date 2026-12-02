<?php

namespace Tests\Feature\Api;

use App\Models\Course;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class CourseWriteTest extends TestCase
{
    use DatabaseTransactions;

    protected function setUp(): void
    {
        parent::setUp();

        $this->actingAs(User::factory()->admin()->create());
    }

    public function test_creates_a_course_with_only_the_public_fields(): void
    {
        $data = $this->courseData(['teacher' => '', 'capacity' => 999]);
        $response = $this->postJson('/api/courses', $data)->assertCreated();

        $expected = $this->courseData(['teacher' => null]);
        $id = $response->json('data.id');
        $this->assertIsInt($id);
        $response->assertExactJson(['data' => ['id' => $id] + $expected]);
        $this->assertDatabaseHas('courses', ['id' => $id, 'capacity' => 40] + $expected);
    }

    public function test_patches_only_sent_fields_and_allows_its_own_code(): void
    {
        $course = Course::create($this->courseData());

        $this->patchJson("/api/courses/{$course->id}", ['credits' => 4])
            ->assertOk()
            ->assertExactJson(['data' => ['id' => $course->id] + $this->courseData(['credits' => 4])]);
        $this->patchJson("/api/courses/{$course->id}", ['code' => $course->code])
            ->assertOk()
            ->assertJsonPath('data.code', $course->code);
    }

    public function test_missing_course_returns_404(): void
    {
        $id = Course::max('id') + 1;
        $this->patchJson("/api/courses/{$id}", ['credits' => 4])->assertNotFound();
    }

    public function test_rejects_missing_required_fields_without_inserting(): void
    {
        $before = Course::count();

        $this->postJson('/api/courses', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['code', 'name', 'day', 'period', 'room', 'credits', 'required'])
            ->assertJsonMissingValidationErrors('teacher');

        $this->assertSame($before, Course::count());
    }

    #[DataProvider('invalidValues')]
    public function test_rejects_invalid_fields_without_inserting(string $field, mixed $value): void
    {
        $before = Course::count();
        $this->postJson('/api/courses', $this->courseData([$field => $value]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors($field);
        $this->assertSame($before, Course::count());
    }

    public static function invalidValues(): array
    {
        return [
            'missing code' => ['code', null],
            'code shape' => ['code', 'a123'],
            'code array' => ['code', ['ZZ901']],
            'missing name' => ['name', ''],
            'name too long' => ['name', str_repeat('あ', 101)],
            'name type' => ['name', 123],
            'teacher type' => ['teacher', ['名前']],
            'day low' => ['day', 0],
            'day high' => ['day', 9],
            'day string' => ['day', '1'],
            'period low' => ['period', 0],
            'period high' => ['period', 7],
            'period decimal' => ['period', 1.5],
            'room absent' => ['room', 'NO_SUCH_ROOM'],
            'room array' => ['room', ['J201']],
            'credits low' => ['credits', 0],
            'credits high' => ['credits', 5],
            'credits boolean' => ['credits', true],
            'required string' => ['required', 'false'],
            'required numeric' => ['required', 1],
        ];
    }

    public function test_accepts_boundary_values(): void
    {
        $name = str_repeat('あ', 100);
        $this->postJson('/api/courses', $this->courseData([
            'name' => $name, 'day' => 1, 'period' => 1, 'credits' => 1,
        ]))->assertCreated()->assertJsonPath('data.name', $name);

        $this->postJson('/api/courses', $this->courseData([
            'code' => 'ZZZ902', 'day' => 5, 'period' => 6, 'credits' => 4, 'required' => true,
        ]))->assertCreated()->assertJsonPath('data.required', true);
    }

    public function test_reports_code_and_room_conflicts_individually_and_together(): void
    {
        $slot = ['room' => 'J201', 'day' => 1, 'period' => 1];
        $message = 'J201 の月1にはすでに プログラミング入門 があります';
        $before = Course::count();
        $this->postJson('/api/courses', $this->courseData(['code' => 'CS101']))
            ->assertUnprocessable()->assertJsonValidationErrors('code')->assertJsonMissingValidationErrors('room');
        $this->postJson('/api/courses', $this->courseData($slot))
            ->assertUnprocessable()->assertJsonPath('errors.room.0', $message)->assertJsonMissingValidationErrors('code');
        $this->postJson('/api/courses', $this->courseData(['code' => 'CS101'] + $slot))
            ->assertUnprocessable()->assertJsonValidationErrors(['code', 'room'])->assertJsonPath('errors.room.0', $message);
        $this->assertSame($before, Course::count());
    }

    public function test_patch_checks_conflicts_using_existing_fields_and_keeps_invalid_changes_out_of_db(): void
    {
        $course = Course::create($this->courseData(['day' => 1, 'period' => 1]));
        $before = $course->fresh()->getAttributes();
        $url = "/api/courses/{$course->id}";

        $this->patchJson($url, ['room' => 'J201', 'code' => 'CS101'])
            ->assertUnprocessable()->assertJsonValidationErrors(['code', 'room']);
        $this->patchJson($url, ['room' => 'J201', 'day' => 1, 'period' => 1])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('room')
            ->assertJsonMissingValidationErrors('code');
        $this->patchJson($url, ['day' => 9, 'teacher' => '変更されない'])
            ->assertUnprocessable()->assertJsonPath('errors.day.0', '曜日は1〜5の範囲で入力してください。');
        $this->assertSame($before, $course->fresh()->getAttributes());
    }

    public function test_all_30_initial_courses_can_keep_their_current_fields(): void
    {
        $courses = Course::whereBetween('id', [1, 30])->get();
        $this->assertCount(30, $courses);
        $fields = array_keys($this->courseData());

        foreach ($courses as $course) {
            $data = $course->only($fields);
            $this->patchJson("/api/courses/{$course->id}", $data)
                ->assertOk()->assertExactJson(['data' => ['id' => $course->id] + $data]);
        }
    }

    private function courseData(array $overrides = []): array
    {
        return array_replace([
            'code' => 'ZZ901',
            'name' => '検証用の授業',
            'teacher' => null,
            'day' => 5,
            'period' => 6,
            'room' => 'B102',
            'credits' => 2,
            'required' => false,
        ], $overrides);
    }
}
