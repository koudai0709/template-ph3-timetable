<?php

namespace Tests\Feature\Api;

use App\Models\Course;
use App\Models\Review;
use App\Models\User;
use Database\Factories\TimetableEntryFactory;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

class ReviewApiTest extends TestCase
{
    use DatabaseTransactions;

    public function test_承認された授業にはレビューを書ける(): void
    {
        $course = $this->course();
        $student = $this->studentFor($course);
        $other = User::factory()->create();
        $otherCourse = Course::where('id', '!=', $course->id)->firstOrFail();
        $before = Review::count();

        $response = $this->actingAs($student)->postJson($this->postUrl($course), [
            'body' => '分かりやすい授業でした。',
            'user_id' => $other->id,
            'course_id' => $otherCourse->id,
        ])->assertCreated();

        $id = $response->json('data.id');
        $this->assertIsInt($id);
        $review = Review::findOrFail($id);
        $response->assertExactJson(['data' => [
            'id' => $id,
            'body' => '分かりやすい授業でした。',
            'author' => $student->name,
            'created_at' => $review->created_at->toISOString(),
        ]]);
        $this->assertDatabaseHas('reviews', [
            'id' => $id, 'user_id' => $student->id, 'course_id' => $course->id, 'body' => '分かりやすい授業でした。',
        ]);
        $this->assertDatabaseCount('reviews', $before + 1);
    }

    public function test_申請中の授業にはレビューを書けない(): void
    {
        $this->assertPostingForbidden('pending');
    }

    public function test_却下された授業にはレビューを書けない(): void
    {
        $this->assertPostingForbidden('rejected');
    }

    public function test_申請していない授業にはレビューを書けない(): void
    {
        $this->assertPostingForbidden(null);
    }

    public function test_ログインしていなければレビューを書けない(): void
    {
        $before = Review::count();
        $this->postJson($this->postUrl($this->course()), ['body' => '感想'])
            ->assertUnauthorized();
        $this->assertDatabaseCount('reviews', $before);
    }

    public function test_同じ授業に2件目は書けない(): void
    {
        $course = $this->course();
        $student = $this->studentFor($course);
        $before = Review::count();
        $url = $this->postUrl($course);

        $first = $this->actingAs($student)->postJson($url, ['body' => '最初の感想'])
            ->assertCreated();
        $this->postJson($url, ['body' => '二つ目の感想'])
            ->assertUnprocessable()->assertJsonValidationErrors('body');

        $this->assertDatabaseCount('reviews', $before + 1);
        $this->assertDatabaseHas('reviews', [
            'id' => $first->json('data.id'), 'user_id' => $student->id, 'course_id' => $course->id, 'body' => '最初の感想',
        ]);
    }

    public function test_本文が1文字なら書ける(): void
    {
        $this->assertBodyAccepted('良');
    }

    public function test_本文が500文字なら書ける(): void
    {
        $this->assertBodyAccepted(str_repeat('あ', 500));
    }

    public function test_本文が501文字なら書けない(): void
    {
        $this->assertBodyRejected(['body' => str_repeat('あ', 501)]);
    }

    public function test_本文が空なら書けない(): void
    {
        $this->assertBodyRejected(['body' => '']);
        $this->assertBodyRejected([]);
        $this->assertBodyRejected(['body' => 123]);
    }

    public function test_本文が空白だけなら書けない(): void
    {
        $this->assertBodyRejected(['body' => " \t\n　"]);
    }

    public function test_存在しない授業にはレビューを書けない(): void
    {
        $before = Review::count();
        $id = Course::max('id') + 1;

        $this->actingAs(User::factory()->create())
            ->postJson("/api/courses/{$id}/reviews", ['body' => '感想'])
            ->assertNotFound();

        $this->assertDatabaseCount('reviews', $before);
    }

    public function test_本人は自分のレビューを消せる(): void
    {
        $review = $this->review();
        $before = Review::count();

        $this->actingAs($review->user)->deleteJson("/api/reviews/{$review->id}")
            ->assertNoContent();

        $this->assertModelMissing($review);
        $this->assertDatabaseCount('reviews', $before - 1);
    }

    public function test_学生は他人のレビューを消せない(): void
    {
        $review = $this->review();
        $before = Review::count();

        $this->actingAs(User::factory()->create())->deleteJson("/api/reviews/{$review->id}")
            ->assertForbidden();

        $this->assertModelExists($review);
        $this->assertDatabaseCount('reviews', $before);
    }

