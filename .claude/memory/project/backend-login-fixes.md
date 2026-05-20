# Backend Login Fixes

## Fixes yang dilakukan untuk login system dengan DBFLPASS

### 1. Struktur Kolom DBFLPASS (SQL Server)
- Kolom menggunakan huruf besar: `USERID`, `UID2`
- Password di-encode Base64 di kolom `UID2`

### 2. Model DBFLPASS (`be-acc/app/Models/DBFLPASS.php`)
- Implements `JWTSubject` interface untuk JWT authentication
- Primary key: `USERID` (string, non-incrementing)
- Connection: `sqlsrv`
- Fillable: `USERID`, `UID2`
- Method `getJWTIdentifier()` dan `getJWTCustomClaims()` wajib di-implement

### 3. LoginController (`be-acc/app/Http/Controllers/LoginController.php`)
- Password verification: `base64_decode($user->UID2) === $request->password`
- Kolom menggunakan huruf besar: `USERID`, `UID2`

### 4. CORS Fix (`be-acc/app/Http/Middleware/CorsMiddleware.php`)
- Custom middleware untuk handle CORS headers
- Allow `*` origin, semua methods, dan headers
- Ditempatkan di `bootstrap/app.php` dengan `api` middleware group

### 5. JWT Config
- Package: `php-open-source-saver/jwt-auth`
- Secret key: `php artisan jwt:secret`
- Auth guard: `api` dengan driver `jwt`
- Provider: `dbflpass` pointing ke model `App\Models\DBFLPASS`

### 6. Server.php Fix
- File `vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php` perlu dibuat manual
- Isi standard Laravel server.php untuk PHP built-in server

### 7. Routes API (`be-acc/routes/api.php`)
- `POST /api/login` - Login endpoint
- `POST /api/logout` - Logout (middleware: auth:api)
- `GET /api/me` - Get current user (middleware: auth:api)
- `POST /api/refresh` - Refresh token (middleware: auth:api)
- Debug route: `GET /api/debug-user/{userid}` - untuk troubleshooting

## File yang Dimodifikasi/Created
- `be-acc/app/Models/DBFLPASS.php` - NEW
- `be-acc/app/Http/Controllers/LoginController.php` - NEW
- `be-acc/app/Http/Middleware/CorsMiddleware.php` - NEW
- `be-acc/config/auth.php` - modified (add api guard + dbflpass provider)
- `be-acc/config/cors.php` - NEW
- `be-acc/routes/api.php` - NEW
- `be-acc/bootstrap/app.php` - modified (add CORS middleware)
- `be-acc/vendor/.../resources/server.php` - NEW