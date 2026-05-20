<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\MetaGeneratorService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use PHPOpenSourceSaver\JWTAuth\Facades\JWTAuth;

class TransController extends Controller
{
    public function __construct(
        protected MetaGeneratorService $meta
    ) {}

    /**
     * GET /api/trans/{kodeMenu}
     * List transactions for a given KODEMENU.
     */
    public function list(Request $request, string $kodeMenu): JsonResponse
    {
        $user = JWTAuth::parseToken()->authenticate();

        $filters = [
            'userId' => $user->USERID,
            'kodeBag' => $user->kodeBag ?? '',
            'period' => $request->get('period', $this->meta->getActivePeriod($user->USERID)),
        ];

        $data = $this->meta->generateList($kodeMenu, $filters);

        return response()->json($data);
    }

    /**
     * GET /api/trans/{kodeMenu}/{myId}
     * Get detail of a single transaction.
     */
    public function detail(Request $request, string $kodeMenu, string $myId): JsonResponse
    {
        $user = JWTAuth::parseToken()->authenticate();

        $data = $this->meta->generateDetail($kodeMenu, $myId, [
            'userId' => $user->USERID,
        ]);

        return response()->json($data);
    }
}