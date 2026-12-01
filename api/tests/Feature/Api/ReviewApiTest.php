<?php

namespace Tests\Feature\Api;

use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

class ReviewApiTest extends TestCase
{
    use DatabaseTransactions;

    public function test_承認された授業にはレビューを書ける(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_申請中の授業にはレビューを書けない(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_却下された授業にはレビューを書けない(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_申請していない授業にはレビューを書けない(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_ログインしていなければレビューを書けない(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_同じ授業に2件目は書けない(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_本文が1文字なら書ける(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_本文が500文字なら書ける(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_本文が501文字なら書けない(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_本文が空なら書けない(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_本文が空白だけなら書けない(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_存在しない授業にはレビューを書けない(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_本人は自分のレビューを消せる(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_学生は他人のレビューを消せない(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_職員はどのレビューも消せる(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_ログインしていなければレビューを消せない(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_存在しないレビューは消せない(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }
}
