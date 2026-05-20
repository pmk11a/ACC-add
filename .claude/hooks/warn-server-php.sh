#!/bin/bash
# warn-server-php.sh
# Claude Code pre-tool hook — warns when editing/writing server.php path
#
# Usage: warn-server-php.sh <tool> <file_path>
#
# Exit 0 = proceed
# Exit 1 = block (show warning, user must say "YES server.php path correct" to override)
#
# Reference: memory/feedback/laravel-server-php-path-pattern.md

TOOL="$1"
FILE="$2"

if [[ "$FILE" == *"vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php"* ]]; then
    echo ""
    echo "⚠️  WARNING: You are about to edit server.php"
    echo ""
    echo "Path from vendor/laravel/framework/src/Illuminate/Foundation/resources/"
    echo "to be-acc/ root MUST be 7 levels up (NOT 5 or 6):"
    echo ""
    echo "  CORRECT:   dirname(dirname(dirname(dirname(dirname(dirname(dirname(__DIR__)))))));"
    echo "  WRONG:     dirname(dirname(dirname(dirname(dirname(__DIR__)))));   ← 5 levels = FAIL"
    echo "  WRONG:     dirname(dirname(dirname(dirname(dirname(dirname(__DIR__)))))); ← 6 levels = FAIL"
    echo ""
    echo "  \$beAccRoot     = dirname(...7x...(__DIR__));"
    echo "  \$vendorAutoload = \$beAccRoot . '/vendor/autoload.php';"
    echo "  \$bootstrapApp   = \$beAccRoot . '/bootstrap/app.php';"
    echo "  \$maintenance    = \$beAccRoot . '/storage/framework/maintenance.php';"
    echo ""
    echo "Verify command: php -r \"echo realpath('D:/TestLaB/Acc/be-acc/vendor/laravel/framework/src/Illuminate/Foundation/resources/' . '/../../../../../vendor/autoload.php');\""
    echo "Expected output: D:/TestLaB/Acc/be-acc/vendor/autoload.php"
    echo ""
    echo "Reference: memory/feedback/laravel-server-php-path-pattern.md"
    echo ""
    echo "To proceed, say: YES server.php path correct"
    echo ""
    exit 1  # non-zero = blocked, user must override
fi

exit 0  # not server.php, allow