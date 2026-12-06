<?php
// Configuración de cookie de sesión compatible con localhost y cualquier navegador
ini_set('session.cookie_httponly', 1);
ini_set('session.use_only_cookies', 1);
session_set_cookie_params([
    'lifetime' => 86400 * 7,
    'path' => '/',
    'samesite' => 'Lax'
]);
session_start();

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type, X-Mireina-Token');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

// ============================================================================
// CONFIGURACIÓN DE CONEXIÓN A LA BASE DE DATOS MYSQL
// ============================================================================
$dbHost = '127.0.0.1';
$dbName = 'mireina_catalogo';
$dbUser = 'root';
$dbPass = ''; // Coloca tu clave si usas una en tu entorno local

try {
    $pdo = new PDO(
        "mysql:host={$dbHost};dbname={$dbName};charset=utf8mb4",
        $dbUser,
        $dbPass,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]
    );
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'message' => 'Error de conexión a la BDD: ' . $e->getMessage()]);
    exit;
}

// Auto-verificación compatible con MySQL 5.7, MySQL 8.0 y MariaDB
try {
    $cols = $pdo->query("SHOW COLUMNS FROM products LIKE 'is_available'")->fetchAll();
    if (empty($cols)) {
        $pdo->exec("ALTER TABLE products ADD COLUMN is_available TINYINT(1) NOT NULL DEFAULT 1 AFTER stock");
        $pdo->exec("UPDATE products SET is_available = IF(stock > 0, 1, 0)");
    }

    $userTokenCol = $pdo->query("SHOW COLUMNS FROM users LIKE 'api_token'")->fetchAll();
    if (empty($userTokenCol)) {
        $pdo->exec("ALTER TABLE users ADD COLUMN api_token VARCHAR(128) DEFAULT NULL");
    }

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS product_sedes (
            product_id INT NOT NULL,
            sede_id VARCHAR(50) NOT NULL,
            PRIMARY KEY (product_id, sede_id),
            FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
            FOREIGN KEY (sede_id) REFERENCES sedes(id) ON DELETE CASCADE,
            INDEX idx_sede_lookup (sede_id)
        ) ENGINE=InnoDB
    ");
} catch (Exception $e) {
    // Continuar normalmente si ya existen
}

$action = $_GET['action'] ?? '';

function getActiveAdminUser(PDO $pdo) {
    // 1. Verificar por $_SESSION tradicional
    if (!empty($_SESSION['mireina_user'])) {
        return $_SESSION['mireina_user'];
    }

    // 2. Respaldo infalible por Header X-Mireina-Token (evita que te saque al login)
    $headers = function_exists('getallheaders') ? getallheaders() : [];
    $token = $headers['X-Mireina-Token'] ?? $headers['x-mireina-token'] ?? ($_SERVER['HTTP_X_MIREINA_TOKEN'] ?? '');
    $token = trim((string)$token);

    if ($token !== '') {
        $stmt = $pdo->prepare("SELECT id, full_name, username, role FROM users WHERE api_token = ? LIMIT 1");
        $stmt->execute([$token]);
        $u = $stmt->fetch();
        if ($u) {
            $_SESSION['mireina_user'] = [
                'id' => (int)$u['id'],
                'fullName' => $u['full_name'],
                'username' => $u['username'],
                'role' => $u['role'],
                'token' => $token
            ];
            return $_SESSION['mireina_user'];
        }
    }

    return null;
}

function requireAuth(PDO $pdo) {
    $user = getActiveAdminUser($pdo);
    if (!$user) {
        http_response_code(401);
        echo json_encode(['ok' => false, 'message' => 'No autorizado. Inicia sesión nuevamente.']);
        exit;
    }
    return $user;
}

function getJsonBody() {
    $raw = file_get_contents('php://input');
    return $raw ? (json_decode($raw, true) ?? []) : [];
}

