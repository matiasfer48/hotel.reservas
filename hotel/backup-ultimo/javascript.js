let rooms = [];
let selectedRoom = null;
let lastCSVContent = "";
let isAdminMode = false;
let tempPriceList = [];
let isSaving = false; // NUEVO: Bandera para evitar choques

// --- 1. GESTOR DE PRECIOS ---
function addPriceRule() {
    const pGuest = document.getElementById('temp-guest').value;
    const pVal = document.getElementById('temp-price').value;

    if(!pGuest || !pVal) return alert("Completa los campos");

    tempPriceList = tempPriceList.filter(item => item.guest !== parseInt(pGuest));
    tempPriceList.push({ guest: parseInt(pGuest), price: parseInt(pVal) });
    tempPriceList.sort((a,b) => a.guest - b.guest);

    document.getElementById('temp-guest').value = "";
    document.getElementById('temp-price').value = "";
    document.getElementById('temp-guest').focus();

    renderPriceListVisual();
}

function removePriceRule(guestNum) {
    tempPriceList = tempPriceList.filter(item => item.guest !== guestNum);
    renderPriceListVisual();
}

function renderPriceListVisual() {
    const container = document.getElementById('price-list-visual');
    if(!container) return;
    container.innerHTML = "";
    
    if(tempPriceList.length === 0) {
        container.innerHTML = "<div style='color:#90A4AE; text-align:center; padding:10px; font-style:italic;'>Lista vacía</div>";
        document.getElementById('room-price').value = "";
        return;
    }

    tempPriceList.forEach(item => {
        const div = document.createElement('div');
        div.className = 'price-item';
        div.innerHTML = `
            <span>👤 ${item.guest}p</span>
            <span class="price-val">$${item.price}</span>
            <span class="btn-del-price" onclick="removePriceRule(${item.guest})">✕</span>
        `;
        container.appendChild(div);
    });

    const str = tempPriceList.map(item => `${item.guest}:${item.price}`).join(';');
    document.getElementById('room-price').value = str;
}

// --- 2. CORE OPTIMIZADO ---
window.onload = () => {
    loadData();
    // CAMBIO: Aumentamos a 15000ms (15 segundos) para no saturar al servidor
    setInterval(() => loadData(true), 15000);
};

function loadData(isBackground = false) {
    // Si el modal está abierto o ESTAMOS GUARDANDO, no recargar
    if(isSaving) return; 
    if(document.getElementById('modal') && document.getElementById('modal').style.display === 'flex') return;
    
    const loader = document.getElementById('full-screen-loader');
    if(!isBackground && loader) loader.style.display = 'flex';

    // Agregamos un timestamp aleatorio para evitar caché pero sin saturar
    fetch('datos.csv?v=' + Date.now(), { cache: "no-store" })
        .then(res => { 
            if (!res.ok) return ""; 
            return res.text(); 
        })
        .then(text => {
            if(loader) loader.style.display = 'none';
            
            // Solo procesar si hay cambios o es la primera carga
            if (text && text !== lastCSVContent) {
                lastCSVContent = text;
                processCSV(text);
            }
            
            // Revisar vencimientos siempre, aunque no haya cambios visuales
            autoReleaseExpiredRooms();
        })
        .catch(err => { 
            console.warn("Conexión inestable o servidor ocupado, reintentando luego...");
            if(loader) loader.style.display = 'none'; 
        });
}

function processCSV(csvText) {
    rooms = [];
    if(!csvText || csvText.trim() === "") { renderRooms(); return; }
    
    const lines = csvText.trim().split('\n');
    let startLine = lines[0].toLowerCase().includes('numero') ? 1 : 0;

    for (let i = startLine; i < lines.length; i++) {
        const line = lines[i].trim();
        if (line) {
            const p = line.split(',');
            if(p.length >= 5) {
                rooms.push({ 
                    number: p[0], type: p[1], price: p[2], status: p[3], beds: p[4],
                    client: p[5]||'', dni: p[6]||'', phone: p[7]||'', 
                    checkIn: p[8]||'', checkOut: p[9]||'', dining: parseInt(p[10]) || 0
                });
            }
        }
    }
    renderRooms();
}

// --- AUTO LIMPIEZA ---
function autoReleaseExpiredRooms() {
    const now = new Date();
    let changesMade = false;

    rooms.forEach(r => {
        if (r.status === 'occupied' && r.checkOut) {
            const checkOutDate = new Date(r.checkOut);
            
            // Si la fecha es válida y ya pasó el tiempo
            if (!isNaN(checkOutDate) && now > checkOutDate) {
                console.log(`⏰ Tiempo cumplido: Liberando hab. ${r.number}`);
                
                r.status = 'available';
                r.client = ''; r.dni = ''; r.phone = ''; 
                r.checkIn = ''; r.checkOut = ''; r.dining = 0;
                
                changesMade = true;
            }
        }
    });

    if (changesMade) {
        saveToServer(true); 
    }
}

