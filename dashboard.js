let currentMode = 'generate';
let resultsData = null;
let recordCounter = 0;
let bulkRecordCounter = 0;
let bulkFileData = null;

document.addEventListener('DOMContentLoaded', function() {
    loadUserInfo();
    initializeEventListeners();
    addManualRecord();
});

function loadUserInfo() {
    const userInfo = document.getElementById('userInfo');
    userInfo.textContent = 'User: ' + (sessionStorage.getItem('username') || 'Guest');
}

function initializeEventListeners() {
    // Logout
    document.getElementById('logoutBtn').addEventListener('click', async () => {
        await fetch('/api/logout', { method: 'POST' });
        window.location.href = '/';
    });

    // Navigation tabs
    document.querySelectorAll('.nav-tab').forEach(btn => {
        btn.addEventListener('click', function() {
            switchSection(this.dataset.section);
        });
    });

    // Mode selection
    document.querySelectorAll('.mode-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            switchMode(this.dataset.mode);
        });
    });

    // Analysis section
    document.getElementById('generateBtn').addEventListener('click', generateAndPredict);
    document.getElementById('predictBtn').addEventListener('click', predictManual);
    document.getElementById('addRecordBtn').addEventListener('click', addManualRecord);
    document.getElementById('exportBtn').addEventListener('click', exportResults);
    document.getElementById('modalClose').addEventListener('click', closeModal);
    document.getElementById('detailsModal').addEventListener('click', function(e) {
        if (e.target === this) closeModal();
    });

    // Bulk upload
    document.querySelectorAll('.upload-tab-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            switchUploadMode(this.dataset.uploadMode);
        });
    });

    const uploadArea = document.getElementById('uploadArea');
    uploadArea.addEventListener('click', () => document.getElementById('csvFile').click());
    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.style.borderColor = '#2563eb';
        uploadArea.style.backgroundColor = '#f0f4ff';
    });
    uploadArea.addEventListener('dragleave', () => {
        uploadArea.style.borderColor = '#e2e8f0';
        uploadArea.style.backgroundColor = '#f8fafc';
    });
    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.style.borderColor = '#e2e8f0';
        uploadArea.style.backgroundColor = '#f8fafc';
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleCSVFile(files[0]);
        }
    });

    document.getElementById('csvFile').addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleCSVFile(e.target.files[0]);
        }
    });

    document.getElementById('addBulkRecordBtn').addEventListener('click', addBulkManualRecord);
    document.getElementById('processBulkBtn').addEventListener('click', processBulkUpload);

    // History
    document.querySelector('[data-section="history"]').addEventListener('click', loadHistory);
}

function switchSection(section) {
    document.querySelectorAll('.section').forEach(s => s.style.display = 'none');
    document.querySelectorAll('.nav-tab').forEach(btn => btn.classList.remove('active'));
    
    document.getElementById(section + 'Section').style.display = 'block';
    document.querySelector(`[data-section="${section}"]`).classList.add('active');

    if (section === 'history') {
        loadHistory();
    }
}

function switchMode(mode) {
    currentMode = mode;
    document.querySelectorAll('.mode-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mode === mode);
    });

    if (mode === 'generate') {
        document.getElementById('generateConfig').style.display = 'block';
        document.getElementById('manualConfig').style.display = 'none';
    } else {
        document.getElementById('generateConfig').style.display = 'none';
        document.getElementById('manualConfig').style.display = 'block';
    }

    document.getElementById('resultsSection').style.display = 'none';
}

function switchUploadMode(mode) {
    document.querySelectorAll('.upload-tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.uploadMode === mode);
    });

    document.getElementById('csvUploadPanel').style.display = mode === 'csv' ? 'block' : 'none';
    document.getElementById('manualBulkPanel').style.display = mode === 'manual' ? 'block' : 'none';
}

function handleCSVFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        bulkFileData = e.target.result;
        showMessage('CSV file loaded successfully', 'success');
    };
    reader.readAsText(file);
}

async function generateAndPredict() {
    const config = {
        num_records: document.getElementById('numRecords').value,
        user_id_mode: document.getElementById('userIdMode').value,
        ip_mode: document.getElementById('ipMode').value,
        country_mode: document.getElementById('countryMode').value,
        browser_mode: document.getElementById('browserMode').value,
        device_mode: document.getElementById('deviceMode').value,
        success_rate: document.getElementById('successRate').value
    };

    await makePrediction('generate', { config });
}

