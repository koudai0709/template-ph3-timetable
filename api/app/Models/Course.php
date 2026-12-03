<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class Course extends Model
{
    public const SLOT_UNIQUE = 'courses_room_day_period_unique';

    // courses は大学の授業データ。created_at・updated_at の列はない
    protected $table = 'courses';

    protected $fillable = ['code', 'name', 'teacher', 'day', 'period', 'room', 'credits', 'required'];

    public $timestamps = false;

    public function scopeInSlot(Builder $query, string $room, int $day, int $period): Builder
    {
        return $query->where('room', $room)->where('day', $day)->where('period', $period);
    }

    public function roomConflictMessage(): string
    {
        $weekdays = [1 => '月', '火', '水', '木', '金'];
        $weekday = $weekdays[$this->day];

        return "{$this->room} の{$weekday}{$this->period}にはすでに {$this->name} があります";
    }

    public function entries()
    {
        return $this->hasMany(TimetableEntry::class);
    }

    public function reviews()
    {
        return $this->hasMany(Review::class);
    }

    // この授業のお知らせ
    public function announcements()
    {
        return $this->hasMany(Announcement::class);
    }

    // この授業に付いたタグ（中間テーブル course_tag を通る）
    public function tags()
    {
        return $this->belongsToMany(Tag::class);
    }

    // この授業の受講が承認された学生。中間テーブルの名前が決まりどおり（course_user）ではないので指定する
    public function students()
    {
        return $this->belongsToMany(User::class, 'timetable_entries')->wherePivot('status', 'approved');
    }

    // この授業を「気になる」に入れている学生（中間テーブル favorites を通る）
    public function favoritedBy()
    {
        return $this->belongsToMany(User::class, 'favorites');
    }
}
