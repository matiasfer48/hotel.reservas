<?php
// Recibir los datos crudos que envía Javascript
$datos_csv = file_get_contents("php://input");

if ($datos_csv) {
    // Sobrescribir el archivo datos.csv en el servidor
    file_put_contents("datos.csv", $datos_csv);
    echo "Guardado con éxito";
} else {
    echo "Error: No llegaron datos";
}
?>