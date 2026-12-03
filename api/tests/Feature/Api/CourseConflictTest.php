<?php

namespace Tests\Feature\Api;

use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

class CourseConflictTest extends TestCase
{
    use DatabaseTransactions;

    public function test_初期データ30件に教室と時間の重複がない(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_重複する授業の登録は422になる(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_重複する授業への更新は422になる(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_自分自身と同じ教室と時間の更新は成功する(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_部分更新でも重複する授業への変更は拒否される(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_DBは同じ教室と時間の授業の保存を拒否する(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_登録直前に別の授業が保存されても422になる(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_更新直前に別の授業が保存されても422になる(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }
}
