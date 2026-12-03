<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement('LOCK TABLE courses IN SHARE ROW EXCLUSIVE MODE');

        DB::table('courses')->where('code', 'ART100')
            ->where('room', 'B101')->where('day', 4)->where('period', 1)
            ->update(['room' => 'J302']);

        Schema::table('courses', function (Blueprint $table) {
            $table->unique(['room', 'day', 'period'], 'courses_room_day_period_unique');
        });
    }

    public function down(): void
    {
        Schema::table('courses', function (Blueprint $table) {
            $table->dropUnique('courses_room_day_period_unique');
        });
        // 解消した初期データの重複は戻さない。
    }
};
