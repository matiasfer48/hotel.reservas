<?php
// Recibimos la línea de texto con los datos de la reserva terminada
$linea = file_get_contents("php://input");
$archivo = 'reservas-terminadas.csv';

if ($linea) {
    // 1. Si el archivo no existe, lo creamos y le ponemos los encabezados
    if (!file_exists($archivo)) {
        // \xEF\xBB\xBF es para que Excel reconozca los acentos (BOM)
        $encabezados = "\xEF\xBB\xBF" . "FechaRegistro,Habitacion,Cliente,DNI,Entrada,Salida,Gastos,TotalCobrado\n";
        file_put_contents($archivo, $encabezados);
    }

    // 2. FILE_APPEND es la clave: Agrega al final sin borrar lo anterior
    file_put_contents($archivo, $linea, FILE_APPEND);
    echo "Historial guardado";
} else {
    http_response_code(400);
}
?>