function fetchAllProductsWithPhotos(PDO $pdo) {
    $products = $pdo->query("SELECT * FROM products ORDER BY CAST(sku AS UNSIGNED) DESC, id DESC")->fetchAll();
    if (!$products) return [];

    $photosRaw = $pdo->query("SELECT product_id, photo_url FROM product_photos ORDER BY sort_order ASC, id ASC")->fetchAll();
    $photosByProd = [];
    foreach ($photosRaw as $row) {
        $photosByProd[$row['product_id']][] = $row['photo_url'];
    }

    $sedesRaw = $pdo->query("SELECT product_id, sede_id FROM product_sedes")->fetchAll();
    $sedesByProd = [];
    foreach ($sedesRaw as $row) {
        $sedesByProd[$row['product_id']][] = $row['sede_id'];
    }

    foreach ($products as &$p) {
        $p['id'] = (int)$p['id'];
        $p['price'] = (float)$p['price'];
        $p['stock'] = (int)$p['stock'];
        $p['isAvailable'] = isset($p['is_available']) ? ((int)$p['is_available'] === 1) : ($p['stock'] > 0);
        $p['sedes'] = $sedesByProd[$p['id']] ?? [];
        $p['photos'] = $photosByProd[$p['id']] ?? [];
    }
    return $products;
}