    public function test_職員はどのレビューも消せる(): void
    {
        $review = $this->review();
        $before = Review::count();

        $this->actingAs(User::factory()->admin()->create())->deleteJson("/api/reviews/{$review->id}")
            ->assertNoContent();

        $this->assertModelMissing($review);
        $this->assertDatabaseCount('reviews', $before - 1);
    }

    public function test_ログインしていなければレビューを消せない(): void
    {
        $review = $this->review();
        $before = Review::count();

        $this->deleteJson("/api/reviews/{$review->id}")->assertUnauthorized();

        $this->assertModelExists($review);
        $this->assertDatabaseCount('reviews', $before);
    }

    public function test_存在しないレビューは消せない(): void
    {
        $review = $this->review();
        $before = Review::count();
        $id = Review::max('id') + 1;

        $this->actingAs($review->user)->deleteJson("/api/reviews/{$id}")->assertNotFound();

        $this->assertModelExists($review);
        $this->assertDatabaseCount('reviews', $before);
    }

    public function test_course_detail_returns_review_permission_for_each_viewer(): void
    {
        $course = $this->course();
        $url = "/api/courses/{$course->id}";
        $approved = $this->studentFor($course);
        $pending = $this->studentFor($course, 'pending');
        $this->review();

        $this->getJson($url)->assertOk()
            ->assertJsonStructure(['data' => ['id', 'tags', 'reviews']])
            ->assertJsonPath('data.can_review', false)
            ->assertJsonPath('data.review_unavailable_reason', 'guest');

        $this->actingAs($approved, 'sanctum')->getJson($url)->assertOk()
            ->assertJsonPath('data.can_review', true)
            ->assertJsonPath('data.review_unavailable_reason', null);

        $approved->reviews()->create(['course_id' => $course->id, 'body' => '私のレビュー']);
        $this->getJson($url)->assertOk()
            ->assertJsonPath('data.can_review', false)
            ->assertJsonPath('data.review_unavailable_reason', 'already_reviewed');

        $this->actingAs($pending, 'sanctum')->getJson($url)->assertOk()
            ->assertJsonPath('data.can_review', false)
            ->assertJsonPath('data.review_unavailable_reason', 'not_approved');

        $this->getJson('/api/courses')->assertOk()
            ->assertJsonMissingPath('data.0.can_review')
            ->assertJsonMissingPath('data.0.review_unavailable_reason');
    }

    private function course(): Course
    {
        return Course::where('code', 'CS101')->firstOrFail();
    }

    private function postUrl(Course $course): string
    {
        return "/api/courses/{$course->id}/reviews";
    }

    private function studentFor(Course $course, ?string $status = 'approved'): User
    {
        $student = User::factory()->create();
        if ($status !== null) {
            TimetableEntryFactory::new()->create([
                'user_id' => $student->id,
                'course_id' => $course->id,
                'status' => $status,
            ]);
        }

        return $student;
    }

    private function assertPostingForbidden(?string $status): void
    {
        $course = $this->course();
        $student = $this->studentFor($course, $status);
        $before = Review::count();

        $this->actingAs($student)->postJson($this->postUrl($course), ['body' => '感想'])
            ->assertForbidden();
        $this->postJson($this->postUrl($course), ['body' => ''])
            ->assertForbidden()->assertJsonMissingPath('errors');

        $this->assertDatabaseCount('reviews', $before);
    }

    private function assertBodyAccepted(string $body): void
    {
        $course = $this->course();
        $student = $this->studentFor($course);
        $before = Review::count();

        $this->actingAs($student)->postJson($this->postUrl($course), ['body' => $body])
            ->assertCreated()->assertJsonPath('data.body', $body);

        $this->assertDatabaseHas('reviews', ['user_id' => $student->id, 'course_id' => $course->id, 'body' => $body]);
        $this->assertDatabaseCount('reviews', $before + 1);
    }

    private function assertBodyRejected(array $payload): void
    {
        $course = $this->course();
        $student = $this->studentFor($course);
        $before = Review::count();

        $this->actingAs($student)->postJson($this->postUrl($course), $payload)
            ->assertUnprocessable()->assertJsonValidationErrors('body');

        $this->assertDatabaseCount('reviews', $before);
    }

    private function review(): Review
    {
        $course = $this->course();

        return $this->studentFor($course)->reviews()->create([
            'course_id' => $course->id,
            'body' => '削除テスト用のレビュー',
        ]);
    }
}
