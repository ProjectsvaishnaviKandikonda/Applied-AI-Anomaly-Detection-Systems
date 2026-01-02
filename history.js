// Load history on page load
document.addEventListener('DOMContentLoaded', function() {
    loadHistory();
    
    // Modal close
    document.getElementById('modalClose')?.addEventListener('click', closeModal);
    document.getElementById('detailsModal')?.addEventListener('click', function(e) {
        if (e.target === this) {
            closeModal();
        }
    });
});

// Logout function
async function logout() {
    try {
        const response = await fetch('/api/logout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        });
        
        if (response.ok) {
            window.location.href = '/login';
        }
    } catch (error) {
        console.error('Logout error:', error);
        window.location.href = '/login';
    }
}

// Load history
async function loadHistory() {
    try {
        const response = await fetch('/api/history');
        
        if (!response.ok) {
            throw new Error('Failed to load history');
        }
        
        const data = await response.json();
        displayHistory(data.history);
    } catch (error) {
        console.error('Error loading history:', error);
        document.getElementById('historyContainer').innerHTML = '<p style="text-align: center; color: #ef4444;">Error loading history</p>';
    }
}

// Display history
function displayHistory(history) {
    const container = document.getElementById('historyContainer');
    
    if (!history || history.length === 0) {
        container.style.display = 'none';
        document.getElementById('noHistory').style.display = 'block';
        return;
    }
    
    container.innerHTML = '<div class="history-list"></div>';
    const listEl = container.querySelector('.history-list');
    
    history.forEach(item => {
        const timestamp = new Date(item.timestamp).toLocaleString();
        let modeLabel = '';
        let modeClass = '';
        
        if (item.mode === 'generate') {
            modeLabel = 'Random Generated';
            modeClass = 'mode-generate';
        } else if (item.mode === 'bulk') {
            modeLabel = 'Bulk CSV Upload';
            modeClass = 'mode-bulk';
        } else if (item.mode === 'manual') {
            modeLabel = 'Manual Input';
            modeClass = 'mode-manual';
        } else if (item.mode === 'login_tracking') {
            modeLabel = 'Login Tracking';
            modeClass = 'mode-login';
        }
        
        const historyItem = document.createElement('div');
        historyItem.className = 'history-item ' + modeClass;
        historyItem.onclick = () => viewHistoryDetails(item.transaction_id);
        
        let statsHTML = `
            <div class="history-stat">
                <div class="history-stat-label">Mode</div>
                <div class="history-stat-value">${modeLabel}</div>
            </div>
            <div class="history-stat">
                <div class="history-stat-label">Total Records</div>
                <div class="history-stat-value">${item.total_records}</div>
            </div>
            <div class="history-stat">
                <div class="history-stat-label">High Risk</div>
                <div class="history-stat-value" style="color: #ef4444;">${item.high_risk}</div>
            </div>
            <div class="history-stat">
                <div class="history-stat-label">Medium Risk</div>
                <div class="history-stat-value" style="color: #f59e0b;">${item.medium_risk}</div>
            </div>
            <div class="history-stat">
                <div class="history-stat-label">Low Risk</div>
                <div class="history-stat-value" style="color: #10b981;">${item.low_risk}</div>
            </div>`;
        
        // Add latest risk info for login tracking
        if (item.mode === 'login_tracking' && item.latest_risk_level) {
            const riskColor = item.latest_risk_level === 'HIGH' ? '#ef4444' : 
                            item.latest_risk_level === 'MEDIUM' ? '#f59e0b' : '#10b981';
            statsHTML += `
            <div class="history-stat">
                <div class="history-stat-label">Latest Risk</div>
                <div class="history-stat-value" style="color: ${riskColor};">${item.latest_risk_level}</div>
            </div>`;
        }
        
        historyItem.innerHTML = `
            <div class="history-header">
                <div class="history-id">Transaction ID: ${item.transaction_id.substring(0, 8)}...</div>
                <div class="history-timestamp">${timestamp}</div>
            </div>
            <div class="history-stats">
                ${statsHTML}
            </div>
        `;
        
        listEl.appendChild(historyItem);
    });
}

// View history details
async function viewHistoryDetails(transactionId) {
    try {
        const response = await fetch(`/api/history/${transactionId}`);
        
        if (!response.ok) {
            throw new Error('Failed to load transaction details');
        }
        
        const data = await response.json();
        displayHistoryModal(data);
    } catch (error) {
        console.error('Error loading details:', error);
        alert('Error loading transaction details');
    }
}

// Display history modal
function displayHistoryModal(data) {
    const modalBody = document.getElementById('modalBody');
    const timestamp = new Date(data.timestamp).toLocaleString();
    let modeLabel = '';
    
    if (data.mode === 'generate') {
        modeLabel = 'Random Generated';
    } else if (data.mode === 'bulk') {
        modeLabel = 'Bulk CSV Upload';
    } else if (data.mode === 'manual') {
        modeLabel = 'Manual Input';
    } else if (data.mode === 'login_tracking') {
        modeLabel = 'Login Tracking (Actual Login Attempts)';
    }
    
    let html = `
        <div class="detail-section">
            <h4>Transaction Summary</h4>
            <div class="detail-grid">
                <div class="detail-item">
                    <div class="detail-label">Transaction ID</div>
                    <div class="detail-value">${data.transaction_id}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Timestamp</div>
                    <div class="detail-value">${timestamp}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Mode</div>
                    <div class="detail-value">${modeLabel}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Total Records</div>
                    <div class="detail-value">${data.total_records}</div>
                </div>`;
    
    // Add latest risk info for login tracking
    if (data.mode === 'login_tracking' && data.latest_risk_level) {
        const riskColor = data.latest_risk_level === 'HIGH' ? '#ef4444' : 
                        data.latest_risk_level === 'MEDIUM' ? '#f59e0b' : '#10b981';
        html += `
                <div class="detail-item">
                    <div class="detail-label">Latest Risk Level</div>
                    <div class="detail-value" style="color: ${riskColor}; font-weight: 700;">${data.latest_risk_level}</div>
                </div>
                <div class="detail-item" style="grid-column: 1 / -1;">
                    <div class="detail-label">Latest Risk Message</div>
                    <div class="detail-value">${data.latest_risk_message}</div>
                </div>`;
    }
    
    html += `
            </div>
        </div>

        <div class="detail-section">
            <h4>Risk Summary</h4>
            <div class="detail-grid">
                <div class="detail-item">
                    <div class="detail-label">High Risk</div>
                    <div class="detail-value" style="color: #ef4444;">${data.high_risk}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Medium Risk</div>
                    <div class="detail-value" style="color: #f59e0b;">${data.medium_risk}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Low Risk</div>
                    <div class="detail-value" style="color: #10b981;">${data.low_risk}</div>
                </div>
            </div>
        </div>

        <div class="detail-section">
            <h4>All Records</h4>
            <div class="table-wrapper">
                <table class="results-table">
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>Timestamp</th>
                            <th>User ID</th>
                            <th>IP Address</th>
                            <th>Country</th>
                            <th>Device</th>
                            <th>Success</th>
                            <th>Risk Level</th>
                            <th>Risk Message</th>
                        </tr>
                    </thead>
                    <tbody>
    `;
    
    data.records.forEach(record => {
        html += `
            <tr>
                <td>${record.id}</td>
                <td>${record.timestamp}</td>
                <td>${truncateText(record.user_id, 10)}</td>
                <td>${record.ip_address}</td>
                <td>${record.country}</td>
                <td>${record.device_type}</td>
                <td>
                    <span class="badge badge-${record.login_successful ? 'success' : 'danger'}">
                        ${record.login_successful ? 'Success' : 'Failed'}
                    </span>
                </td>
                <td>
                    <span class="badge badge-${record.risk_badge}">
                        ${record.risk_level}
                    </span>
                </td>
                <td style="max-width: 300px; font-size: 0.85rem;">${record.risk_message}</td>
            </tr>
        `;
    });
    
    html += `
                    </tbody>
                </table>
            </div>
        </div>
    `;
    
    modalBody.innerHTML = html;
    document.getElementById('detailsModal').style.display = 'flex';
}

// Close modal
function closeModal() {
    document.getElementById('detailsModal').style.display = 'none';
}

// Utility function
function truncateText(text, maxLength) {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
}