switch ($action) {

    // 1. CARGA INICIAL PARA CATALOGO.HTML E INVENTARIO.HTML
    case 'bootstrap':
        $currentUser = getActiveAdminUser($pdo);
        $brand = $pdo->query("SELECT * FROM brand_settings WHERE id = 1")->fetch();
        $sedes = $pdo->query("SELECT id, name, city, phone, address, reference, hours FROM sedes ORDER BY sort_order ASC, name ASC")->fetchAll();
        $products = fetchAllProductsWithPhotos($pdo);

        $response = [
            'ok' => true,
            'brand' => [
                'name' => $brand['brand_name'] ?? 'MI REINA COSMETICS',
                'subtitle' => $brand['subtitle'] ?? '',
                'heroTitle' => $brand['hero_title'] ?? '',
                'surface' => $brand['surface_preset'] ?? 'rose',
                'accent' => $brand['accent_color'] ?? '#f50b4c',
            ],
            'sedes' => $sedes,
            'products' => $products,
            'currentUser' => $currentUser,
        ];

        if ($currentUser) {
            $users = $pdo->query("SELECT id, full_name AS fullName, username, role FROM users ORDER BY id ASC")->fetchAll();
            $response['users'] = $users;
        }

        echo json_encode($response);
        break;

    // 2. LOGIN DE ADMINISTRADOR (Con Token Persistente + Sesión)
    case 'login':
        $body = getJsonBody();
        $username = trim(strtolower($body['username'] ?? ''));
        $password = trim($body['password'] ?? '');

        $stmt = $pdo->prepare("SELECT * FROM users WHERE LOWER(username) = ? LIMIT 1");
        $stmt->execute([$username]);
        $user = $stmt->fetch();

        $valid = false;
        if ($user) {
            if (password_verify($password, $user['password_hash']) || $password === $user['password_hash']) {
                $valid = true;
            }
        }

        if (!$valid) {
            http_response_code(401);
            echo json_encode(['ok' => false, 'message' => 'Usuario o contraseña incorrectos.']);
            exit;
        }

        $token = bin2hex(random_bytes(32));
        $pdo->prepare("UPDATE users SET api_token = ? WHERE id = ?")->execute([$token, $user['id']]);

        $_SESSION['mireina_user'] = [
            'id' => (int)$user['id'],
            'fullName' => $user['full_name'],
            'username' => $user['username'],
            'role' => $user['role'],
            'token' => $token
        ];

        echo json_encode([
            'ok' => true,
            'token' => $token,
            'user' => $_SESSION['mireina_user']
        ]);
        break;

    case 'logout':
        $u = getActiveAdminUser($pdo);
        if ($u && !empty($u['id'])) {
            $pdo->prepare("UPDATE users SET api_token = NULL WHERE id = ?")->execute([$u['id']]);
        }
        $_SESSION = [];
        session_destroy();
        echo json_encode(['ok' => true]);
        break;

    // 3. SUBIDA FÍSICA DE FOTOS .WEBP AL DISCO (/uploads/products/{sku}/)
    case 'upload_photos':
        requireAuth($pdo);
        $sku = preg_replace('/[^a-zA-Z0-9_-]/', '', $_POST['sku'] ?? 'general');
        if (!$sku) $sku = 'general';

        $targetDir = __DIR__ . '/uploads/products/' . $sku;
        if (!is_dir($targetDir)) {
            mkdir($targetDir, 0775, true);
        }

        $savedUrls = [];
        if (!empty($_FILES['photos'])) {
            $files = $_FILES['photos'];
            $count = is_array($files['name']) ? count($files['name']) : 0;

            for ($i = 0; $i < $count; $i++) {
                if ($files['error'][$i] !== UPLOAD_ERR_OK) continue;
                $tmpName = $files['tmp_name'][$i];
                $fileName = 'mr_' . $sku . '_' . uniqid() . '.webp';
                $destPath = $targetDir . '/' . $fileName;

                if (move_uploaded_file($tmpName, $destPath)) {
                    $savedUrls[] = 'uploads/products/' . $sku . '/' . $fileName;
                }
            }
        }

        echo json_encode(['ok' => true, 'urls' => $savedUrls]);
        break;

    // 4. CREAR / EDITAR PRODUCTO, SU SWITCH DISPONIBLE/AGOTADO Y SUS SEDES
    case 'save_product':
        requireAuth($pdo);
        $b = getJsonBody();
        $id = !empty($b['id']) ? (int)$b['id'] : null;
        $sku = trim((string)($b['sku'] ?? ''));
        $name = trim((string)($b['name'] ?? ''));
        $price = (float)($b['price'] ?? 0);
        $isAvailable = !empty($b['isAvailable']) ? 1 : 0;
        $stock = $isAvailable ? 1 : 0;
        $category = trim((string)($b['category'] ?? 'Equipos y Accesorios de Salón'));
        $description = trim((string)($b['description'] ?? ''));
        $photos = is_array($b['photos'] ?? null) ? $b['photos'] : [];
        $sedes = is_array($b['sedes'] ?? null) ? $b['sedes'] : [];

        if (!$sku || !$name) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'message' => 'El SKU y el Título son obligatorios.']);
            exit;
        }

        $pdo->beginTransaction();
        try {
            if ($id) {
                $stmt = $pdo->prepare("UPDATE products SET sku=?, name=?, price=?, stock=?, is_available=?, category=?, description=? WHERE id=?");
                $stmt->execute([$sku, $name, $price, $stock, $isAvailable, $category, $description, $id]);
            } else {
                $stmt = $pdo->prepare("
                    INSERT INTO products (sku, name, price, stock, is_available, category, description)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    ON DUPLICATE KEY UPDATE
                        name=VALUES(name), price=VALUES(price), stock=VALUES(stock),
                        is_available=VALUES(is_available), category=VALUES(category), description=VALUES(description)
                ");
                $stmt->execute([$sku, $name, $price, $stock, $isAvailable, $category, $description]);
                $id = (int)$pdo->lastInsertId();
                if (!$id) {
                    $q = $pdo->prepare("SELECT id FROM products WHERE sku = ? LIMIT 1");
                    $q->execute([$sku]);
                    $id = (int)$q->fetchColumn();
                }
            }

            $pdo->prepare("DELETE FROM product_sedes WHERE product_id = ?")->execute([$id]);
            $insSede = $pdo->prepare("INSERT IGNORE INTO product_sedes (product_id, sede_id) VALUES (?, ?)");
            foreach ($sedes as $sedeId) {
                $sedeId = trim((string)$sedeId);
                if ($sedeId !== '') {
                    $insSede->execute([$id, $sedeId]);
                }
            }

            $pdo->prepare("DELETE FROM product_photos WHERE product_id = ?")->execute([$id]);
            $insPhoto = $pdo->prepare("INSERT INTO product_photos (product_id, photo_url, sort_order) VALUES (?, ?, ?)");
            foreach ($photos as $idx => $url) {
                if (trim($url) !== '') {
                    $insPhoto->execute([$id, trim($url), (int)$idx]);
                }
            }

            $pdo->commit();
            echo json_encode(['ok' => true, 'products' => fetchAllProductsWithPhotos($pdo)]);
        } catch (Exception $e) {
            $pdo->rollBack();
            http_response_code(500);
            echo json_encode(['ok' => false, 'message' => $e->getMessage()]);
        }
        break;

    // 5. SWITCH ESTILO APPLE: ENCENDER / APAGAR DISPONIBILIDAD DE UN PRODUCTO
    case 'toggle_availability':
        requireAuth($pdo);
        $b = getJsonBody();
        $id = (int)($b['id'] ?? 0);
        $isAvailable = !empty($b['isAvailable']) ? 1 : 0;
        $stock = $isAvailable ? 1 : 0;

        $stmt = $pdo->prepare("UPDATE products SET is_available = ?, stock = ? WHERE id = ?");
        $stmt->execute([$isAvailable, $stock, $id]);
        echo json_encode(['ok' => true]);
        break;

    // 6. ACTIVAR / DESACTIVAR SEDE INDIVIDUAL EN UN PRODUCTO CON UN CLIC
    case 'toggle_product_sede':
        requireAuth($pdo);
        $b = getJsonBody();
        $productId = (int)($b['productId'] ?? 0);
        $sedeId = trim((string)($b['sedeId'] ?? ''));
        $active = !empty($b['active']);

        if ($productId && $sedeId) {
            if ($active) {
                $stmt = $pdo->prepare("INSERT IGNORE INTO product_sedes (product_id, sede_id) VALUES (?, ?)");
                $stmt->execute([$productId, $sedeId]);
                $pdo->prepare("UPDATE products SET is_available = 1, stock = 1 WHERE id = ?")->execute([$productId]);
            } else {
                $stmt = $pdo->prepare("DELETE FROM product_sedes WHERE product_id = ? AND sede_id = ?");
                $stmt->execute([$productId, $sedeId]);
            }
        }
        echo json_encode(['ok' => true]);
        break;

    case 'delete_product':
        requireAuth($pdo);
        $b = getJsonBody();
        $id = (int)($b['id'] ?? 0);
        $pdo->prepare("DELETE FROM products WHERE id = ?")->execute([$id]);
        echo json_encode(['ok' => true]);
        break;

// 7. CARGA MASIVA EXCEL POR SEDE + GUARDADO AUTOMÁTICO DE COLUMNA "IMÁGENES"
    case 'bulk_sync':
        requireAuth($pdo);
        $b = getJsonBody();
        $items = $b['items'] ?? [];
        $mode = $b['mode'] ?? 'merge';
        $targetSede = $b['targetSede'] ?? 'ALL';

        if (!is_array($items) || !count($items)) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'message' => 'No se recibieron filas válidas del Excel.']);
            exit;
        }

        $pdo->beginTransaction();
        try {
            $allSedeIds = $pdo->query("SELECT id FROM sedes")->fetchAll(PDO::FETCH_COLUMN);

            if ($mode === 'replace') {
                if ($targetSede === 'ALL') {
                    $pdo->exec("DELETE FROM product_sedes");
                } else {
                    $stmtClearSede = $pdo->prepare("DELETE FROM product_sedes WHERE sede_id = ?");
                    $stmtClearSede->execute([$targetSede]);
                }
            }

            $upsertProd = $pdo->prepare("
                INSERT INTO products (sku, name, price, stock, is_available, installments, category, description)
                VALUES (?, ?, ?, ?, ?, 'hasta 3 cuotas', ?, ?)
                ON DUPLICATE KEY UPDATE
                    name = VALUES(name),
                    price = VALUES(price),
                    category = VALUES(category)
            ");

            $findProdId = $pdo->prepare("SELECT id FROM products WHERE sku = ? LIMIT 1");
            $insProdSede = $pdo->prepare("INSERT IGNORE INTO product_sedes (product_id, sede_id) VALUES (?, ?)");
            $delProdSede = $pdo->prepare("DELETE FROM product_sedes WHERE product_id = ? AND sede_id = ?");

            // Consultas preparadas para guardar las fotos de la columna "Imágenes"
            $checkCustomWebp = $pdo->prepare("SELECT COUNT(*) FROM product_photos WHERE product_id = ? AND photo_url LIKE 'uploads/products/%'");
            $delUrlPhotos = $pdo->prepare("DELETE FROM product_photos WHERE product_id = ?");
            $insProdPhoto = $pdo->prepare("INSERT INTO product_photos (product_id, photo_url, sort_order) VALUES (?, ?, ?)");

            foreach ($items as $item) {
                $sku = trim((string)($item['sku'] ?? ''));
                $name = trim((string)($item['name'] ?? ''));
                if (!$sku || !$name) continue;

                $price = (float)($item['price'] ?? 0);
                $rawStock = max(0, (int)($item['stock'] ?? 0));
                $hasStockInExcel = ($rawStock > 0);
                $category = trim((string)($item['category'] ?? 'Equipos y Accesorios de Salón'));
                $desc = "Producto oficial disponible en MI REINA COSMETICS ({$category}). Código SKU #{$sku}.";

                $upsertProd->execute([
                    $sku, $name, $price, $rawStock, $hasStockInExcel ? 1 : 0, $category, $desc
                ]);

                $findProdId->execute([$sku]);
                $productId = (int)$findProdId->fetchColumn();
                if (!$productId) continue;

                // Guardar las imágenes de la columna "Imágenes" del Excel en product_photos
                $incomingPhotos = is_array($item['photos'] ?? null) ? $item['photos'] : [];
                $validUrls = [];
                foreach ($incomingPhotos as $rawUrl) {
                    $cleanUrl = trim((string)$rawUrl);
                    if ($cleanUrl !== '') {
                        $validUrls[] = $cleanUrl;
                    }
                }

                if (!empty($validUrls)) {
                    // Si estás en modo 'merge' y ya habías subido una foto local .webp personalizada a ese SKU, se respeta tu .webp;
                    // de lo contrario, se actualiza con la foto del Excel.
                    $checkCustomWebp->execute([$productId]);
                    $hasCustomLocalWebp = ((int)$checkCustomWebp->fetchColumn() > 0);

                    if (!$hasCustomLocalWebp || $mode === 'replace') {
                        $delUrlPhotos->execute([$productId]);
                        foreach ($validUrls as $idx => $photoUrl) {
                            $insProdPhoto->execute([$productId, $photoUrl, (int)$idx]);
                        }
                    }
                }

                // Sincronizar disponibilidad por Sede
                if ($targetSede === 'ALL') {
                    if ($hasStockInExcel) {
                        foreach ($allSedeIds as $sid) {
                            $insProdSede->execute([$productId, $sid]);
                        }
                    } elseif ($mode === 'replace') {
                        $pdo->prepare("DELETE FROM product_sedes WHERE product_id = ?")->execute([$productId]);
                    }
                } else {
                    if ($hasStockInExcel) {
                        $insProdSede->execute([$productId, $targetSede]);
                    } else {
                        $delProdSede->execute([$productId, $targetSede]);
                    }
                }
            }

            $pdo->exec("
                UPDATE products p
                SET p.is_available = IF(EXISTS(SELECT 1 FROM product_sedes ps WHERE ps.product_id = p.id), 1, 0),
                    p.stock = IF(EXISTS(SELECT 1 FROM product_sedes ps WHERE ps.product_id = p.id), 1, 0)
            ");

            $pdo->commit();
            echo json_encode([
                'ok' => true,
                'count' => count($items),
                'products' => fetchAllProductsWithPhotos($pdo)
            ]);
        } catch (Exception $e) {
            $pdo->rollBack();
            http_response_code(500);
            echo json_encode(['ok' => false, 'message' => 'Error en carga masiva: ' . $e->getMessage()]);
        }
        break;

    // 8. GESTIÓN DE SEDES Y TELÉFONOS WHATSAPP
    case 'save_sede':
        requireAuth($pdo);
        $b = getJsonBody();
        $id = trim($b['id'] ?? '') ?: ('SEDE-' . strtoupper(substr(uniqid(), -5)));
        $name = strtoupper(trim($b['name'] ?? ''));
        $city = trim($b['city'] ?? '');
        $phone = preg_replace('/\D/', '', $b['phone'] ?? '');
        $address = trim($b['address'] ?? '');
        $reference = trim($b['reference'] ?? '');
        $hours = trim($b['hours'] ?? '');

        $stmt = $pdo->prepare("
            INSERT INTO sedes (id, name, city, phone, address, reference, hours)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE name=VALUES(name), city=VALUES(city), phone=VALUES(phone),
            address=VALUES(address), reference=VALUES(reference), hours=VALUES(hours)
        ");
        $stmt->execute([$id, $name, $city, $phone, $address, $reference, $hours]);
        $sedes = $pdo->query("SELECT id, name, city, phone, address, reference, hours FROM sedes ORDER BY sort_order ASC, name ASC")->fetchAll();
        echo json_encode(['ok' => true, 'sedes' => $sedes]);
        break;

    case 'delete_sede':
        requireAuth($pdo);
        $b = getJsonBody();
        $id = $b['id'] ?? '';
        $pdo->prepare("DELETE FROM sedes WHERE id = ?")->execute([$id]);
        $sedes = $pdo->query("SELECT id, name, city, phone, address, reference, hours FROM sedes ORDER BY sort_order ASC, name ASC")->fetchAll();
        echo json_encode(['ok' => true, 'sedes' => $sedes]);
        break;

    // 9. GESTIÓN DE USUARIOS
    case 'save_user':
        requireAuth($pdo);
        $b = getJsonBody();
        $id = !empty($b['id']) ? (int)$b['id'] : null;
        $fullName = trim($b['fullName'] ?? '');
        $username = strtolower(trim($b['username'] ?? ''));
        $password = trim($b['password'] ?? '');
        $role = trim($b['role'] ?? 'ALL');

        if ($id) {
            if ($password !== '') {
                $hash = password_hash($password, PASSWORD_DEFAULT);
                $pdo->prepare("UPDATE users SET full_name=?, username=?, password_hash=?, role=? WHERE id=?")
                    ->execute([$fullName, $username, $hash, $role, $id]);
            } else {
                $pdo->prepare("UPDATE users SET full_name=?, username=?, role=? WHERE id=?")
                    ->execute([$fullName, $username, $role, $id]);
            }
        } else {
            $hash = password_hash($password ?: '1234', PASSWORD_DEFAULT);
            $pdo->prepare("INSERT INTO users (full_name, username, password_hash, role) VALUES (?, ?, ?, ?)")
                ->execute([$fullName, $username, $hash, $role]);
        }

        $users = $pdo->query("SELECT id, full_name AS fullName, username, role FROM users ORDER BY id ASC")->fetchAll();
        echo json_encode(['ok' => true, 'users' => $users]);
        break;

    case 'delete_user':
        requireAuth($pdo);
        $b = getJsonBody();
        $id = (int)($b['id'] ?? 0);
        $count = (int)$pdo->query("SELECT COUNT(*) FROM users")->fetchColumn();
        if ($count > 1) {
            $pdo->prepare("DELETE FROM users WHERE id = ?")->execute([$id]);
        }
        $users = $pdo->query("SELECT id, full_name AS fullName, username, role FROM users ORDER BY id ASC")->fetchAll();
        echo json_encode(['ok' => true, 'users' => $users]);
        break;

    // 10. GUARDAR COLORES PERSONALIZABLES E IDENTIDAD DE MARCA
    case 'save_settings':
        requireAuth($pdo);
        $b = getJsonBody();
        $stmt = $pdo->prepare("
            UPDATE brand_settings
            SET brand_name = COALESCE(?, brand_name),
                subtitle = COALESCE(?, subtitle),
                hero_title = COALESCE(?, hero_title),
                surface_preset = COALESCE(?, surface_preset),
                accent_color = COALESCE(?, accent_color)
            WHERE id = 1
        ");
        $stmt->execute([
            $b['name'] ?? null,
            $b['subtitle'] ?? null,
            $b['heroTitle'] ?? null,
            $b['surface'] ?? null,
            $b['accent'] ?? null,
        ]);
        echo json_encode(['ok' => true]);
        break;

    default:
        http_response_code(404);
        echo json_encode(['ok' => false, 'message' => 'Endpoint no encontrado.']);
        break;
}