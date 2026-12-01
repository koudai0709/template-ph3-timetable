<?php

namespace Tests\Feature\Api;

use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

class LoginRateLimitTest extends TestCase
{
    use DatabaseTransactions;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withHeader('Origin', 'http://localhost:5173');
    }

    public function test_five_failures_block_the_same_account_even_with_the_correct_password(): void
    {
        $user = User::factory()->create();
        $other = User::factory()->create();
        $this->freezeTime();

        for ($attempt = 1; $attempt <= 5; $attempt++) {
            $this->postJson('/api/login', [
                'email' => $attempt % 2 === 0 ? strtoupper($user->email) : $user->email,
                'password' => 'incorrect',
            ])->assertUnprocessable()->assertJsonValidationErrors('email');
        }

        $this->postJson('/api/login', ['email' => strtoupper($user->email), 'password' => 'incorrect'])
            ->assertStatus(429)->assertHeader('Retry-After', '60');
        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'password'])
            ->assertStatus(429);
        $this->assertGuest('web');

        $this->postJson('/api/login', ['email' => $other->email, 'password' => 'password'])->assertOk();
        $this->assertAuthenticatedAs($other, 'web');
        $this->postJson('/api/logout')->assertNoContent();
        $this->app['auth']->forgetGuards();

        $this->travel(60)->seconds();
        $public = $user->only(['id', 'name', 'email', 'is_admin']);
        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'password'])
            ->assertOk()->assertExactJson($public);
        $this->assertAuthenticatedAs($user, 'web');
        $this->getJson('/api/user')->assertOk()->assertExactJson($public);
    }

    public function test_a_successful_login_resets_prior_failures(): void
    {
        $user = User::factory()->create();
        $failure = ['email' => $user->email, 'password' => 'incorrect'];
        $this->freezeTime();

        for ($attempt = 1; $attempt <= 4; $attempt++) {
            $this->postJson('/api/login', $failure)->assertUnprocessable();
        }

        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'password'])->assertOk();
        $this->postJson('/api/logout')->assertNoContent();

        for ($attempt = 1; $attempt <= 5; $attempt++) {
            $this->postJson('/api/login', $failure)->assertUnprocessable();
        }

        $this->postJson('/api/login', $failure)->assertStatus(429);
    }
}
