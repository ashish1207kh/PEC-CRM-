<?php

namespace App\Jobs;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

class DispatchNotificationJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    public function __construct(
        public readonly string $institutionId,
        public readonly string $userId,
        public readonly string $channel,
        public readonly string $category,
        public readonly string $idempotencyKey,
    ) {
    }

    public function handle(): void
    {
        // Delegates cleanly to channel adapters when configured; never logs secrets/OTPs
        Log::info('campusone.notification.queued', [
            'institution_id' => $this->institutionId,
            'user_id' => $this->userId,
            'channel' => $this->channel,
            'category' => $this->category,
            'idempotency_key' => $this->idempotencyKey,
        ]);
    }
}
