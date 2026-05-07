<?php
// vaciar_historial.php

$archivoOriginal = 'reservas-terminadas.csv';

// Generar nombre del backup con fecha y hora: backup_2023-11-29_14-30-05.csv
$fecha = date('Y-m-d_H-i-s');
$archivoBackup = "backups_reservas/backup_historial_{$fecha}.csv";

if (file_exists($archivoOriginal)) {
    
    // 1. Intentar hacer la copia
    if (copy($archivoOriginal, $archivoBackup)) {
        
        // 2. Si la copia salió bien, vaciamos el original (dejando solo encabezados)
        $encabezados = "\xEF\xBB\xBF" . "Fecha,Habitacion,Cliente,DNI,Entrada,Salida,Gastos,Total\n";
        
        if (file_put_contents($archivoOriginal, $encabezados) !== false) {
            echo "Éxito: Backup creado ($archivoBackup) y tabla vaciada.";
        } else {
            http_response_code(500);
            echo "Error: Se creó el backup pero no se pudo limpiar el original (Permisos).";
        }

    } else {
        http_response_code(500);
        echo "Error: No se pudo crear el archivo de backup (Verifica permisos de carpeta).";
    }

} else {
    http_response_code(404);
    echo "Error: No existe el archivo de historial para respaldar.";
}
?>