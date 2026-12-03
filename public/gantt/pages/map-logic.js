/**
 * Map Logic for Regional Impact Tracking
 * Initializes Leaflet.js map centered on India and provides hooks for markers
 */

let regionalMap = null;
let mapLayerGroup = null;

document.addEventListener('DOMContentLoaded', () => {
    const mapContainer = document.getElementById('india-map');
    if (!mapContainer) return;

    // Wire up the Add Location button using capture-phase listener to prevent
    // Leaflet's event handling from swallowing the click.
    const addBtn = document.getElementById('open-add-marker-btn');
    if (addBtn) {
        addBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            const modal = document.getElementById('add-marker-modal');
            if (modal) {
                modal.style.display = 'flex';
            }
        }, true /* capture phase */);
    }

    // Wait for Supabase to be ready before initializing
    if (window.supabaseClientReady) {
        window.supabaseClientReady.then(() => initIndiaMap());
    } else {
        // Fallback: try after a short delay
        setTimeout(initIndiaMap, 1500);
    }
});

function initIndiaMap() {
    const mapContainer = document.getElementById('india-map');
    if (!mapContainer || regionalMap) return; // Don't init twice

    const indiaCenter = [22.5937, 78.9629];
    const initialZoom = 4.5;

    regionalMap = L.map('india-map').setView(indiaCenter, initialZoom);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(regionalMap);

    mapLayerGroup = L.layerGroup().addTo(regionalMap);

    console.log('[Map] Initialized successfully.');
    loadMapData();

    // Reload markers when admin switches client
    window.addEventListener('clientChanged', () => loadMapData());
}

/**
 * Loads markers from Supabase for the currently selected client
 */
async function loadMapData() {
    if (!regionalMap || !window.supabaseClient || !mapLayerGroup) return;

    try {
        let query = window.supabaseClient.from('gantt_map_markers').select('*');
        if (window.currentClientId) {
            query = query.eq('client_id', window.currentClientId);
        }

        const { data: markers, error } = await query;
        if (error) {
            console.error('[Map] Error loading markers:', error.message);
            return;
        }

        mapLayerGroup.clearLayers();

        if (!markers || markers.length === 0) {
            console.log('[Map] No markers found for this client.');
            return;
        }

        markers.forEach(marker => {
            const color = marker.entity_type === 'center' ? '#ef4444' : '#3b82f6';

            let popupContent = `<div style="font-family:inherit; min-width:160px;">`;
            popupContent += `<b style="font-size:1rem; color:#1e3a8a;">${window.esc ? window.esc(marker.name) : marker.name}</b><br>`;
            popupContent += `<div style="margin-top:5px; font-size:0.85rem;"><b>Type:</b> ${window.esc ? window.esc(marker.role_or_type || (marker.entity_type === 'center' ? 'Center/Hub' : 'Member')) : (marker.role_or_type || (marker.entity_type === 'center' ? 'Center/Hub' : 'Member'))}</div>`;
            if (marker.contact_or_address) {
                popupContent += `<div style="margin-top:3px; font-size:0.85rem;"><b>Details:</b> ${window.esc ? window.esc(marker.contact_or_address) : marker.contact_or_address}</div>`;
            }
            popupContent += `</div>`;

            L.circleMarker([marker.latitude, marker.longitude], {
                radius: 9,
                fillColor: color,
                color: '#ffffff',
                weight: 2.5,
                opacity: 1,
                fillOpacity: 0.85
            })
            .bindPopup(popupContent)
            .addTo(mapLayerGroup);
        });

        console.log(`[Map] Loaded ${markers.length} marker(s).`);

    } catch (err) {
        console.error('[Map] Unexpected error:', err);
    }
}

/**
 * Called when "Save Location" button is clicked inside the modal form
 */
window.saveMarker = async function(e) {
    if (e && typeof e.preventDefault === 'function') {
        e.preventDefault();
    }
    if (!window.supabaseClient) {
        alert('Database not connected. Please refresh the page.');
        return;
    }

    if (!window.currentClientId) {
        alert('No client selected. Please select a client from the top of the dashboard first.');
        return;
    }

    const type    = document.getElementById('marker-type')?.value;
    const name    = document.getElementById('marker-name')?.value?.trim();
    const latVal  = document.getElementById('marker-lat')?.value;
    const lngVal  = document.getElementById('marker-lng')?.value;
    const role    = document.getElementById('marker-role')?.value?.trim();
    const contact = document.getElementById('marker-contact')?.value?.trim();

    if (!name) { alert('Please enter a Name.'); return; }
    if (!latVal || !lngVal) { alert('Please enter Latitude and Longitude.'); return; }

    const lat = parseFloat(latVal);
    const lng = parseFloat(lngVal);

    if (isNaN(lat) || isNaN(lng)) { alert('Latitude and Longitude must be valid numbers.'); return; }

    const saveBtn = document.getElementById('save-marker-btn');
    if (saveBtn) {
        saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
        saveBtn.disabled = true;
    }

    try {
        const { error } = await window.supabaseClient.from('gantt_map_markers').insert([{
            client_id: window.currentClientId,
            entity_type: type,
            name: name,
            latitude: lat,
            longitude: lng,
            role_or_type: role || null,
            contact_or_address: contact || null
        }]);

        if (error) throw error;

        // Close & reset
        document.getElementById('add-marker-modal').style.display = 'none';
        document.getElementById('add-marker-form').reset();

        // Reload map
        await loadMapData();
        console.log('[Map] Marker saved successfully.');

    } catch (err) {
        console.error('[Map] Save failed:', err);
        alert('Failed to save: ' + (err.message || 'Unknown error'));
    } finally {
        if (saveBtn) {
            saveBtn.innerHTML = '<i class="fas fa-save"></i> Save Location';
            saveBtn.disabled = false;
        }
    }
};
