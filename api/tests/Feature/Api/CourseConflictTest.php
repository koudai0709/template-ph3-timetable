<?php

namespace Tests\Feature\Api;

use App\Models\Course;
use App\Models\User;
use Closure;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class CourseConflictTest extends TestCase
{
    use DatabaseTransactions;

    public function test_初期データ30件に教室と時間の重複がない(): void
    {
        $courses = Course::whereBetween('id', [1, 30])->get();
        $this->assertCount(30, $courses);

        $slots = $courses->map(fn (Course $course) => [$course->room, $course->day, $course->period]);
        $this->assertCount(30, $slots->unique());
    }

    public function test_重複する授業の登録は422になる(): void
    {
        $before = Course::count();
        $this->signInAsStaff();
        $this->postJson('/api/courses', $this->courseData([
            'room' => 'J201', 'day' => 1, 'period' => 1,
        ]))->assertUnprocessable()->assertJsonPath('errors.room.0', 'J201 の月1にはすでに プログラミング入門 があります');
        $this->assertDatabaseCount('courses', $before);
    }

    public function test_重複する授業への更新は422になる(): void
    {
        $course = Course::create($this->courseData());
        $before = $course->fresh()->getAttributes();
        $this->signInAsStaff();
        $this->patchJson("/api/courses/{$course->id}", [
            'room' => 'J201', 'day' => 1, 'period' => 1,
        ])->assertUnprocessable()->assertJsonPath('errors.room.0', 'J201 の月1にはすでに プログラミング入門 があります');
        $this->assertSame($before, $course->fresh()->getAttributes());
    }

    public function test_自分自身と同じ教室と時間の更新は成功する(): void
    {
        $course = Course::create($this->courseData());
        $this->signInAsStaff();
        $this->patchJson("/api/courses/{$course->id}", [
            'room' => 'J302', 'day' => 5, 'period' => 6, 'credits' => 4,
        ])->assertOk()->assertJsonPath('data.credits', 4);
        $this->assertDatabaseHas('courses', ['id' => $course->id, 'room' => 'J302', 'day' => 5, 'period' => 6, 'credits' => 4]);
    }

    public function test_部分更新でも重複する授業への変更は拒否される(): void
    {
        $course = Course::create($this->courseData(['day' => 1, 'period' => 1]));
        $before = $course->fresh()->getAttributes();
        $this->signInAsStaff();
        $this->patchJson("/api/courses/{$course->id}", ['room' => 'J201'])
            ->assertUnprocessable()->assertJsonPath('errors.room.0', 'J201 の月1にはすでに プログラミング入門 があります');
        $this->assertSame($before, $course->fresh()->getAttributes());
    }

    public function test_DBは同じ教室と時間の授業の保存を拒否する(): void
    {
        $course = Course::create($this->courseData());
        try {
            DB::transaction(fn () => Course::create($this->courseData(['code' => 'ZZC902'])));
            $this->fail('DBが同じ教室・曜日・時限の保存を許可しました。');
        } catch (QueryException $exception) {
            $this->assertSame('23505', $exception->errorInfo[0]);
            $this->assertStringContainsString('"courses_room_day_period_unique"', $exception->errorInfo[2]);
        }
        $this->assertSame([$course->id], Course::where('room', 'J302')->where('day', 5)->where('period', 6)->pluck('id')->all());
    }

    public function test_登録直前に別の授業が保存されても422になる(): void
    {
        $this->signInAsStaff();
        $this->withCompetingSave('creating', function (): void {
            $this->postJson('/api/courses', $this->courseData())
                ->assertUnprocessable()->assertJsonPath('errors.room.0', 'J302 の金6にはすでに 先に保存された授業 があります');
            $this->assertSame(['ZZC902'], $this->competingSlotCodes());
            $this->assertDatabaseMissing('courses', ['code' => 'ZZC901']);
        });
    }

    public function test_更新直前に別の授業が保存されても422になる(): void
    {
        $course = Course::create($this->courseData(['room' => 'B102']));
        $before = $course->fresh()->getAttributes();
        $this->signInAsStaff();
        $this->withCompetingSave('updating', function () use ($course, $before): void {
            $this->patchJson("/api/courses/{$course->id}", ['room' => 'J302', 'credits' => 4])
                ->assertUnprocessable()->assertJsonPath('errors.room.0', 'J302 の金6にはすでに 先に保存された授業 があります');
            $this->assertSame(['ZZC902'], $this->competingSlotCodes());
            $this->assertSame($before, $course->fresh()->getAttributes());
        });
    }

    private function signInAsStaff(): void
    {
        $this->actingAs(User::factory()->admin()->create());
    }

    private function courseData(array $overrides = []): array
    {
        return array_replace([
            'code' => 'ZZC901', 'name' => '競合テスト用授業', 'teacher' => null,
            'room' => 'J302', 'day' => 5, 'period' => 6, 'credits' => 2, 'required' => false,
        ], $overrides);
    }

    private function competingSlotCodes(): array
    {
        return Course::where('room', 'J302')->where('day', 5)->where('period', 6)->pluck('code')->all();
    }

    private function withCompetingSave(string $event, Closure $verify): void
    {
        $connection = DB::connection();
        $contender = DB::build(array_replace($connection->getConfig(), ['name' => 'course-conflict-contender']));
        $dispatcher = Course::getEventDispatcher();
        $listener = clone $dispatcher;
        $winnerId = null;
        $listener->listen('eloquent.'.$event.': '.Course::class, function () use ($contender, &$winnerId): void {
            $winnerId = $contender->table('courses')->insertGetId(
                $this->courseData(['code' => 'ZZC902', 'name' => '先に保存された授業']),
            );
        });
        Course::setEventDispatcher($listener);

        try {
            $verify();
        } finally {
            Course::setEventDispatcher($dispatcher);
            if ($winnerId !== null) {
                $contender->table('courses')->where('id', $winnerId)->delete();
            }
            DB::purge($contender->getName());
        }
    }
}
