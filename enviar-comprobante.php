<?php
/* =========================================================
   KRAMPUS · Recibe el comprobante de pago y lo envía por correo
   Funciona en el hosting con PHP (SiteGround). No guarda nada en el servidor:
   arma un correo con los datos y el archivo adjunto y lo manda a CORREO_TIENDA.
   ========================================================= */

const CORREO_TIENDA = 'contact@thekrampusbag.com';
const REMITENTE     = 'contact@thekrampusbag.com'; // debe ser un buzón del mismo dominio para que el correo no caiga en spam
const MAX_BYTES     = 8 * 1024 * 1024;
const TALLAS        = ['S', 'M', 'L', 'XL'];
const TIPOS         = [
  'image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp',
  'image/heic' => 'heic', 'image/heif' => 'heif', 'application/pdf' => 'pdf',
];

date_default_timezone_set('America/Bogota');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function responder(int $code, array $data): void {
  http_response_code($code);
  echo json_encode($data, JSON_UNESCAPED_UNICODE);
  exit;
}
function falla(string $msg, int $code = 400): void { responder($code, ['ok' => false, 'error' => $msg]); }
// texto de una línea, sin saltos (evita inyectar cabeceras en el correo)
function linea(string $campo, int $max): string {
  $v = trim((string)($_POST[$campo] ?? ''));
  $v = preg_replace('/[\r\n\t]+/', ' ', $v);
  return mb_substr($v, 0, $max);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') falla('Método no permitido.', 405);

// campo trampa: si viene lleno, es un robot. Se responde "ok" sin enviar nada.
if (!empty($_POST['sitio'])) responder(200, ['ok' => true]);

// límite simple: máximo 5 envíos por hora desde la misma IP (se guarda solo una huella de la IP)
$huella = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . '|krampus');
$archivoLimite = sys_get_temp_dir() . '/krampus_envios_' . $huella;
$ahora = time();
$intentos = array_filter(
  is_file($archivoLimite) ? array_map('intval', explode(',', (string)file_get_contents($archivoLimite))) : [],
  fn($t) => $t > $ahora - 3600
);
if (count($intentos) >= 5) falla('Has enviado varios comprobantes seguidos. Intenta de nuevo en una hora.', 429);

$nombre   = linea('nombre', 100);
$telefono = linea('telefono', 20);
$correo   = linea('correo', 150);
$talla    = linea('talla', 3);
$producto = linea('producto', 60) ?: 'Krampus Bag';
$total    = linea('total', 30);

if (mb_strlen($nombre) < 3) falla('Escribe tu nombre completo.');
if (strlen(preg_replace('/\D/', '', $telefono)) < 7) falla('Escribe un número de celular válido.');
if (!filter_var($correo, FILTER_VALIDATE_EMAIL)) falla('Escribe un correo válido.');
if (!in_array($talla, TALLAS, true)) falla('Elige la talla del buso.');
if (($_POST['acepta'] ?? '') !== '1') falla('Debes aceptar la política de privacidad.');

$f = $_FILES['comprobante'] ?? null;
if (!$f || ($f['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK || !is_uploaded_file($f['tmp_name'])) {
  falla(($f['error'] ?? 0) === UPLOAD_ERR_INI_SIZE ? 'El comprobante pesa demasiado.' : 'Adjunta el comprobante de pago.');
}
if ($f['size'] > MAX_BYTES) falla('El comprobante pesa más de 8 MB.');
$mime = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
if (!isset(TIPOS[$mime])) falla('El comprobante debe ser una imagen (JPG, PNG, WEBP, HEIC) o un PDF.');

$fecha = date('Y-m-d H:i');
$nombreArchivo = 'comprobante-' . date('Ymd-His') . '.' . TIPOS[$mime];

$texto = "Nuevo comprobante de pago\n\n"
  . "Producto: $producto\n"
  . "Total: $total\n"
  . "Talla del buso: $talla\n\n"
  . "Nombre: $nombre\n"
  . "Celular: $telefono\n"
  . "Correo: $correo\n\n"
  . "Fecha: $fecha\n"
  . "La persona aceptó la política de privacidad y confirmó ser mayor de 18 años.\n"
  . "Verifica el pago y escríbele para coordinar el envío. Puedes responder este correo para contestarle.\n";

$limite = 'krampus_' . bin2hex(random_bytes(12));
$cabeceras = implode("\r\n", [
  'From: The Krampus Bag <' . REMITENTE . '>',
  'Reply-To: ' . $correo,
  'MIME-Version: 1.0',
  'Content-Type: multipart/mixed; boundary="' . $limite . '"',
]);
$cuerpo = "--$limite\r\n"
  . "Content-Type: text/plain; charset=UTF-8\r\n"
  . "Content-Transfer-Encoding: base64\r\n\r\n"
  . chunk_split(base64_encode($texto)) . "\r\n"
  . "--$limite\r\n"
  . "Content-Type: $mime; name=\"$nombreArchivo\"\r\n"
  . "Content-Transfer-Encoding: base64\r\n"
  . "Content-Disposition: attachment; filename=\"$nombreArchivo\"\r\n\r\n"
  . chunk_split(base64_encode((string)file_get_contents($f['tmp_name']))) . "\r\n"
  . "--$limite--";

$asunto = '=?UTF-8?B?' . base64_encode("Comprobante · $nombre · talla $talla") . '?=';

if (!mail(CORREO_TIENDA, $asunto, $cuerpo, $cabeceras, '-f' . REMITENTE)) {
  falla('No pudimos enviar el comprobante. Intenta de nuevo en unos minutos.', 500);
}

$intentos[] = $ahora;
@file_put_contents($archivoLimite, implode(',', $intentos), LOCK_EX);

responder(200, ['ok' => true]);
