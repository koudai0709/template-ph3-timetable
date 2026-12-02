<?php

namespace App\Http\Resources;

use App\Models\Review;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Gate;

class CourseResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $permission = $this->resource->relationLoaded('reviews') ? $this->reviewPermission($request) : [];

        return [
            'id' => (int) $this->id,
            'code' => $this->code,
            'name' => $this->name,
            'teacher' => $this->teacher,
            'day' => (int) $this->day,
            'period' => (int) $this->period,
            'room' => $this->room,
            'credits' => (int) $this->credits,
            'required' => (bool) $this->required,
            'tags' => $this->whenLoaded('tags', fn () => $this->tags->pluck('name')->values()->all()),
            'reviews' => ReviewResource::collection($this->whenLoaded('reviews')),
            ...$permission,
        ];
    }

    private function reviewPermission(Request $request): array
    {
        $user = $request->user('sanctum');
        $reason = match (true) {
            $user === null => 'guest',
            Gate::forUser($user)->denies('create', [Review::class, $this->resource]) => 'not_approved',
            $this->reviews->contains('user_id', $user->id) => 'already_reviewed',
            default => null,
        };

        return ['can_review' => $reason === null, 'review_unavailable_reason' => $reason];
    }
}
