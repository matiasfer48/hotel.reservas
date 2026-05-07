<?php
// guardar.php
$datos = file_get_contents("php://input");

if ($datos) {
    // Si estás en Mac/Linux, este archivo necesita permisos 777
    if (file_put_contents("datos.csv", $datos) === false) {
        http_response_code(500);
        echo "Error: No se pudo escribir en el archivo (Permisos)";
    } else {
        echo "Guardado OK";
    }
} else {
    http_response_code(400);
    echo "Error: Datos vacíos";
}
?>