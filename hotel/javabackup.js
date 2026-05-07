let rooms = [];
let selectedRoom = null;
let lastCSVContent = "";
let isAdminMode = false;

// --- 1. INICIALIZACIÓN ---
window.onload = () => {
    loadData();
    setInterval(() => loadData(true), 10000);
};

function loadData(isBackground = false) {
    if(document.getElementById('modal') && document.getElementById('modal').style.display === 'flex') return;
    
    const loader = document.getElementById('loading-indicator');
    if(!isBackground && loader) loader.style.display = 'block';

    fetch('datos.csv?v=' + Date.now(), { cache: "no-store" })
        .then(res => {
            if (!res.ok) throw new Error("No se pudo leer el archivo CSV");
            return res.text();
        })
        .then(text => {
            if(loader) loader.style.display = 'none';
            if (text !== lastCSVContent) {
                lastCSVContent = text;
                processCSV(text);
            }
        })
        .catch(err => {
            console.error(err);
            if(loader) loader.style.display = 'none';
        });
}

function processCSV(csvText) {
    rooms = [];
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

    rooms.forEach(r => {
        const div = document.createElement('div');
        div.className = `room ${r.status}`;
        div.innerHTML = `
            <div class="card-admin-controls" style="display: ${isAdminMode ? 'flex' : 'none'}">
                <button class="btn-mini btn-edit-card" onclick="startEditRoom('${r.number}', event)">✏️</button>
                <button class="btn-mini btn-del-card" onclick="deleteRoom('${r.number}', event)">🗑️</button>
            </div>
            <h2>${r.number}</h2>
            <p style="font-weight:bold; color:#555;">${r.type}</p>
            <p style="font-size:0.8em; color:#666; margin: 2px 0;">🛏️ ${r.beds}</p>
            
            <p class="price-tag">$${r.price} <small>x noche</small></p>
            
            ${r.status === 'occupied' ? `<span class="guest-name" style="color:red; font-size:0.8em; display:block;">👤 ${r.client}</span>` : ''}
        `;
        div.onclick = () => { if(!isAdminMode) openModal(r); };
        container.appendChild(div);
    });
}

// --- 3. MODO ADMINISTRADOR ---
function toggleAdminMode() {
    const checkbox = document.getElementById('admin-mode-check');
    if(checkbox) isAdminMode = checkbox.checked;
    const panel = document.getElementById('admin-panel');
    if(panel) panel.style.display = isAdminMode ? 'block' : 'none';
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

    rooms.push({
        number: num, type: type, price: parseInt(price), status: 'available', beds: beds,
        client:'', dni:'', phone:'', checkIn:'', checkOut:''
    });
    saveToServer();
    alert("Habitación Creada");
    cancelEdit();
}