async function predictManual() {
    const records = [];
    document.querySelectorAll('.manual-record').forEach(elem => {
        const record = {
            timestamp: elem.querySelector('[name="timestamp"]').value,
            user_id: elem.querySelector('[name="user_id"]').value,
            ip_address: elem.querySelector('[name="ip_address"]').value,
            country: elem.querySelector('[name="country"]').value,
            region: elem.querySelector('[name="region"]').value,
            city: elem.querySelector('[name="city"]').value,
            asn: elem.querySelector('[name="asn"]').value,
            browser: elem.querySelector('[name="browser"]').value,
            os: elem.querySelector('[name="os"]').value,
            device_type: elem.querySelector('[name="device_type"]').value,
            login_successful: elem.querySelector('[name="login_successful"]').value,
            user_agent: elem.querySelector('[name="user_agent"]').value
        };
        records.push(record);
    });

    if (records.length === 0) {
        showMessage('Please add at least one record', 'error');
        return;
    }

    await makePrediction('manual', { records });
}

async function makePrediction(mode, data) {
    showLoading();

    try {
        const response = await fetch('/api/predict', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ mode, ...data })
        });

        if (!response.ok) throw new Error('Prediction failed');

        const result = await response.json();
        resultsData = result;
        displayResults(result);
    } catch (error) {
        showMessage('Error: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

function displayResults(data) {
    document.getElementById('totalRecords').textContent = data.total_records;
    document.getElementById('highRisk').textContent = `${data.high_risk} (${((data.high_risk / data.total_records) * 100).toFixed(1)}%)`;
    document.getElementById('mediumRisk').textContent = `${data.medium_risk} (${((data.medium_risk / data.total_records) * 100).toFixed(1)}%)`;
    document.getElementById('lowRisk').textContent = `${data.low_risk} (${((data.low_risk / data.total_records) * 100).toFixed(1)}%)`;

    const tbody = document.getElementById('resultsTableBody');
    tbody.innerHTML = '';

    data.records.forEach((record, index) => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${record.id}</td>
            <td>${record.timestamp}</td>
            <td>${truncateText(record.user_id, 12)}</td>
            <td>${record.ip_address}</td>
            <td>${record.country}</td>
            <td>${truncateText(record.browser, 20)}</td>
            <td>${record.device_type}</td>
            <td><span class="status-icon">${record.login_successful ? 'Yes' : 'No'}</span></td>
            <td><span class="badge badge-${record.risk_badge}">${record.risk_level}</span></td>
            <td><button class="details-btn" onclick="showDetails(${index})">View</button></td>
        `;
        tbody.appendChild(row);
    });

    document.getElementById('resultsSection').style.display = 'block';
    document.getElementById('resultsSection').scrollIntoView({ behavior: 'smooth' });
}

function showDetails(index) {
    const record = resultsData.records[index];
    
    const modalBody = document.getElementById('modalBody');
    modalBody.innerHTML = `
        <div class="detail-section">
            <h4>Login Information</h4>
            <div class="detail-grid">
                <div class="detail-item">
                    <div class="detail-label">Timestamp</div>
                    <div class="detail-value">${record.timestamp}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">User ID</div>
                    <div class="detail-value">${record.user_id}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">IP Address</div>
                    <div class="detail-value">${record.ip_address}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Status</div>
                    <div class="detail-value">${record.login_successful ? 'Successful' : 'Failed'}</div>
                </div>
            </div>
        </div>

        <div class="detail-section">
            <h4>Geographic Information</h4>
            <div class="detail-grid">
                <div class="detail-item">
                    <div class="detail-label">Country</div>
                    <div class="detail-value">${record.country}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Region</div>
                    <div class="detail-value">${record.region}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">City</div>
                    <div class="detail-value">${record.city}</div>
                </div>
            </div>
        </div>

        <div class="detail-section">
            <h4>Device Information</h4>
            <div class="detail-grid">
                <div class="detail-item">
                    <div class="detail-label">Browser</div>
                    <div class="detail-value">${record.browser}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Operating System</div>
                    <div class="detail-value">${record.os}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Device Type</div>
                    <div class="detail-value">${record.device_type}</div>
                </div>
            </div>
        </div>

        <div class="detail-section">
            <h4>Risk Analysis</h4>
            <div class="detail-grid">
                <div class="detail-item">
                    <div class="detail-label">Overall Risk Level</div>
                    <div class="detail-value"><span class="badge badge-${record.risk_badge}">${record.risk_level}</span></div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Risk Score</div>
                    <div class="detail-value">${(record.overall_risk * 100).toFixed(2)}%</div>
                </div>
            </div>
        </div>

        <div class="detail-section">
            <h4>Risk Components</h4>
            <div class="detail-grid">
                <div class="detail-item">
                    <div class="detail-label">Geographic Risk</div>
                    <div class="detail-value">${(record.geo_risk * 100).toFixed(1)}%</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Network Risk</div>
                    <div class="detail-value">${(record.network_risk * 100).toFixed(1)}%</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Device Risk</div>
                    <div class="detail-value">${(record.device_risk * 100).toFixed(1)}%</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Behavioral Risk</div>
                    <div class="detail-value">${(record.behavioral_risk * 100).toFixed(1)}%</div>
                </div>
            </div>
        </div>
    `;

    document.getElementById('detailsModal').style.display = 'block';
}

function closeModal() {
    document.getElementById('detailsModal').style.display = 'none';
}

function addManualRecord() {
    recordCounter++;
    const now = new Date();
    const timestamp = now.toISOString().slice(0, 16);

    const recordHTML = `
        <div class="manual-record" data-record="${recordCounter}">
            <div class="manual-record-header">
                <div class="manual-record-title">Record #${recordCounter}</div>
                <button class="remove-record-btn" onclick="removeRecord(${recordCounter})">Remove</button>
            </div>
            <div class="manual-grid">
                <label class="config-label">
                    <span>Timestamp</span>
                    <input type="datetime-local" name="timestamp" value="${timestamp}" class="config-input" required>
                </label>
                <label class="config-label">
                    <span>User ID</span>
                    <input type="text" name="user_id" value="user${Math.floor(Math.random() * 900) + 100}" class="config-input" required>
                </label>
                <label class="config-label">
                    <span>IP Address</span>
                    <input type="text" name="ip_address" value="192.168.1.${Math.floor(Math.random() * 255) + 1}" class="config-input" required>
                </label>
                <label class="config-label">
                    <span>Country</span>
                    <select name="country" class="config-select" required>
                        <option value="United States">United States</option>
                        <option value="Brazil">Brazil</option>
                        <option value="China">China</option>
                        <option value="Russia">Russia</option>
                        <option value="Norway">Norway</option>
                        <option value="India">India</option>
                        <option value="Pakistan">Pakistan</option>
                        <option value="Netherlands">Netherlands</option>
                        <option value="Germany">Germany</option>
                        <option value="France">France</option>
                    </select>
                </label>
                <label class="config-label">
                    <span>Region</span>
                    <input type="text" name="region" value="Unknown" class="config-input">
                </label>
                <label class="config-label">
                    <span>City</span>
                    <input type="text" name="city" value="Unknown" class="config-input">
                </label>
                <label class="config-label">
                    <span>Browser</span>
                    <select name="browser" class="config-select" required>
                        <option value="Chrome 91.0">Chrome 91.0</option>
                        <option value="Firefox 20.0">Firefox 20.0</option>
                        <option value="Safari 14.0">Safari 14.0</option>
                        <option value="Edge 90.0">Edge 90.0</option>
                    </select>
                </label>
                <label class="config-label">
                    <span>Operating System</span>
                    <select name="os" class="config-select" required>
                        <option value="Windows 10">Windows 10</option>
                        <option value="macOS 10.15">macOS 10.15</option>
                        <option value="iOS 13.1.3">iOS 13.1.3</option>
                        <option value="Android 10.0">Android 10.0</option>
                    </select>
                </label>
                <label class="config-label">
                    <span>Device Type</span>
                    <select name="device_type" class="config-select" required>
                        <option value="desktop">Desktop</option>
                        <option value="mobile">Mobile</option>
                        <option value="tablet">Tablet</option>
                    </select>
                </label>
                <label class="config-label">
                    <span>Login Successful</span>
                    <select name="login_successful" class="config-select" required>
                        <option value="true">Yes</option>
                        <option value="false">No</option>
                    </select>
                </label>
            </div>
        </div>
    `;

    document.getElementById('manualRecords').insertAdjacentHTML('beforeend', recordHTML);
}

function removeRecord(id) {
    const record = document.querySelector(`[data-record="${id}"]`);
    if (record) record.remove();
}

function addBulkManualRecord() {
    bulkRecordCounter++;
    const recordHTML = `
        <div class="manual-record" data-bulk-record="${bulkRecordCounter}">
            <div class="manual-record-header">
                <div class="manual-record-title">Record #${bulkRecordCounter}</div>
                <button class="remove-record-btn" onclick="removeBulkRecord(${bulkRecordCounter})">Remove</button>
            </div>
            <div class="manual-grid">
                <label class="config-label">
                    <span>User ID</span>
                    <input type="text" name="user_id" class="config-input" required>
                </label>
                <label class="config-label">
                    <span>Email</span>
                    <input type="email" name="email" class="config-input" required>
                </label>
                <label class="config-label">
                    <span>IP Address</span>
                    <input type="text" name="ip_address" class="config-input" required>
                </label>
                <label class="config-label">
                    <span>Country</span>
                    <input type="text" name="country" class="config-input" required>
                </label>
                <label class="config-label">
                    <span>Browser</span>
                    <input type="text" name="browser" class="config-input">
                </label>
                <label class="config-label">
                    <span>Device Type</span>
                    <select name="device_type" class="config-select">
                        <option value="desktop">Desktop</option>
                        <option value="mobile">Mobile</option>
                    </select>
                </label>
            </div>
        </div>
    `;

    document.getElementById('manualBulkRecords').insertAdjacentHTML('beforeend', recordHTML);
}

function removeBulkRecord(id) {
    const record = document.querySelector(`[data-bulk-record="${id}"]`);
    if (record) record.remove();
}

async function processBulkUpload() {
    if (!bulkFileData && document.getElementById('manualBulkRecords').children.length === 0) {
        showMessage('Please select a file or add records', 'error');
        return;
    }

    showLoading();

    try {
        const formData = new FormData();
        
        if (bulkFileData) {
            const blob = new Blob([bulkFileData], { type: 'text/csv' });
            const file = new File([blob], 'upload.csv', { type: 'text/csv' });
            formData.append('file', file);
        }

        const response = await fetch('/api/bulk-upload', {
            method: 'POST',
            body: formData
        });

        if (!response.ok) throw new Error('Upload failed');

        const result = await response.json();
        displayBulkResults(result);
    } catch (error) {
        showMessage('Error: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

function displayBulkResults(data) {
    document.getElementById('bulkTotal').textContent = data.total_records;
    document.getElementById('bulkHigh').textContent = data.high_risk;
    document.getElementById('bulkMedium').textContent = data.medium_risk;
    document.getElementById('bulkLow').textContent = data.low_risk;

    const tbody = document.getElementById('bulkResultsBody');
    tbody.innerHTML = '';

    data.predictions.forEach(pred => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${pred.user_id}</td>
            <td>${pred.timestamp}</td>
            <td><span class="badge badge-${getRiskBadge(pred.risk_level)}">${pred.risk_level}</span></td>
            <td>${(pred.overall_risk * 100).toFixed(2)}%</td>
        `;
        tbody.appendChild(row);
    });

    document.getElementById('bulkResultsCard').style.display = 'block';
}

function getRiskBadge(level) {
    return level === 'HIGH' ? 'danger' : level === 'MEDIUM' ? 'warning' : 'success';
}

async function loadHistory() {
    try {
        const response = await fetch('/api/history');
        if (!response.ok) throw new Error('Failed to load history');

        const history = await response.json();
        const tbody = document.getElementById('historyTableBody');
        tbody.innerHTML = '';

        history.forEach(attempt => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${attempt.timestamp}</td>
                <td>${attempt.ip_address}</td>
                <td>${attempt.browser}</td>
                <td>${attempt.device_type}</td>
                <td>${attempt.country}</td>
                <td>${attempt.success ? 'Yes' : 'No'}</td>
                <td><span class="badge badge-${getRiskBadge(attempt.risk_level)}">${attempt.risk_level}</span></td>
                <td>${(attempt.overall_risk * 100).toFixed(2)}%</td>
            `;
            tbody.appendChild(row);
        });
    } catch (error) {
        showMessage('Error loading history: ' + error.message, 'error');
    }
}

function exportResults() {
    if (!resultsData || !resultsData.records) {
        showMessage('No results to export', 'error');
        return;
    }

    const csv = convertToCSV(resultsData.records);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `predictions_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
}

function convertToCSV(records) {
    const headers = ['ID', 'Timestamp', 'User ID', 'IP Address', 'Country', 'Browser', 'Device Type', 
                     'Login Successful', 'Risk Level', 'Overall Risk'];
    const rows = records.map(r => [r.id, r.timestamp, r.user_id, r.ip_address, r.country, r.browser, 
                                   r.device_type, r.login_successful, r.risk_level, 
                                   (r.overall_risk * 100).toFixed(2) + '%']);
    return [headers.join(','), ...rows.map(row => row.map(cell => `"${cell}"`).join(','))].join('\n');
}

function showLoading() {
    document.getElementById('loadingOverlay').style.display = 'flex';
}

function hideLoading() {
    document.getElementById('loadingOverlay').style.display = 'none';
}

function showMessage(message, type) {
    const box = document.getElementById('messageBox');
    box.textContent = message;
    box.className = `message-box message-${type}`;
    box.style.display = 'block';
    setTimeout(() => {
        box.style.display = 'none';
    }, 5000);
}

function truncateText(text, maxLength) {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
}