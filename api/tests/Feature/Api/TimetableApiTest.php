<?php

namespace Tests\Feature\Api;

use App\Models\Course;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

class TimetableApiTest extends TestCase
{
    use DatabaseTransactions;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withHeader('Origin', 'http://localhost:5173');
    }

    public function test_valid_credentials_log_in_and_return_only_public_fields(): void
    {
        $user = User::factory()->create();
        $public = $user->only(['id', 'name', 'email', 'is_admin']);
        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'password'])
            ->assertOk()->assertExactJson($public);
        $this->assertAuthenticatedAs($user, 'web');
        $this->getJson('/api/user')->assertOk()->assertExactJson($public);
    }

    public function test_invalid_credentials_return_422_and_an_email_error(): void
    {
        $user = User::factory()->create();
        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'incorrect'])
            ->assertUnprocessable()->assertJsonValidationErrors('email');
        $this->assertGuest('web');
    }

    public function test_guest_cannot_access_protected_routes(): void
    {
        $this->getJson('/api/user')->assertUnauthorized();
        $this->getJson('/api/me/entries')->assertUnauthorized();
        $this->postJson('/api/me/entries', ['course_id' => $this->course()->id])->assertUnauthorized();
        $this->deleteJson('/api/me/entries/1')->assertUnauthorized();
        $this->postJson('/api/logout')->assertUnauthorized();
    }

    public function test_entries_include_only_the_current_users_rows_and_public_course_fields(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();
        $courses = Course::whereIn('code', ['CS101', 'EC100', 'IE110'])->orderBy('id')->get();
        $entryIds = [];
        foreach (['pending', 'approved', 'rejected'] as $index => $status) {
            $entry = $owner->entries()->make(['course_id' => $courses[$index]->id]);
            $entry->status = $status;
            $entry->save();
            $entryIds[] = $entry->id;
        }
        $foreign = $other->entries()->create(['course_id' => $courses[0]->id]);

        $response = $this->actingAs($owner)->getJson('/api/me/entries')->assertOk()->assertJsonCount(3, 'data');
        $entries = $response->json('data');
        $this->assertSame($entryIds, array_column($entries, 'id'));
        $this->assertSame(['pending', 'approved', 'rejected'], array_column($entries, 'status'));
        $this->assertNotContains($foreign->id, array_column($entries, 'id'));
        $this->assertSame(['id', 'status', 'course'], array_keys($entries[0]));
        $this->assertSame(
            ['id', 'code', 'name', 'teacher', 'day', 'period', 'room', 'credits', 'required'],
            array_keys($entries[0]['course']),
        );
        $this->assertSame($courses[0]->id, $entries[0]['course']['id']);
    }

    public function test_application_is_pending_and_ignores_a_foreign_user_id_and_status(): void
    {
        $student = User::factory()->create();
        $other = User::factory()->create();
        $course = $this->course();
        $result = $this->actingAs($student)->postJson('/api/me/entries', [
            'course_id' => $course->id,
            'user_id' => $other->id,
            'status' => 'approved',
        ])->assertCreated()->assertJsonPath('data.status', 'pending')->assertJsonPath('data.course.id', $course->id);

        $this->assertDatabaseHas('timetable_entries', [
            'id' => $result->json('data.id'),
            'user_id' => $student->id,
            'course_id' => $course->id,
            'status' => 'pending',
        ]);
        $this->assertDatabaseMissing('timetable_entries', ['user_id' => $other->id, 'course_id' => $course->id]);
    }

    public function test_duplicate_application_returns_422_without_adding_a_row(): void
    {
        $student = User::factory()->create();
        $course = $this->course();
        $student->entries()->create(['course_id' => $course->id]);

        $this->actingAs($student)->postJson('/api/me/entries', ['course_id' => $course->id])
            ->assertUnprocessable()->assertJsonPath('errors.course_id.0', 'この授業にはすでに申請しています。');
        $this->assertSame(1, $student->entries()->count());
    }

    public function test_missing_and_invalid_courses_return_422(): void
    {
        $student = User::factory()->create();
        $missing = Course::max('id') + 1;
        foreach ([$missing, 2147483648, [$this->course()->id], true] as $courseId) {
            $this->actingAs($student)->postJson('/api/me/entries', ['course_id' => $courseId])
                ->assertUnprocessable()->assertJsonValidationErrors('course_id');
        }
        $this->assertSame(0, $student->entries()->count());
    }

    public function test_only_the_owner_can_delete_an_entry(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();
        $entry = $owner->entries()->create(['course_id' => $this->course()->id]);
        $url = "/api/me/entries/{$entry->id}";

        $this->actingAs($other)->deleteJson($url)->assertForbidden();
        $this->assertDatabaseHas('timetable_entries', ['id' => $entry->id]);
        $this->actingAs($owner)->deleteJson($url)->assertNoContent();
        $this->assertDatabaseMissing('timetable_entries', ['id' => $entry->id]);
    }

    public function test_logout_ends_the_web_session(): void
    {
        $this->actingAs(User::factory()->create())->postJson('/api/logout')->assertNoContent();
        $this->assertGuest('web');
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/user')->assertUnauthorized();
        $this->getJson('/api/me/entries')->assertUnauthorized();
    }

    private function course(): Course
    {
        return Course::where('code', 'CS101')->firstOrFail();
    }
}
