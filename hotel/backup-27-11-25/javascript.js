let rooms = [];
let selectedRoom = null;
let lastCSVContent = "";
let isAdminMode = false;
let currentFile = "datos.csv"; // Por defecto
let currentHotelName = "Hotel Centro";

// --- FUNCIONES VISUALES DE CARGA ---
function showLoader(mensaje) {
    const loader = document.getElementById('full-screen-loader');
    const text = document.getElementById('loader-text');
    if(loader && text) {
        text.innerText = mensaje;
        loader.style.display = 'flex';
    }
}

function hideLoader() {
    const loader = document.getElementById('full-screen-loader');
    if(loader) {
        // Un pequeño delay para que no parpadee muy rápido
        setTimeout(() => {
            loader.style.display = 'none';
        }, 300);
    }
}

// --- 1. INICIALIZACIÓN ---
window.onload = () => {
    showLoader("Iniciando...");
    loadData();
    setInterval(() => loadData(true), 10000);

    // --- SEGURO ANTI-TRABA (NUEVO) ---
    // Si pasaron 4 segundos y sigue cargando, lo quitamos a la fuerza
    setTimeout(() => {
        hideLoader();
        const bottomLoader = document.getElementById('loading-indicator');
        if(bottomLoader) bottomLoader.style.display = 'none';
    }, 4000);
};

// CAMBIAR HOTEL
function switchHotel(fileName, hotelName, btnElement) {
    showLoader("Cambiando a " + hotelName + "..."); // Mostrar carga
    
    currentFile = fileName;
    currentHotelName = hotelName;
    
    document.getElementById('app-title').innerText = "Gestionando: " + hotelName;
    document.getElementById('admin-hotel-name').innerText = hotelName;
    
    document.querySelectorAll('.hotel-btn').forEach(b => b.classList.remove('active'));
    btnElement.classList.add('active');

    lastCSVContent = ""; 
    rooms = [];
    document.getElementById('hotel-map').innerHTML = ""; 
    
    loadData(); 
}

function loadData(isBackground = false) {
    // Si es carga normal (no background), aseguramos que se vea el loader si no estaba
    if (!isBackground) {
        // Si ya está visible con otro mensaje (ej: Cambiando hotel), no lo tocamos
        if(document.getElementById('full-screen-loader').style.display === 'none') {
             showLoader("Actualizando...");
        }
    }

    // Evitar recarga si el modal está abierto
    if(document.getElementById('modal') && document.getElementById('modal').style.display === 'flex') {
        if(!isBackground) hideLoader();
        return;
    }

    fetch(currentFile + '?v=' + Date.now(), { cache: "no-store" })
        .then(res => {
            if (!res.ok) return ""; 
            return res.text();
        })
        .then(text => {
            if (text !== lastCSVContent) {
                lastCSVContent = text;
                processCSV(text);
            }
            if(!isBackground) hideLoader(); // Ocultar solo si no es background
        })
        .catch(err => {
            console.error(err);
            if(!isBackground) hideLoader();
        });
}

function processCSV(csvText) {
    rooms = [];
    if(!csvText) { renderRooms(); return; }

    const lines = csvText.trim().split('\n');
    for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (line) {
            const p = line.split(',');
            rooms.push({ 
                number: p[0], type: p[1], price: parseInt(p[2]), status: p[3], beds: p[4],
                client: p[5] || '', dni: p[6] || '', phone: p[7] || '', checkIn: p[8] || '', checkOut: p[9] || ''
            });
        }
    }
    renderRooms();
}

// --- 2. RENDERIZADO ---
function renderRooms() {
    const container = document.getElementById('hotel-map');
    if(!container) return;
    container.innerHTML = '';

    rooms.sort((a,b) => parseInt(a.number) - parseInt(b.number));

    if(rooms.length === 0) {
        container.innerHTML = "<p style='width:100%; margin-top:50px; color:#777;'>No hay habitaciones cargadas.</p>";
        return;
    }

    rooms.forEach(r => {
        const div = document.createElement('div');
        div.className = `room ${r.status}`;
        div.innerHTML = `
            <div class="card-admin-controls" style="display: ${isAdminMode ? 'flex' : 'none'}">
                <button class="btn-mini btn-edit-card" onclick="startEditRoom('${r.number}', event)">✏️</button>
                <button class="btn-mini btn-del-card" onclick="deleteRoom('${r.number}', event)">🗑️</button>
            </div>
            
            <h2>${r.number}</h2>
            
            <p style="font-weight:bold; color:#555; margin:5px 0;">${r.type}</p>
            <p style="font-size:0.8em; color:#666; margin: 2px 0;">🛏️ ${r.beds}</p>
            <p class="price-tag" style="margin-bottom:8px;">$${r.price} <small>x noche</small></p>
            
            ${r.status === 'occupied' ? `
                <div style="background:#fff3e0; padding:6px; border-radius:6px; border:1px solid #ffe0b2; margin-top:5px; text-align:left; font-size:0.85em;">
                    <div style="margin-bottom:3px; color:#d32f2f;">
                        👤 <strong>Cliente:</strong> <br>
                        <span style="padding-left: 20px;">${r.client}</span>
                    </div>
                    <div style="color:#e65100;">
                        📄 <strong>DNI:</strong> <span style="font-weight:bold;">${r.dni}</span>
                    </div>
                </div>
            ` : ''}
        `;
        
        div.onclick = () => { if(!isAdminMode) openModal(r); };
        container.appendChild(div);
    });
}

