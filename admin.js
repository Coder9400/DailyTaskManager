// --- CONFIGURATION ---
const GOOGLE_SHEET_URL = 'YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL'; // PASTE YOUR URL HERE

class ReservationManager {
    constructor() {
        this.storageKey = 'rotlo_reservations';
        this.settingsKey = 'rotlo_settings';
        this.init();
    }

    init() {
        if (!localStorage.getItem(this.storageKey)) {
            localStorage.setItem(this.storageKey, JSON.stringify([]));
        }
        if (!localStorage.getItem(this.settingsKey)) {
            localStorage.setItem(this.settingsKey, JSON.stringify({
                isClosed: false,
                maxPerSlot: 10
            }));
        }
    }

    getReservations() {
        return JSON.parse(localStorage.getItem(this.storageKey)) || [];
    }

    getSettings() {
        return JSON.parse(localStorage.getItem(this.settingsKey)) || { isClosed: false };
    }

    updateSettings(newSettings) {
        const settings = this.getSettings();
        const updated = { ...settings, ...newSettings };
        localStorage.setItem(this.settingsKey, JSON.stringify(updated));
    }

    updateStatus(id, status) {
        const reservations = this.getReservations();
        const index = reservations.findIndex(r => r.id === id);
        if (index !== -1) {
            reservations[index].status = status;
            localStorage.setItem(this.storageKey, JSON.stringify(reservations));
        }
    }

    deleteReservation(id) {
        let reservations = this.getReservations();
        reservations = reservations.filter(r => r.id !== id);
        localStorage.setItem(this.storageKey, JSON.stringify(reservations));
    }

    async syncWithSheets() {
        if (GOOGLE_SHEET_URL === 'YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL') {
            console.warn('Sync skipped: Google Sheet URL not configured.');
            return;
        }

        console.log('Syncing reservations from Google Sheets...');
        try {
            const response = await fetch(GOOGLE_SHEET_URL);
            const sheetData = await response.json();
            
            if (Array.isArray(sheetData)) {
                console.log(`Successfully fetched ${sheetData.length} entries from Sheets.`);
                const localReservations = this.getReservations();
                const localIds = new Set(localReservations.map(r => r.id));
                const newItems = sheetData.filter(r => !localIds.has(r.id));
                
                if (newItems.length > 0) {
                    console.log(`Found ${newItems.length} new entries. Updating local storage.`);
                    const updated = [...localReservations, ...newItems];
                    localStorage.setItem(this.storageKey, JSON.stringify(updated));
                    return true;
                }
            }
        } catch (e) { console.error('Sheet Sync Error:', e); }
        return false;
    }
}

const resManager = new ReservationManager();

// --- UI Logic ---
document.addEventListener('DOMContentLoaded', () => {
    const tableBody = document.getElementById('reservationTableBody');
    const emergencyToggle = document.getElementById('emergencyToggle');
    const statToday = document.getElementById('statToday');
    const statGuests = document.getElementById('statGuests');

    // Initial Toggle State
    emergencyToggle.checked = resManager.getSettings().isClosed;

    emergencyToggle.addEventListener('change', (e) => {
        resManager.updateSettings({ isClosed: e.target.checked });
        alert(e.target.checked ? "Online bookings PAUSED!" : "Online bookings RESUMED!");
    });

    async function renderTable() {
        await resManager.syncWithSheets();
        const reservations = resManager.getReservations().reverse(); // Show latest first
        tableBody.innerHTML = '';
        
        let todayCount = 0;
        let activeGuests = 0;
        const todayStr = new Date().toISOString().split('T')[0];

        reservations.forEach(res => {
            if (res.date === todayStr) todayCount++;
            if (res.status === 'checked-in') activeGuests += parseInt(res.guests);

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong>${res.id}</strong></td>
                <td>${res.name} ${res.occasion !== 'none' ? `<i class="fas fa-gift" style="color:var(--c-primary)" title="${res.occasion}"></i>` : ''}</td>
                <td>${res.phone || 'N/A'}</td>
                <td>${res.time}</td>
                <td>${res.guests} Pax</td>
                <td>${res.thali.charAt(0).toUpperCase() + res.thali.slice(1)}</td>
                <td><span class="status-badge status-${res.status}">${res.status}</span></td>
                <td style="display:flex; gap:0.5rem;">
                    ${res.status === 'confirmed' ? `
                        <button class="action-btn btn-checkin" onclick="updateResStatus('${res.id}', 'checked-in')">Check In</button>
                        <button class="action-btn btn-cancel" onclick="updateResStatus('${res.id}', 'cancelled')">Cancel</button>
                    ` : res.status === 'checked-in' ? `
                         <button class="action-btn btn-proceed" onclick="proceedToSheets('${res.id}')"><i class="fas fa-cloud-upload-alt"></i> Proceed</button>
                    ` : `
                        <span style="color: #999;">Result recorded</span>
                    `}
                    <button class="action-btn btn-delete" onclick="confirmDelete('${res.id}')" title="Delete Entry"><i class="fas fa-trash"></i></button>
                </td>
            `;
            tableBody.appendChild(tr);
        });

        statToday.textContent = todayCount;
        statGuests.textContent = activeGuests;
        document.getElementById('statSlots').textContent = resManager.getSettings().maxPerSlot - todayCount;
    }

    // Global function for onclick
    window.updateResStatus = (id, status) => {
        resManager.updateStatus(id, status);
        renderTable();
    };

    window.confirmDelete = (id) => {
        if (confirm("Are you sure you want to delete this entry? This will update your availability metrics.")) {
            resManager.deleteReservation(id);
            renderTable();
        }
    };

    window.proceedToSheets = async (id) => {
        const reservations = resManager.getReservations();
        const res = reservations.find(r => r.id === id);
        if (!res) return;

        const btn = document.querySelector(`button[onclick="proceedToSheets('${id}')"]`);
        const originalHtml = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Syncing...';
        btn.disabled = true;

        if (GOOGLE_SHEET_URL === 'YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL') {
            alert("Please configure your Google Sheets API URL in admin.js first.");
            btn.innerHTML = originalHtml;
            btn.disabled = false;
            return;
        }

        try {
            const response = await fetch(GOOGLE_SHEET_URL, {
                method: 'POST',
                mode: 'no-cors', // Common for Apps Script
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(res)
            });

            alert(`Success! Data for ${res.name} has been synced to Google Sheets.`);
            btn.innerHTML = '<i class="fas fa-check"></i> Synced';
            btn.classList.replace('btn-proceed', 'btn-delete');
        } catch (error) {
            console.error('Sheets Error:', error);
            alert("Failed to sync to Google Sheets. Please check your connection.");
            btn.innerHTML = originalHtml;
            btn.disabled = false;
        }
    };

    window.logout = () => {
        localStorage.removeItem('rotlo_admin_session');
        window.location.href = 'login.html';
    };

    renderTable();
    setInterval(renderTable, 10000);
});
