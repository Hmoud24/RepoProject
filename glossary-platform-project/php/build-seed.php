<?php
declare(strict_types=1);


// تعمل الأداة من سطر الأوامر فقط، فلا تُنفَّذ إن وصل إليها أحد عبر المتصفح
if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("This tool can only run from the command line.\n");
}

if (!function_exists('array_is_list')) {
    function array_is_list(array $array): bool
    {
        $expected = 0;
        foreach ($array as $key => $_) {
            if ($key !== $expected++) {
                return false;
            }
        }
        return true;
    }
}

// الحدود نفسها المطبقة في لوحة التحكم وقيود قاعدة البيانات
const LIMITS = [
    'category' => 40,
    'shortName' => 40,
    'name' => 100,
    'section' => 2000,
    'listItem' => 200,
    'sourceTitle' => 150,
    'sourceUrl' => 500,
    'codeTitle' => 150,
    'code' => 3000,
    'quizText' => 300,
    'option' => 200,
];

const ID_PATTERN = '/^[a-z0-9-]{1,60}$/';
const DATE_PATTERN = '/^\d{4}-\d{2}-\d{2}$/';
const QUIZ_MIN = 3;
const QUIZ_MAX = 5;
const OPTIONS_MIN = 2;
const OPTIONS_MAX = 6;

// الأقسام النصية ثنائية اللغة. قسما usedIn والمصادر لهما بنية خاصة ويُتحققان منفصلين
const TEXT_SECTIONS = [
    'purpose',
    'problem',
    'function',
    'benefits',
    'howToUse',
    'alternatives',
    'pricing',
    'opinion',
];