function renderRooms() {
    const container = document.getElementById('hotel-map');
    if(!container) return;
    container.innerHTML = '';
    
    rooms.sort((a,b) => parseInt(a.number) - parseInt(b.number));

    if(rooms.length === 0) {
        container.innerHTML = "<p style='width:100%; color:#999; margin-top:50px;'>No hay habitaciones cargadas.</p>";
        return;
    }

    rooms.forEach(r => {
        let displayPrice = "Consultar";
        if(r.price && r.price.includes(':')) {
            const firstPrice = r.price.split(';')[0].split(':')[1];
            displayPrice = "Desde $" + firstPrice;
        } else {
            displayPrice = "$" + r.price + " x noche";
        }

        let clientHtml = '';
        if(r.status === 'occupied') {
            const isViajante = r.client.includes('VIAJANTE');
            let cleanName = r.client.split('[')[0].trim();
            const viajanteBadge = isViajante ? `<span class="tag-viajante" style="background:#7B1FA2; color:white; font-size:0.7em; padding:2px 4px; border-radius:3px; margin-left:5px;">VIAJANTE</span>` : '';

            clientHtml = `
                <div class="client-card-box" style="background-color: #FFF8E1; border: 1px solid #FFE0B2; border-radius: 8px; padding: 8px 10px; margin-top: 10px; text-align: left;">
                    <div style="margin-bottom: 4px; font-size: 0.9em;">
                        <span style="margin-right: 4px; font-size: 1.1em;">👤</span>
                        <span style="color: #C62828; font-weight: 800; margin-right: 3px;">Cliente:</span><br>
                        <span style="color: #B71C1C; font-weight: 500; margin-left: 22px;">${cleanName} ${viajanteBadge}</span>
                    </div>
                    <div style="font-size: 0.9em;">
                        <span style="margin-right: 4px; font-size: 1.1em;">📄</span>
                        <span style="color: #E65100; font-weight: 800; margin-right: 3px;">DNI:</span>
                        <span style="color: #E65100; font-weight: bold;">${r.dni || '---'}</span>
                    </div>
                </div>
            `;
        }

        const div = document.createElement('div');
        div.className = `room ${r.status}`;
        if(r.status === 'occupied') {
            div.style.backgroundColor = "#FFF0F0";
            div.style.borderBottom = "6px solid #E57373";
        }

        div.innerHTML = `
            <div class="card-controls" style="display: ${isAdminMode ? 'flex' : 'none'}">
                <button class="btn-mini" style="background:#FF9800;" onclick="startEditRoom('${r.number}', event)">✏️</button>
                <button class="btn-mini" style="background:#F44336;" onclick="deleteRoom('${r.number}', event)">🗑️</button>
            </div>
            <h2 style="font-size:2.5em; margin:5px 0;">${r.number}</h2>
            <p style="font-weight:bold; color:#555; margin:0; font-size:1.1em;">${r.type}</p>
            <p style="font-size:0.85em; color:#777; margin:5px 0;">🛏️ ${r.beds}</p>
            <p style="font-weight:bold; color:#37474F; font-size:1em; margin-bottom:5px;">${displayPrice}</p>
            ${clientHtml}
        `;
        div.onclick = (e) => { 
            if(!e.target.classList.contains('btn-mini')) openModal(r); 
        };
        container.appendChild(div);
    });
}

// --- 3. FUNCIONES ADMIN ---
function toggleAdminMode() {
    isAdminMode = document.getElementById('admin-mode-check').checked;
    const panel = document.getElementById('admin-panel');
    panel.style.display = isAdminMode ? 'block' : 'none';
    renderRooms(); 
    if(!isAdminMode) cancelEdit();
}

function createRoom() {
    const num = document.getElementById('room-num').value;
    const type = document.getElementById('room-type').value;
    const price = document.getElementById('room-price').value; 
    const beds = document.getElementById('room-beds').value;

    if(!num || !price) return alert("Falta precio o número.");
    if(rooms.find(r => r.number == num)) return alert("Número repetido.");

    rooms.push({ 
        number: num, type: type, price: price, status: 'available', beds: beds, 
        client:'', dni:'', phone:'', checkIn:'', checkOut:'', dining: 0 
    });
    saveToServer();
    document.getElementById('room-num').value = "";
    document.getElementById('room-beds').value = "";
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
    document.getElementById('admin-mode-check').checked = true;
    toggleAdminMode();

    const r = rooms.find(r => r.number === num);
    if(!r) return;

    document.getElementById('original-num-edit').value = r.number;
    document.getElementById('room-num').value = r.number;
    document.getElementById('room-type').value = r.type;
    document.getElementById('room-price').value = r.price;
    document.getElementById('room-beds').value = r.beds;
    
    document.getElementById('btn-create').style.display = 'none';
    document.getElementById('btn-update').style.display = 'block';
    document.getElementById('btn-cancel').style.display = 'block';
}