// --- 3. MODO ADMIN ---
function toggleAdminMode() {
    isAdminMode = document.getElementById('admin-mode-check').checked;
    document.getElementById('admin-panel').style.display = isAdminMode ? 'block' : 'none';
    renderRooms();
    if(!isAdminMode) cancelEdit();
}

function createRoom() {
    const num = document.getElementById('room-num').value;
    const type = document.getElementById('room-type').value;
    const price = document.getElementById('room-price').value;
    const beds = document.getElementById('room-beds').value;

    if(!num || !price) return alert("Faltan datos");
    if(rooms.find(r => r.number == num)) return alert("¡El número ya existe!");

    // MOSTRAR CARGA
    showLoader("Creando habitación...");

    rooms.push({
        number: num, type: type, price: parseInt(price), status: 'available', beds: beds,
        client:'', dni:'', phone:'', checkIn:'', checkOut:''
    });
    saveToServer();
    cancelEdit();
}

function deleteRoom(num, event) {
    event.stopPropagation();
    if(confirm(`¿Eliminar habitación ${num}?`)) {
        showLoader("Eliminando...");
        rooms = rooms.filter(r => r.number !== num);
        saveToServer();
    }
}

function startEditRoom(num, event) {
    event.stopPropagation();
    const r = rooms.find(r => r.number === num);
    if(!r) return;
    document.getElementById('original-num-edit').value = r.number;
    document.getElementById('room-num').value = r.number;
    document.getElementById('room-type').value = r.type;
    document.getElementById('room-price').value = r.price;
    document.getElementById('room-beds').value = r.beds;
    
    document.getElementById('btn-create').style.display = 'none';
    document.getElementById('btn-update').style.display = 'inline-block';
    document.getElementById('btn-cancel').style.display = 'inline-block';
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function saveEditRoom() {
    const originalNum = document.getElementById('original-num-edit').value;
    const newNum = document.getElementById('room-num').value;
    const index = rooms.findIndex(r => r.number === originalNum);
    
    if(index !== -1) {
        showLoader("Guardando edición...");
        rooms[index].number = newNum;
        rooms[index].type = document.getElementById('room-type').value;
        rooms[index].price = parseInt(document.getElementById('room-price').value);
        rooms[index].beds = document.getElementById('room-beds').value;
        saveToServer();
        cancelEdit();
    }
}

function cancelEdit() {
    document.getElementById('room-num').value = '';
    document.getElementById('room-price').value = '';
    document.getElementById('room-beds').value = '';
    document.getElementById('btn-create').style.display = 'inline-block';
    document.getElementById('btn-update').style.display = 'none';
    document.getElementById('btn-cancel').style.display = 'none';
}

// --- 4. GUARDADO ---
function saveToServer() {
    // 1. Renderizado optimista (para que no parpadee el fondo)
    renderRooms(); 

    // 2. Preparar CSV
    let csv = "numero,tipo,precio,estado,camas,cliente,dni,telefono,entrada,salida\n";
    rooms.forEach(r => {
        csv += `${r.number},${r.type},${r.price},${r.status},${r.beds},${r.client},${r.dni},${r.phone},${r.checkIn},${r.checkOut}\n`;
    });

    // 3. Enviar
    fetch(`guardar.php?archivo=${currentFile}`, { method: 'POST', body: csv })
        .then(res => {
            if(!res.ok) throw new Error("Error server");
            console.log("Guardado OK");
            // OCULTAR CARGA CUANDO TERMINA
            hideLoader();
        })
        .catch(e => {
            console.error(e);
            hideLoader();
            alert("❌ Error al guardar. Verifica permisos.");
        });
}

// --- 5. MODAL Y RESERVAS ---
function openModal(r) {
    selectedRoom = r;
    document.getElementById('modal').style.display = 'flex';
    document.getElementById('modal-room-num').innerText = r.number;
    document.getElementById('modal-room-desc').innerText = `${r.type} ($${r.price} x noche)`;
    document.getElementById('modal-room-beds').innerText = r.beds;

    if (r.status === 'available') {
        document.getElementById('view-booking').style.display = 'block';
        document.getElementById('view-cancel').style.display = 'none';
        document.getElementById('reservation-form').reset();
        document.getElementById('guest-count').value = 1;
        document.getElementById('final-price').innerText = "0";
    } else {
        document.getElementById('view-booking').style.display = 'none';
        document.getElementById('view-cancel').style.display = 'block';
        document.getElementById('info-client').innerText = r.client;
        document.getElementById('info-dni').innerText = r.dni;
        document.getElementById('info-phone').innerText = r.phone;
        document.getElementById('info-in').innerText = r.checkIn;
        document.getElementById('info-out').innerText = r.checkOut;
    }
}
function closeModal() { document.getElementById('modal').style.display = 'none'; }

const d1 = document.getElementById('check-in');
const d2 = document.getElementById('check-out');
const calc = () => {
     if(d1.value && d2.value && d2.value > d1.value) {
         const diff = Math.ceil((new Date(d2.value) - new Date(d1.value))/(86400000));
         document.getElementById('final-price').innerText = diff * selectedRoom.price;
     } else {
         document.getElementById('final-price').innerText = "0";
     }
};
d1.onchange = calc; d2.onchange = calc;

document.getElementById('reservation-form').onsubmit = (e) => {
    e.preventDefault();
    
    // MOSTRAR CARGA
    showLoader("Registrando reserva...");
    
    const guests = document.getElementById('guest-count').value;
    selectedRoom.status = 'occupied';
    selectedRoom.client = document.getElementById('client').value + ` (${guests}p)`;
    selectedRoom.dni = document.getElementById('dni').value;
    selectedRoom.phone = document.getElementById('phone').value;
    selectedRoom.checkIn = d1.value;
    selectedRoom.checkOut = d2.value;
    
    saveToServer(); 
    closeModal();
};

function cancelReservation() {
    if(confirm("¿Liberar habitación?")) {
        showLoader("Cancelando...");
        selectedRoom.status = 'available';
        selectedRoom.client=''; selectedRoom.dni=''; selectedRoom.phone=''; selectedRoom.checkIn=''; selectedRoom.checkOut='';
        saveToServer(); 
        closeModal();
    }
}
function printReport() {
    // 1. Filtrar solo las ocupadas
    const occupied = rooms.filter(r => r.status === 'occupied');

    if (occupied.length === 0) {
        return alert("No hay habitaciones reservadas para imprimir.");
    }

    // 2. Ordenar: Primero por Hotel, luego por Número
    occupied.sort((a, b) => {
        if (a.hotel < b.hotel) return -1;
        if (a.hotel > b.hotel) return 1;
        return parseInt(a.number) - parseInt(b.number);
    });

    // 3. Crear el contenido HTML de la hoja a imprimir
    // Usamos estilos simples para que gaste poca tinta y sea legible
    let printContent = `
        <html>
        <head>
            <title>Reporte de Ocupación - Hotel</title>
            <style>
                body { font-family: sans-serif; font-size: 12px; }
                h1 { text-align: center; color: #333; }
                table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                th, td { border: 1px solid #ccc; padding: 8px; text-align: left; }
                th { background-color: #eee; font-weight: bold; }
                tr:nth-child(even) { background-color: #f9f9f9; }
                .hotel-group { background-color: #2196F3; color: white; font-weight: bold; text-align: center; }
            </style>
        </head>
        <body>
            <h1>📋 Planilla de Reservas Activas</h1>
            <p>Fecha de emisión: ${new Date().toLocaleString()}</p>
            
            <table>
                <thead>
                    <tr>
                        <th>Habitación</th>
                        <th>Tipo</th>
                        <th>Cliente</th>
                        <th>DNI</th>
                        <th>Teléfono</th>
                        <th>Entrada</th>
                        <th>Salida</th>
                    </tr>
                </thead>
                <tbody>
    `;

    // 4. Llenar la tabla
    let lastHotel = "";
    
    occupied.forEach(r => {
        // Si cambia de hotel, ponemos un separador
        if (r.hotel !== lastHotel) {
            printContent += `
                <tr>
                    <td colspan="7" class="hotel-group">${r.hotel}</td>
                </tr>
            `;
            lastHotel = r.hotel;
        }

        printContent += `
            <tr>
                <td><strong>${r.number}</strong></td>
                <td>${r.type}</td>
                <td>${r.client}</td>
                <td>${r.dni}</td>
                <td>${r.phone}</td>
                <td>${r.checkIn}</td>
                <td>${r.checkOut}</td>
            </tr>
        `;
    });

    printContent += `
                </tbody>
            </table>
            <br>
            <p style="text-align:center; color:#777;">Hotel</p>
        </body>
        </html>
    `;

    // 5. Abrir ventana de impresión
    const win = window.open('', '', 'height=700,width=900');
    win.document.write(printContent);
    win.document.close(); // Necesario para que termine de cargar
    
    // Esperar un poquito para que carguen estilos y lanzar imprimir
    setTimeout(() => {
        win.print();
        // win.close(); // Opcional: Cerrar ventana automáticamente después de imprimir
    }, 500);
}