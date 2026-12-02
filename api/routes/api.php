<?php

use App\Http\Controllers\Api\CourseController;
use App\Http\Controllers\Api\ReviewController;
use App\Http\Controllers\Api\SessionController;
use App\Http\Controllers\Api\TimetableEntryController;
use Illuminate\Support\Facades\Route;

// ここに書いたルートは、URL の頭に /api が付く（/user なら /api/user）。
// W5 から、画面（React）に JSON を返すルートをここに足していく。

Route::get('/courses', [CourseController::class, 'index']);
Route::get('/courses/{course}', [CourseController::class, 'show'])->whereNumber('course');

Route::post('/login', [SessionController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/courses/export', [CourseController::class, 'export']);
    Route::post('/courses', [CourseController::class, 'store']);
    Route::patch('/courses/{course}', [CourseController::class, 'update'])->whereNumber('course');
    Route::post('/courses/{course}/reviews', [ReviewController::class, 'store'])->whereNumber('course');
    Route::delete('/reviews/{review}', [ReviewController::class, 'destroy'])->whereNumber('review');
    Route::post('/logout', [SessionController::class, 'logout']);
    Route::get('/user', [SessionController::class, 'user']);
    Route::get('/me/entries', [TimetableEntryController::class, 'index']);
    Route::post('/me/entries', [TimetableEntryController::class, 'store']);
    Route::delete('/me/entries/{entry}', [TimetableEntryController::class, 'destroy'])->whereNumber('entry');
});
