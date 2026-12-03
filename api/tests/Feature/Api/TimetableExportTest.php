<?php

namespace Tests\Feature\Api;

use App\Models\Course;
use App\Models\User;
use Database\Factories\CourseFactory;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class TimetableExportTest extends TestCase
{
    use DatabaseTransactions;

    public function test_教務課の職員はCSVを取得できる(): void
    {
        $before = Course::orderBy('id')->get()->toArray();
        $this->signInAsAcademicOffice();

        $response = $this->getJson('/api/courses/export')
            ->assertOk()->assertDownload('timetable.csv')
            ->assertHeader('Content-Type', 'text/csv; charset=UTF-8');

        $rows = $this->rows($response);
        $this->assertCount(count($before) + 1, $rows);
        $this->assertSame($before, Course::orderBy('id')->get()->toArray());

        $this->getJson('/api/courses/'.$before[0]['id'])->assertOk();
    }

    public function test_未ログインではCSVを取得できない(): void
    {
        $this->getJson('/api/courses/export')->assertUnauthorized();
    }

    public function test_学生はCSVを取得できない(): void
    {
        $this->actingAs(User::factory()->create());
        $this->getJson('/api/courses/export')->assertForbidden();
    }

    public function test_教務課以外の職員はCSVを取得できない(): void
    {
        $this->actingAs(User::factory()->admin()->create(['email' => 'faculty@example.test']));
        $this->getJson('/api/courses/export?day=9')->assertForbidden();
    }

    public function test_CSVの見出しと列数が正しい(): void
    {
        $this->signInAsAcademicOffice();
        $rows = $this->rows($this->getJson('/api/courses/export')->assertOk());

        $this->assertSame(['授業コード', '授業名', '担当', '曜日', '時限', '教室', '単位'], $rows[0]);
        foreach ($rows as $row) {
            $this->assertCount(7, $row);
        }
    }

    public function test_曜日が日本語で出力され正しい順番に並ぶ(): void
    {
        $fixtures = [
            ['code' => 'ZZX903', 'day' => 2, 'period' => 1, 'room' => 'C201'],
            ['code' => 'ZZX902', 'day' => 1, 'period' => 2, 'room' => 'B102'],
            ['code' => 'ZZX901', 'day' => 1, 'period' => 2, 'room' => 'C201'],
            ['code' => 'ZZX904', 'day' => 1, 'period' => 1, 'room' => 'B102'],
        ];
        foreach ($fixtures as $fixture) {
            CourseFactory::new()->create($fixture);
        }

        $this->signInAsAcademicOffice();
        $rows = array_slice($this->rows($this->getJson('/api/courses/export')->assertOk()), 1);

        $this->assertSame(['月', '火', '水', '木', '金'], array_values(array_unique(array_column($rows, 3))));
        $codes = array_column($rows, 0);
        $this->assertSame(
            ['ZZX904', 'ZZX901', 'ZZX902', 'ZZX903'],
            array_values(array_intersect($codes, array_column($fixtures, 'code'))),
        );
    }

    public function test_曜日を指定すると該当する授業だけが出力される(): void
    {
        $this->signInAsAcademicOffice();
        $rows = array_slice($this->rows($this->getJson('/api/courses/export?day=2')->assertOk()), 1);

        $this->assertNotEmpty($rows);
        $this->assertSame(['火'], array_values(array_unique(array_column($rows, 3))));
        $expected = Course::where('day', 2)->pluck('code')->all();
        $this->assertEqualsCanonicalizing($expected, array_column($rows, 0));
    }

    public function test_不正な曜日を指定すると422になる(): void
    {
        $this->signInAsAcademicOffice();
        foreach (['0', '6', 'abc', '1.5', ''] as $day) {
            $this->getJson('/api/courses/export?day='.$day)
                ->assertUnprocessable()->assertJsonValidationErrors('day');
        }
        $this->getJson('/api/courses/export?day%5B%5D=1')
            ->assertUnprocessable()->assertJsonValidationErrors('day');
    }

    public function test_担当未定の授業は担当が空欄になる(): void
    {
        $course = CourseFactory::new()->create(['teacher' => null]);
        $this->signInAsAcademicOffice();
        $rows = $this->rows($this->getJson('/api/courses/export')->assertOk());

        $this->assertSame('', $this->courseRow($rows, $course->code)[2]);
    }

    public function test_カンマと引用符と改行があっても列がずれない(): void
    {
        $name = "演習, \"基礎\"\n応用";
        $teacher = '担当, "非常勤"';
        $course = CourseFactory::new()->create([
            'name' => $name, 'teacher' => $teacher, 'day' => 2, 'period' => 6, 'room' => 'A101',
        ]);
        $this->signInAsAcademicOffice();
        $rows = $this->rows($this->getJson('/api/courses/export')->assertOk());

        $this->assertSame(
            [$course->code, $name, $teacher, '火', '6', 'A101', '2'],
            $this->courseRow($rows, $course->code),
        );
    }

    public function test_数式として扱われる文字列が無害化される(): void
    {
        $first = CourseFactory::new()->create(['name' => '=1+1', 'teacher' => '+2', 'room' => 'B102']);
        $second = CourseFactory::new()->create(['name' => '-3', 'teacher' => '@sample', 'room' => 'C201']);
        $this->signInAsAcademicOffice();
        $rows = $this->rows($this->getJson('/api/courses/export')->assertOk());

        $this->assertSame(["'=1+1", "'+2"], array_slice($this->courseRow($rows, $first->code), 1, 2));
        $this->assertSame(["'-3", "'@sample"], array_slice($this->courseRow($rows, $second->code), 1, 2));
        $this->assertDatabaseHas('courses', ['id' => $first->id, 'name' => '=1+1', 'teacher' => '+2']);
        $this->assertDatabaseHas('courses', ['id' => $second->id, 'name' => '-3', 'teacher' => '@sample']);
    }

    private function signInAsAcademicOffice(): void
    {
        $staff = User::where('email', 'admin@example.com')->first()
            ?? User::factory()->admin()->create(['email' => 'admin@example.com']);
        $this->actingAs($staff);
    }

    private function rows(TestResponse $response): array
    {
        $body = $response->streamedContent();
        $this->assertTrue(mb_check_encoding($body, 'UTF-8'));
        $stream = fopen('php://temp', 'w+');
        fwrite($stream, $body);
        rewind($stream);

        $rows = [];
        while (($row = fgetcsv($stream, escape: '')) !== false) {
            $rows[] = $row;
        }
        fclose($stream);

        return $rows;
    }

    private function courseRow(array $rows, string $code): array
    {
        foreach ($rows as $row) {
            if ($row[0] === $code) {
                return $row;
            }
        }

        $this->fail("CSVに授業コード {$code} がありません。");
    }
}
