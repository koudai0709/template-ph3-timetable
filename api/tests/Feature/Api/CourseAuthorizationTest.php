<?php

namespace Tests\Feature\Api;

use App\Models\Course;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

class CourseAuthorizationTest extends TestCase
{
    use DatabaseTransactions;

    public function test_public_reads_still_work_but_guest_writes_require_authentication(): void
    {
        $course = Course::where('code', 'CS101')->firstOrFail();
        $original = $course->getAttributes();
        $count = Course::count();

        $this->getJson('/api/courses')->assertOk();
        $this->getJson("/api/courses/{$course->id}")->assertOk();
        $this->postJson('/api/courses', $this->courseData())->assertUnauthorized();
        $this->patchJson("/api/courses/{$course->id}", ['credits' => 3])->assertUnauthorized();

        $this->assertSame($count, Course::count());
        $this->assertSame($original, $course->fresh()->getAttributes());
    }

    public function test_student_gets_403_before_payload_validation_and_cannot_spoof_role(): void
    {
        $this->actingAs(User::factory()->create());
        $course = Course::where('code', 'CS101')->firstOrFail();
        $original = $course->getAttributes();
        $count = Course::count();
        $url = "/api/courses/{$course->id}";

        foreach ([$this->courseData(), ['day' => 9], $this->courseData() + ['is_admin' => true]] as $payload) {
            $this->postJson('/api/courses', $payload)->assertForbidden()->assertJsonMissingPath('errors');
        }
        foreach ([['credits' => 3], ['day' => 9], ['credits' => 3, 'is_admin' => true]] as $payload) {
            $this->patchJson($url, $payload)->assertForbidden()->assertJsonMissingPath('errors');
        }

        $this->assertSame($count, Course::count());
        $this->assertSame($original, $course->fresh()->getAttributes());
    }

    public function test_staff_privileges_are_based_on_the_db_role_for_different_accounts(): void
    {
        $creator = User::factory()->admin()->create();
        $editor = User::factory()->admin()->create();
        $this->assertNotSame($creator->id, $editor->id);

        $id = $this->actingAs($creator)->postJson('/api/courses', $this->courseData())
            ->assertCreated()->assertJsonPath('data.code', 'ZZ953')->json('data.id');
        $this->actingAs($editor)->patchJson("/api/courses/{$id}", ['credits' => 3])
            ->assertOk()->assertJsonPath('data.credits', 3);
        $this->assertDatabaseHas('courses', ['id' => $id, 'credits' => 3]);
    }

    public function test_staff_teacher_limit_applies_to_create_and_patch_and_preserves_null(): void
    {
        $this->actingAs(User::factory()->admin()->create());
        $count = Course::count();
        $fifty = str_repeat('あ', 50);
        $tooLong = $fifty.'あ';

        $this->postJson('/api/courses', $this->courseData(['teacher' => $tooLong]))
            ->assertUnprocessable()->assertJsonPath('errors.teacher.0', '担当は50文字以内で入力してください。');
        $this->postJson('/api/courses', $this->courseData(['day' => 9]))
            ->assertUnprocessable()->assertJsonValidationErrors('day');
        $this->assertSame($count, Course::count());

        $id = $this->postJson('/api/courses', $this->courseData(['teacher' => $fifty]))
            ->assertCreated()->assertJsonPath('data.teacher', $fifty)->json('data.id');
        $this->postJson('/api/courses', $this->courseData(['code' => 'ZZ954', 'day' => 4]))
            ->assertCreated()->assertJsonPath('data.teacher', null);

        $url = "/api/courses/{$id}";
        $this->patchJson($url, ['teacher' => $tooLong, 'credits' => 4])
            ->assertUnprocessable()->assertJsonValidationErrors('teacher');
        $this->patchJson($url, ['day' => 9])->assertUnprocessable()->assertJsonValidationErrors('day');
        $this->assertDatabaseHas('courses', ['id' => $id, 'credits' => 2, 'teacher' => $fifty]);
        $this->patchJson($url, ['teacher' => null])->assertOk()->assertJsonPath('data.teacher', null);
        $this->patchJson($url, ['teacher' => $fifty])->assertOk()->assertJsonPath('data.teacher', $fifty);
    }

    public function test_user_endpoint_returns_boolean_roles_and_only_public_fields(): void
    {
        foreach ([User::factory()->create(), User::factory()->admin()->create()] as $user) {
            $this->actingAs($user)->getJson('/api/user')->assertOk()
                ->assertExactJson($user->only(['id', 'name', 'email', 'is_admin']))
                ->assertJsonPath('is_admin', $user->is_admin);
        }
    }

    private function courseData(array $overrides = []): array
    {
        return array_replace([
            'code' => 'ZZ953',
            'name' => '認可テスト用の授業',
            'teacher' => null,
            'day' => 5,
            'period' => 6,
            'room' => 'B102',
            'credits' => 2,
            'required' => false,
        ], $overrides);
    }
}