function main(array $argv): int
{
    $root = dirname(__DIR__);
    $input = $argv[1] ?? $root . '/data/seed-terms.json';
    $output = $argv[2] ?? $root . '/data/seed.sql';

    if (!is_file($input)) {
        fwrite(STDERR, "Input file not found: $input\n");
        return 1;
    }

    try {
        $terms = json_decode((string) file_get_contents($input), true, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException $e) {
        fwrite(STDERR, "Invalid JSON in $input: " . $e->getMessage() . "\n");
        return 1;
    }

    if (!is_array($terms) || !array_is_list($terms)) {
        fwrite(STDERR, "The JSON file must contain a list of terms.\n");
        return 1;
    }

    $errors = [];
    $seenIds = [];
    $statements = [];

    foreach ($terms as $index => $term) {
        $position = $index + 1;
        $id = is_array($term) && is_string($term['id'] ?? null) ? $term['id'] : '?';

        $termErrors = validateTerm($term);

        // المعرّف يجب أن يكون فريداً داخل الملف، لأن قاعدة البيانات تعتبره المفتاح الأساسي
        if (isset($seenIds[$id])) {
            $termErrors[] = "duplicate id (also used by term #{$seenIds[$id]})";
        }
        $seenIds[$id] = $position;

        if ($termErrors) {
            foreach ($termErrors as $message) {
                $errors[] = "term #$position ($id): $message";
            }
            continue;
        }

        $statements[] = buildInsert($term);
        echo "[OK] $id\n";
    }

    if ($errors) {
        foreach ($errors as $message) {
            fwrite(STDERR, "[ERROR] $message\n");
        }
        fwrite(STDERR, "\nNo file was written. Fix the errors above and run again.\n");
        return 1;
    }

    $header = [
        '-- ==========================================================================',
        '-- بيانات أولية (تم توليدها بواسطة php/build-seed.php)',
        '-- المصدر: data/seed-terms.json',
        '-- شغّل هذا الملف مرة واحدة من SQL Editor.',
        '-- on conflict do nothing: لن يُكتب فوق مصطلح موجود بنفس المعرّف.',
        '-- ==========================================================================',
        '',
    ];

    if (file_put_contents($output, implode("\n", array_merge($header, $statements))) === false) {
        fwrite(STDERR, "Could not write $output\n");
        return 1;
    }

    echo "\nWrote " . count($statements) . " term(s) to $output\n";
    return 0;
}

// يعيد قائمة الأخطاء في المصطلح، والقائمة الفارغة تعني أنه سليم
function validateTerm(mixed $term): array
{
    if (!is_array($term)) {
        return ['term must be a JSON object'];
    }

    $errors = [];

    $id = $term['id'] ?? null;
    if (!is_string($id) || !preg_match(ID_PATTERN, $id)) {
        $errors[] = 'id must be 1-60 characters: lowercase letters, digits and hyphens only';
    }

    if (!isLengthBetween($term['category'] ?? null, 1, LIMITS['category'])) {
        $errors[] = 'category is required (max ' . LIMITS['category'] . ' characters)';
    }

    $shortName = $term['short_name'] ?? null;
    if ($shortName !== null && !(is_string($shortName) && mb_strlen($shortName) <= LIMITS['shortName'])) {
        $errors[] = 'short_name must be a string of max ' . LIMITS['shortName'] . ' characters';
    }

    if (!isBilingual($term['name'] ?? null, LIMITS['name'])) {
        $errors[] = 'name needs non-empty "ar" and "en" (max ' . LIMITS['name'] . ' characters each)';
    }

    if (!is_bool($term['published'] ?? null)) {
        $errors[] = 'published must be true or false';
    }

    $updatedAt = $term['updated_at'] ?? null;
    if ($updatedAt !== null && !isValidDate($updatedAt)) {
        $errors[] = 'updated_at must be a date in YYYY-MM-DD format';
    }

    $errors = array_merge($errors, validateSections($term['sections'] ?? null));
    $errors = array_merge($errors, validateCodeExamples($term['code_examples'] ?? []));
    $errors = array_merge($errors, validateQuiz($term['quiz'] ?? null));

    // سلسلة "$j$" تُستخدم فاصلاً في SQL، فإن ظهرت داخل البيانات ينكسر الأمر
    $encoded = json_encode($term, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    if (str_contains($encoded, '$j$')) {
        $errors[] = 'content must not contain the sequence $j$';
    }

    return $errors;
}

function validateSections(mixed $sections): array
{
    if (!is_array($sections)) {
        return ['sections must be an object'];
    }

    $errors = [];

    if (!isBilingual($sections['definition'] ?? null, LIMITS['section'])) {
        $errors[] = 'definition is required in Arabic and English';
    }

    foreach (TEXT_SECTIONS as $key) {
        if (!isOptionalBilingual($sections[$key] ?? null, LIMITS['section'])) {
            $errors[] = "$key must be an object with ar/en text of max " . LIMITS['section'] . ' characters';
        }
    }

    $usedIn = $sections['usedIn'] ?? null;
    if (
        $usedIn !== null && !(
            is_array($usedIn)
            && isStringList($usedIn['ar'] ?? [], LIMITS['listItem'])
            && isStringList($usedIn['en'] ?? [], LIMITS['listItem'])
        )
    ) {
        $errors[] = 'usedIn must be an object with ar/en lists of short texts';
    }

    $sources = $sections['sources'] ?? [];
    if (!is_array($sources) || !array_is_list($sources)) {
        $errors[] = 'sources must be a list';
    } else {
        foreach ($sources as $i => $source) {
            $n = $i + 1;
            if (
                !is_array($source)
                || !isLengthBetween($source['title'] ?? null, 1, LIMITS['sourceTitle'])
                || !isHttpUrl($source['url'] ?? null)
            ) {
                $errors[] = "source #$n needs a title and a valid http(s) URL";
            }
        }
    }

    return $errors;
}

function validateCodeExamples(mixed $examples): array
{
    if (!is_array($examples) || !array_is_list($examples)) {
        return ['code_examples must be a list'];
    }

    $errors = [];
    foreach ($examples as $i => $example) {
        $n = $i + 1;
        if (!is_array($example)) {
            $errors[] = "code example #$n must be an object";
            continue;
        }
        $title = $example['title'] ?? null;
        $titleOk = $title === null
            || (is_string($title) && mb_strlen($title) <= LIMITS['codeTitle'])
            || isOptionalBilingual($title, LIMITS['codeTitle']);
        if (!$titleOk) {
            $errors[] = "code example #$n: title is too long or malformed";
        }
        if (!isLengthBetween($example['code'] ?? null, 1, LIMITS['code'])) {
            $errors[] = "code example #$n: code is required (max " . LIMITS['code'] . ' characters)';
        }
    }
    return $errors;
}

function validateQuiz(mixed $quiz): array
{
    if (!is_array($quiz) || !array_is_list($quiz) || count($quiz) < QUIZ_MIN || count($quiz) > QUIZ_MAX) {
        return ['quiz must have ' . QUIZ_MIN . '-' . QUIZ_MAX . ' questions'];
    }

    $errors = [];
    foreach ($quiz as $i => $question) {
        $n = $i + 1;
        if (!is_array($question)) {
            $errors[] = "quiz question $n must be an object";
            continue;
        }

        if (!isBilingual($question['question'] ?? null, LIMITS['quizText'])) {
            $errors[] = "quiz question $n: question text is required in Arabic and English";
        }

        $options = $question['options'] ?? null;
        $ar = is_array($options) ? ($options['ar'] ?? null) : null;
        $en = is_array($options) ? ($options['en'] ?? null) : null;

        $optionsOk = isStringList($ar, LIMITS['option'])
            && isStringList($en, LIMITS['option'])
            && count($ar) === count($en)
            && count($ar) >= OPTIONS_MIN
            && count($ar) <= OPTIONS_MAX;
        if (!$optionsOk) {
            $errors[] = "quiz question $n: each language needs " . OPTIONS_MIN . '-' . OPTIONS_MAX
                . ' non-empty options, with equal counts';
        }

        $answer = $question['answerIndex'] ?? null;
        $optionCount = is_array($ar) ? count($ar) : 0;
        if (!is_int($answer) || $answer < 0 || $answer >= $optionCount) {
            $errors[] = "quiz question $n: answerIndex must be a valid option number";
        }
    }
    return $errors;
}

// ---------- مساعدات التحقق ----------

function isLengthBetween(mixed $value, int $min, int $max): bool
{
    if (!is_string($value)) {
        return false;
    }
    $length = mb_strlen(trim($value));
    return $length >= $min && $length <= $max;
}

// نص ثنائي اللغة إلزامي: ar و en كلاهما غير فارغ وضمن الحد
function isBilingual(mixed $value, int $max): bool
{
    return is_array($value)
        && isLengthBetween($value['ar'] ?? null, 1, $max)
        && isLengthBetween($value['en'] ?? null, 1, $max);
}

// نص ثنائي اللغة اختياري: الغائب والفارغ مقبولان، والموجود يجب أن يكون نصاً ضمن الحد
function isOptionalBilingual(mixed $value, int $max): bool
{
    if ($value === null) {
        return true;
    }
    if (!is_array($value)) {
        return false;
    }
    foreach (['ar', 'en'] as $lang) {
        if (isset($value[$lang]) && !(is_string($value[$lang]) && mb_strlen($value[$lang]) <= $max)) {
            return false;
        }
    }
    return true;
}

// قائمة نصوص قصيرة، كل عنصر غير فارغ وضمن الحد
function isStringList(mixed $value, int $max): bool
{
    if (!is_array($value) || !array_is_list($value)) {
        return false;
    }
    foreach ($value as $item) {
        if (!isLengthBetween($item, 1, $max)) {
            return false;
        }
    }
    return true;
}

function isHttpUrl(mixed $url): bool
{
    if (!is_string($url) || mb_strlen($url) > LIMITS['sourceUrl']) {
        return false;
    }
    $scheme = strtolower((string) parse_url($url, PHP_URL_SCHEME));
    return filter_var($url, FILTER_VALIDATE_URL) !== false && in_array($scheme, ['http', 'https'], true);
}

function isValidDate(mixed $value): bool
{
    if (!is_string($value) || !preg_match(DATE_PATTERN, $value)) {
        return false;
    }
    [$year, $month, $day] = array_map('intval', explode('-', $value));
    return checkdate($month, $day, $year);
}

// ---------- توليد SQL ----------

// تهريب علامة الاقتباس المفردة بمضاعفتها، وهو الأسلوب القياسي في SQL
function sqlText(string $value): string
{
    return str_replace("'", "''", $value);
}

// قيمة JSON بصيغة dollar-quoting، لتجنب مشاكل الاقتباس داخل المحتوى
function jsonLiteral(mixed $value): string
{
    $json = json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    return "\$j\$" . $json . "\$j\$::jsonb";
}

function buildInsert(array $term): string
{
    $id = sqlText($term['id']);
    $category = sqlText($term['category']);
    $shortName = (isset($term['short_name']) && $term['short_name'] !== '')
        ? "'" . sqlText($term['short_name']) . "'"
        : 'null';
    $published = $term['published'] ? 'true' : 'false';
    $updatedAt = $term['updated_at'] ?? date('Y-m-d');

    return "insert into public.terms\n"
        . "  (id, category, name, short_name, sections, code_examples, quiz, published, updated_at)\n"
        . "values (\n"
        . "  '$id', '$category', " . jsonLiteral($term['name']) . ", $shortName,\n"
        . '  ' . jsonLiteral($term['sections']) . ",\n"
        . '  ' . jsonLiteral($term['code_examples'] ?? []) . ",\n"
        . '  ' . jsonLiteral($term['quiz']) . ",\n"
        . "  $published, '$updatedAt'\n"
        . ") on conflict (id) do nothing;\n";
}

exit(main($argv));