function saveEditRoom() {
    const origNum = document.getElementById('original-num-edit').value;
    const idx = rooms.findIndex(r => r.number === origNum);
    if(idx !== -1) {
        rooms[idx].number = document.getElementById('room-num').value;
        rooms[idx].type = document.getElementById('room-type').value;
        rooms[idx].price = document.getElementById('room-price').value;
        rooms[idx].beds = document.getElementById('room-beds').value;
        saveToServer();
        cancelEdit();
    }
}

function cancelEdit() {
    document.getElementById('room-num').value = "";
    document.getElementById('room-beds').value = "";
    document.getElementById('btn-create').style.display = 'block';
    document.getElementById('btn-update').style.display = 'none';
    document.getElementById('btn-cancel').style.display = 'none';
}

function saveToServer(silent = false) {
    // PROTECCIÓN: Si ya estamos guardando, no hacer nada para evitar errores 502
    if(isSaving) return;
    isSaving = true;

    renderRooms(); 
    let csv = "numero,tipo,precio,estado,camas,cliente,dni,telefono,entrada,salida,gastos\n";
    rooms.forEach(r => {
        csv += `${r.number},${r.type},${r.price},${r.status},${r.beds},${r.client},${r.dni},${r.phone},${r.checkIn},${r.checkOut},${r.dining}\n`;
    });

    fetch('guardar.php', { method: 'POST', body: csv })
        .then(() => {
            isSaving = false; // Liberar semáforo
            if(!silent) console.log("Guardado OK");
        })
        .catch(e => { 
            isSaving = false;
            if(!silent) alert("Error de red al guardar."); 
        });
}

// --- 4. MODAL Y CALCULADORA ---
const guestInput = document.getElementById('guest-count');
const discountInput = document.getElementById('discount-amount');
const travelerCheck = document.getElementById('is-traveler');
const d1 = document.getElementById('check-in');
const d2 = document.getElementById('check-out');
const diningInput = document.getElementById('dining-cost');

function openModal(r) {
    selectedRoom = r;
    document.getElementById('modal').style.display = 'flex';
    document.getElementById('modal-room-num').innerText = r.number;
    document.getElementById('modal-room-desc').innerText = r.type;
    document.getElementById('modal-room-beds').innerText = r.beds;

    if (r.status === 'available') {
        document.getElementById('view-booking').style.display = 'block';
        document.getElementById('view-cancel').style.display = 'none';
        document.getElementById('reservation-form').reset();
        
        guestInput.value = 1;
        discountInput.value = "";
        travelerCheck.checked = false;
        document.getElementById('discount-display').style.display = 'none';
        
        calcTotal(); 
    } else {
        document.getElementById('view-booking').style.display = 'none';
        document.getElementById('view-cancel').style.display = 'block';
        
        document.getElementById('info-client').innerText = r.client.split('[')[0];
        document.getElementById('info-in').innerText = r.checkIn;
        document.getElementById('info-out').innerText = r.checkOut;
        
        diningInput.value = r.dining || 0;
        calculateFinalDebt(); 
    }
}

function closeModal() { document.getElementById('modal').style.display = 'none'; }

// CÁLCULO PRE-RESERVA
function calcTotal() {
    const guests = parseInt(guestInput.value) || 1;
    const discount = parseInt(discountInput.value) || 0;
    
    // Calcular precio unitario
    let unitPrice = 0;
    if(selectedRoom.price && selectedRoom.price.toString().includes(':')) {
        const parts = selectedRoom.price.split(';');
        let priceMap = {};
        let maxPeople = 0;
        parts.forEach(p => {
            const [g, val] = p.split(':');
            priceMap[parseInt(g)] = parseInt(val);
            if(parseInt(g) > maxPeople) maxPeople = parseInt(g);
        });
        unitPrice = priceMap[guests] ? priceMap[guests] : priceMap[maxPeople];
    } else {
        unitPrice = parseInt(selectedRoom.price) || 0;
    }

    document.getElementById('night-price').innerText = unitPrice;

    // Calcular fechas mixtas (Date vs DateTime)
    if(d1.value && d2.value) {
        const dateIn = new Date(d1.value + 'T00:00:00');
        const dateOut = new Date(d2.value); // Este tiene hora

        if(dateOut > dateIn) {
            const diffMs = dateOut - dateIn;
            const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
            
            let total = (diffDays * unitPrice) - discount;
            if(total < 0) total = 0;
            document.getElementById('final-price').innerText = total;
        } else {
            document.getElementById('final-price').innerText = "0";
        }
        
        const disp = document.getElementById('discount-display');
        if(discount > 0) {
            disp.style.display = 'inline';
            disp.innerText = ` (Desc. -$${discount})`;
        } else { disp.style.display = 'none'; }
    } else {
        document.getElementById('final-price').innerText = "0";
    }
}