function deleteRoom(num, event) {
    event.stopPropagation();
    if(confirm(`¿Eliminar habitación ${num}?`)) {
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

    document.getElementById('form-title').innerText = `Editando Habitación ${num}`;
    document.getElementById('btn-create').style.display = 'none';
    document.getElementById('btn-update').style.display = 'inline-block';
    document.getElementById('btn-cancel').style.display = 'inline-block';
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function saveEditRoom() {
    const originalNum = document.getElementById('original-num-edit').value;
    const newNum = document.getElementById('room-num').value;
    
    if(newNum !== originalNum && rooms.find(r => r.number == newNum)) {
        return alert("Ese número ya existe.");
    }

    const index = rooms.findIndex(r => r.number === originalNum);
    if(index !== -1) {
        rooms[index].number = newNum;
        rooms[index].type = document.getElementById('room-type').value;
        rooms[index].price = parseInt(document.getElementById('room-price').value);
        rooms[index].beds = document.getElementById('room-beds').value;
        saveToServer();
        alert("Guardado");
        cancelEdit();
    }
}

function cancelEdit() {
    document.getElementById('room-num').value = '';
    document.getElementById('room-price').value = '';
    document.getElementById('room-beds').value = '';
    
    document.getElementById('form-title').innerText = "Agregar Nueva Habitación";
    document.getElementById('btn-create').style.display = 'inline-block';
    document.getElementById('btn-update').style.display = 'none';
    document.getElementById('btn-cancel').style.display = 'none';
}

// --- 4. GUARDADO EN SERVIDOR ---
function saveToServer() {
    let csv = "numero,tipo,precio,estado,camas,cliente,dni,telefono,entrada,salida\n";
    rooms.forEach(r => {
        csv += `${r.number},${r.type},${r.price},${r.status},${r.beds},${r.client},${r.dni},${r.phone},${r.checkIn},${r.checkOut}\n`;
    });

    fetch('guardar.php', { method: 'POST', body: csv })
        .then(res => {
            if (!res.ok) throw new Error("Error server");
            return res.text();
        })
        .then(text => {
            console.log("Guardado OK");
            loadData(true);
        })
        .catch(err => {
            console.error(err);
            alert("❌ Error al guardar. Cierra el archivo Excel si lo tienes abierto.");
        });
}

// --- 5. MODAL Y CÁLCULOS (PRECIO POR HABITACIÓN) ---

function openModal(r) {
    selectedRoom = r;
    const modal = document.getElementById('modal');
    if(!modal) return;
    
    modal.style.display = 'flex';
    document.getElementById('modal-room-num').innerText = r.number;
    document.getElementById('modal-room-desc').innerText = `${r.type} ($${r.price} por noche)`; // Cambio texto
    document.getElementById('modal-room-beds').innerText = r.beds;

    if (r.status === 'available') {
        document.getElementById('view-booking').style.display = 'block';
        document.getElementById('view-cancel').style.display = 'none';
        document.getElementById('reservation-form').reset();
        
        // Ponemos 1 persona por defecto, pero no afectará precio
        if(document.getElementById('guest-count')) document.getElementById('guest-count').value = 1;
        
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

function closeModal() { 
    const modal = document.getElementById('modal');
    if(modal) modal.style.display = 'none'; 
}

// CÁLCULO DE PRECIO (SOLO DÍAS * PRECIO HABITACIÓN)
const d1 = document.getElementById('check-in');
const d2 = document.getElementById('check-out');
const guestInput = document.getElementById('guest-count');

if(d1 && d2) {
    const calc = () => {
        if(d1.value && d2.value && d2.value > d1.value) {
            const diff = Math.ceil((new Date(d2.value) - new Date(d1.value))/(86400000));
            
            // CAMBIO: Ya NO multiplicamos por 'guestInput.value'
            // El precio es fijo por habitación, sin importar cuántos entren
            const total = diff * selectedRoom.price; 
            
            document.getElementById('final-price').innerText = total;
        } else {
            document.getElementById('final-price').innerText = "0";
        }
    };

    d1.onchange = calc; 
    d2.onchange = calc;
    // Si cambian las personas, no recalculamos precio, pero mantenemos el evento por si acaso
    if(guestInput) guestInput.onchange = calc; 
}

// SUBMIT RESERVA
const resForm = document.getElementById('reservation-form');
if(resForm) {
    resForm.onsubmit = (e) => {
        e.preventDefault();
        
        // Obtenemos la cantidad de personas solo para guardarlo como texto informativo
        const guests = document.getElementById('guest-count') ? document.getElementById('guest-count').value : "1";
        
        selectedRoom.status = 'occupied';
        selectedRoom.client = document.getElementById('client').value + ` (${guests} pers)`;
        selectedRoom.dni = document.getElementById('dni').value;
        selectedRoom.phone = document.getElementById('phone').value;
        selectedRoom.checkIn = document.getElementById('check-in').value;
        selectedRoom.checkOut = document.getElementById('check-out').value;
        
        saveToServer(); 
        closeModal();
    };
}

function cancelReservation() {
    if(confirm("¿Liberar habitación?")) {
        selectedRoom.status = 'available';
        selectedRoom.client=''; 
        selectedRoom.dni=''; 
        selectedRoom.phone=''; 
        selectedRoom.checkIn=''; 
        selectedRoom.checkOut='';
        saveToServer(); 
        closeModal();
    }
}