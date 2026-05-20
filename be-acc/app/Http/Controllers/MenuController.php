<?php

namespace App\Http\Controllers;

use App\Models\MENU;
use App\Models\FLMENU;
use Illuminate\Http\Request;
use PHPOpenSourceSaver\JWTAuth\Facades\JWTAuth;

class MenuController extends Controller
{
    /**
     * Get menus for authenticated user based on DBFLMENU access rights
     */
    public function index(Request $request)
    {
        $user = JWTAuth::parseToken()->authenticate();

        // Get user's accessible menus from DBFLMENU where HASACCESS = 1
        // L1 contains the KODEMENU from DBMENU
        $userMenuCodes = FLMENU::where('USERID', $user->USERID)
            ->where('HASACCESS', 1)
            ->pluck('L1')
            ->toArray();

        // Get menu details from DBMENU (using MENU model which maps to DBMENU table)
        $menus = MENU::whereIn('KODEMENU', $userMenuCodes)
            ->orderBy('OL')
            ->get()
            ->map(function ($menu) {
                return [
                    'id' => trim($menu->KODEMENU),
                    'label' => trim($menu->Keterangan),
                    'icon' => trim($menu->icon ?? 'file-text'),
                    'path' => '/' . trim(strtolower($menu->routename ?? $menu->KODEMENU)),
                ];
            })
            ->toArray();

        return response()->json([
            'success' => true,
            'menus' => $menus,
        ]);
    }
}