// CÁLCULO POST-RESERVA (CHECKOUT)
function calculateFinalDebt() {
    // 1. Recuperar Pax
    let pax = 1;
    const match = selectedRoom.client.match(/\((\d+)p\)/);
    if(match) pax = parseInt(match[1]);

    // 2. Precio
    let unitPrice = 0;
    if(selectedRoom.price && selectedRoom.price.toString().includes(':')) {
        const parts = selectedRoom.price.split(';');
        let priceMap = {};
        let maxPeople = 0;
        parts.forEach(p => {
            const [g, val] = p.split(':');
            priceMap[parseInt(g)] = parseInt(val);
            if(parseInt(g) > maxPeople) maxPeople = parseInt(g);
        });
        unitPrice = priceMap[pax] ? priceMap[pax] : priceMap[maxPeople];
    } else {
        unitPrice = parseInt(selectedRoom.price) || 0;
    }

    // 3. Fechas
    const dInStr = selectedRoom.checkIn.includes('T') ? selectedRoom.checkIn : selectedRoom.checkIn + 'T00:00:00';
    const dOutStr = selectedRoom.checkOut.includes('T') ? selectedRoom.checkOut : selectedRoom.checkOut + 'T00:00:00';
    const dateIn = new Date(dInStr);
    const dateOut = new Date(dOutStr);
    let diff = Math.ceil((dateOut - dateIn)/(1000 * 60 * 60 * 24));
    if (diff < 1 || isNaN(diff)) diff = 1;

    const stayTotal = diff * unitPrice;

    // 4. Descuento
    let discount = 0;
    const discMatch = selectedRoom.client.match(/Desc:\$(\d+)/);
    if(discMatch) discount = parseInt(discMatch[1]);

    // 5. Gastos
    const dining = parseInt(document.getElementById('dining-cost').value) || 0;

    // Total
    let total = (stayTotal - discount) + dining;
    if(total < 0) total = 0;

    // Llenar tabla
    document.getElementById('detail-nights').innerText = diff;
    document.getElementById('detail-stay').innerText = stayTotal;
    
    const rowDisc = document.getElementById('row-discount');
    if(discount > 0) {
        rowDisc.style.display = 'table-row';
        document.getElementById('detail-discount').innerText = discount;
    } else { rowDisc.style.display = 'none'; }

    document.getElementById('info-total').innerText = total;
}

guestInput.onchange = calcTotal; 
d1.onchange = calcTotal; 
d2.onchange = calcTotal;
discountInput.oninput = calcTotal;
diningInput.oninput = calculateFinalDebt;

document.getElementById('reservation-form').onsubmit = (e) => {
    e.preventDefault();
    const guests = guestInput.value;
    const isTrav = travelerCheck.checked;
    const disc = discountInput.value;

    selectedRoom.status = 'occupied';
    let extra = `(${guests}p)`;
    if(isTrav) extra += ` [VIAJANTE]`;
    if(disc && disc > 0) extra += ` [Desc:$${disc}]`;
    
    selectedRoom.client = document.getElementById('client').value + " " + extra;
    selectedRoom.dni = document.getElementById('dni').value;
    selectedRoom.phone = document.getElementById('phone').value;
    selectedRoom.checkIn = d1.value;
    selectedRoom.checkOut = d2.value;
    selectedRoom.dining = 0;
    
    saveToServer(); 
    closeModal();
};

function updateExpenses() {
    selectedRoom.dining = parseInt(diningInput.value) || 0;
    saveToServer();
    alert("Gastos actualizados.");
}

function cancelReservation() {
    if(confirm("¿Confirmar Checkout y liberar habitación?")) {
        selectedRoom.status = 'available';
        selectedRoom.client=''; selectedRoom.dni=''; selectedRoom.phone=''; 
        selectedRoom.checkIn=''; selectedRoom.checkOut=''; selectedRoom.dining=0;
        saveToServer(); closeModal();
    }
}