<?php

namespace Tests\Feature\Api;

use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

class TimetableExportTest extends TestCase
{
    use DatabaseTransactions;

    public function test_教務課の職員はCSVを取得できる(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_未ログインではCSVを取得できない(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_学生はCSVを取得できない(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_教務課以外の職員はCSVを取得できない(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_CSVの見出しと列数が正しい(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_曜日が日本語で出力され正しい順番に並ぶ(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_曜日を指定すると該当する授業だけが出力される(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_不正な曜日を指定すると422になる(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_担当未定の授業は担当が空欄になる(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_カンマと引用符と改行があっても列がずれない(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }

    public function test_数式として扱われる文字列が無害化される(): void
    {
        $this->markTestIncomplete('まだ書いていない');
    }
}
