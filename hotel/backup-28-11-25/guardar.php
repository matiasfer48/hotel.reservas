<?php
// 1. Activar reporte de errores (para que no falle en silencio)
error_reporting(E_ALL);
ini_set('display_errors', 1);

// 2. Verificar si el archivo es escribible
$archivo = 'datos.csv';

// Si el archivo no existe, intentamos crearlo
if (!file_exists($archivo)) {
    // Intentar crear archivo vacío
    if (file_put_contents($archivo, "") === false) {
        http_response_code(500);
        die("ERROR CRÍTICO: PHP no tiene permiso para crear 'datos.csv' en esta carpeta.");
    }
}

// Verificar permisos de escritura
if (!is_writable($archivo)) {
    http_response_code(500);
    die("ERROR CRÍTICO: El archivo 'datos.csv' existe pero está BLOQUEADO o es de solo lectura. (¿Lo tienes abierto en Excel?)");
}

// 3. Recibir los datos
$datos = file_get_contents("php://input");

if (empty($datos)) {
    http_response_code(400);
    die("ERROR: Llegué al PHP, pero los datos llegaron vacíos.");
}

// 4. Guardar
$resultado = file_put_contents($archivo, $datos);

if ($resultado === false) {
    http_response_code(500);
    echo "ERROR AL ESCRIBIR: Fallo desconocido al escribir en el disco.";
} else {
    echo "ÉXITO TOTAL: Se escribieron " . $resultado . " bytes en el servidor.";
}
?>