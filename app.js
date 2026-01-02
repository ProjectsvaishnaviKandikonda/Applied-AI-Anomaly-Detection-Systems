// Global state
let currentMode = 'generate';
let resultsData = null;
let recordCounter = 0;
let selectedFile = null;

// Initialize app
document.addEventListener('DOMContentLoaded', function() {
    initializeEventListeners();
    addManualRecord();
});

// Event Listeners
function initializeEventListeners() {
    // Mode selection
    document.querySelectorAll('.mode-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            switchMode(this.dataset.mode);
        });
    });

    // Generate button
    document.getElementById('generateBtn')?.addEventListener('click', generateAndPredict);

    // Predict button (manual mode)
    document.getElementById('predictBtn')?.addEventListener('click', predictManual);

    // Add record button
    document.getElementById('addRecordBtn')?.addEventListener('click', addManualRecord);

    // Export button
    document.getElementById('exportBtn')?.addEventListener('click', exportResults);

    // Modal close
    document.getElementById('modalClose')?.addEventListener('click', closeModal);
    document.getElementById('detailsModal')?.addEventListener('click', function(e) {
        if (e.target === this) {
            closeModal();
        }
    });

    // Bulk upload
    const csvFile = document.getElementById('csvFile');
    const uploadArea = document.getElementById('uploadArea');
    const uploadBtn = document.getElementById('uploadBtn');

    if (csvFile) {
        csvFile.addEventListener('change', handleFileSelect);
        
        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.classList.add('dragover');
        });

        uploadArea.addEventListener('dragleave', () => {
            uploadArea.classList.remove('dragover');
        });

        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('dragover');
            const files = e.dataTransfer.files;
            if (files.length > 0 && files[0].name.endsWith('.csv')) {
                csvFile.files = files;
                handleFileSelect({ target: csvFile });
            }
        });
    }

    if (uploadBtn) {
        uploadBtn.addEventListener('click', uploadAndPredict);
    }
}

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

// Download sample CSV
function downloadSampleCSV() {
    window.location.href = '/api/download-sample-csv';
}

// Mode switching
function switchMode(mode) {
    currentMode = mode;
    
    document.querySelectorAll('.mode-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mode === mode);
    });

    document.getElementById('generateConfig').style.display = mode === 'generate' ? 'block' : 'none';
    document.getElementById('manualConfig').style.display = mode === 'manual' ? 'block' : 'none';
    document.getElementById('bulkConfig').style.display = mode === 'bulk' ? 'block' : 'none';

    document.getElementById('resultsSection').style.display = 'none';
}

// Handle file selection
function handleFileSelect(event) {
    const file = event.target.files[0];
    if (!file) return;

    selectedFile = file;
    document.getElementById('fileName').textContent = file.name;
    document.getElementById('fileSize').textContent = formatFileSize(file.size);
    document.getElementById('fileInfo').style.display = 'block';
    document.getElementById('uploadBtn').style.display = 'block';
}

// Format file size
function formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' bytes';
    else if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    else return (bytes / 1048576).toFixed(1) + ' MB';
}

// Upload and predict bulk CSV
async function uploadAndPredict() {
    if (!selectedFile) {
        alert('Please select a CSV file first');
        return;
    }

    showLoading();

    try {
        const formData = new FormData();
        formData.append('file', selectedFile);

        const response = await fetch('/api/predict-bulk', {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Upload failed');
        }

        const result = await response.json();
        resultsData = result;
        displayResults(result);
        
        // Clear file selection
        document.getElementById('csvFile').value = '';
        document.getElementById('fileInfo').style.display = 'none';
        document.getElementById('uploadBtn').style.display = 'none';
        selectedFile = null;
    } catch (error) {
        console.error('Error:', error);
        let errorMessage = 'Error processing file: ' + error.message;
        
        // Provide helpful suggestions based on error
        if (error.message.includes('Required column not found')) {
            errorMessage += '\n\nPlease make sure your CSV has all required columns. Download the sample CSV to see the correct format.';
        } else if (error.message.includes('parsing timestamp')) {
            errorMessage += '\n\nPlease check that your timestamp column uses the format: YYYY-MM-DD HH:MM:SS';
        } else if (error.message.includes('No such file')) {
            errorMessage += '\n\nFile upload failed. Please try again or select a different file.';
        }
        
        alert(errorMessage);
    } finally {
        hideLoading();
    }
}

// Generate and predict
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

// Predict manual
async function predictManual() {
    const records = [];
    const recordElements = document.querySelectorAll('.manual-record');

    recordElements.forEach(elem => {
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
        alert('Please add at least one record');
        return;
    }

    await makePrediction('manual', { records });
}

// Make prediction API call
async function makePrediction(mode, data) {
    showLoading();

    try {
        const response = await fetch('/api/predict', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ mode, ...data })
        });

        if (!response.ok) {
            throw new Error('Prediction failed');
        }

        const result = await response.json();
        resultsData = result;
        displayResults(result);
    } catch (error) {
        console.error('Error:', error);
        alert('Error making prediction: ' + error.message);
    } finally {
        hideLoading();
    }
}

// Display results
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
            <td>
                <span class="status-icon">${record.login_successful ? '✓' : '✗'}</span>
            </td>
            <td>
                <span class="badge badge-${record.risk_badge}">
                    ${record.risk_level}
                </span>
            </td>
            <td>
                <span class="status-icon">${record.is_attack ? '!' : '✓'}</span>
            </td>
            <td>
                <button class="details-btn" onclick="showDetails(${index})">
                    View
                </button>
            </td>
        `;
        tbody.appendChild(row);
    });

    document.getElementById('resultsSection').style.display = 'block';
    document.getElementById('resultsSection').scrollIntoView({ behavior: 'smooth' });
}

// Show detailed analysis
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
                    <div class="detail-label">Login Status</div>
                    <div class="detail-value">
                        <span class="badge badge-${record.login_successful ? 'success' : 'danger'}">
                            ${record.login_successful ? 'Successful' : 'Failed'}
                        </span>
                    </div>
                </div>
            </div>
        </div>

        <div class="detail-section">
            <h4>Location Details</h4>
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
            <h4>Risk Assessment</h4>
            <div class="detail-grid">
                <div class="detail-item">
                    <div class="detail-label">Overall Risk Level</div>
                    <div class="detail-value">
                        <span class="badge badge-${record.risk_badge}">
                            ${record.risk_level}
                        </span>
                    </div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Geographical Risk</div>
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
                <div class="detail-item">
                    <div class="detail-label">Overall Risk Score</div>
                    <div class="detail-value">${(record.overall_risk * 100).toFixed(1)}%</div>
                </div>
            </div>
        </div>

        <div class="detail-section">
            <h4>Risk Message</h4>
            <div class="detail-item" style="background: ${record.risk_level === 'HIGH' ? '#fee2e2' : record.risk_level === 'MEDIUM' ? '#fef3c7' : '#d1fae5'}; padding: 16px; border-radius: 8px;">
                <div class="detail-value">${record.risk_message}</div>
            </div>
        </div>

        <div class="detail-section">
            <h4>Attack Prediction</h4>
            <div class="detail-grid">
                <div class="detail-item">
                    <div class="detail-label">Is Attack</div>
                    <div class="detail-value">
                        <span class="badge badge-${record.is_attack ? 'danger' : 'success'}">
                            ${record.is_attack ? 'Yes' : 'No'}
                        </span>
                    </div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Failed Login Count</div>
                    <div class="detail-value">${record.recent_failed_logins}</div>
                </div>
            </div>
        </div>
    `;

    document.getElementById('detailsModal').style.display = 'flex';
}

// Close modal
function closeModal() {
    document.getElementById('detailsModal').style.display = 'none';
}

// Add manual record
function addManualRecord() {
    recordCounter++;
    const now = new Date();
    const timestamp = now.toISOString().slice(0, 16);

    const recordHTML = `
        <div class="manual-record" data-record="${recordCounter}">
            <div class="manual-record-header">
                <div class="manual-record-title">Record ${recordCounter}</div>
                <button class="remove-record-btn" onclick="removeRecord(${recordCounter})">Remove</button>
            </div>
            <div class="manual-grid">
                <label class="config-label">
                    <span>Timestamp</span>
                    <input type="datetime-local" name="timestamp" value="${timestamp}" class="config-input" required>
                </label>
                <label class="config-label">
                    <span>User ID</span>
                    <input type="text" name="user_id" value="223${Math.floor(Math.random() * 90) + 10}" class="config-input" required>
                </label>
                <label class="config-label">
                    <span>IP Address</span>
                    <input type="text" name="ip_address" value="209.236.117.${Math.floor(Math.random() * 255) + 1}" class="config-input" required>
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
                        <option value="United Kingdom">United Kingdom</option>
                        <option value="Canada">Canada</option>
                        <option value="Australia">Australia</option>
                        <option value="Japan">Japan</option>
                        <option value="South Korea">South Korea</option>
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
                    <span>ASN</span>
                    <input type="number" name="asn" value="393398" class="config-input">
                </label>
                <label class="config-label">
                    <span>Browser</span>
                    <select name="browser" class="config-select" required>
                        <option value="Firefox 20.0">Firefox 20.0</option>
                        <option value="Chrome Mobile 81.0">Chrome Mobile 81.0</option>
                        <option value="Chrome 91.0">Chrome 91.0</option>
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
                <label class="config-label">
                    <span>User Agent</span>
                    <input type="text" name="user_agent" value="Mozilla/5.0 (Windows NT 10.0; Win64; x64)" class="config-input">
                </label>
            </div>
        </div>
    `;

    document.getElementById('manualRecords').insertAdjacentHTML('beforeend', recordHTML);
}

// Remove record
function removeRecord(id) {
    const record = document.querySelector(`[data-record="${id}"]`);
    if (record) {
        record.remove();
    }
}

// Export results
function exportResults() {
    if (!resultsData || !resultsData.records) {
        alert('No results to export');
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

// Convert to CSV
function convertToCSV(records) {
    const headers = [
        'ID', 'Timestamp', 'User ID', 'IP Address', 'Country', 'Region', 'City',
        'Browser', 'OS', 'Device Type', 'Login Successful', 'Risk Level',
        'Is Attack', 'Risk Message', 'Geo Risk', 'Network Risk',
        'Device Risk', 'Behavioral Risk', 'Overall Risk'
    ];

    const rows = records.map(r => [
        r.id,
        r.timestamp,
        r.user_id,
        r.ip_address,
        r.country,
        r.region,
        r.city,
        r.browser,
        r.os,
        r.device_type,
        r.login_successful,
        r.risk_level,
        r.is_attack,
        r.risk_message,
        (r.geo_risk * 100).toFixed(2) + '%',
        (r.network_risk * 100).toFixed(2) + '%',
        (r.device_risk * 100).toFixed(2) + '%',
        (r.behavioral_risk * 100).toFixed(2) + '%',
        (r.overall_risk * 100).toFixed(2) + '%'
    ]);

    const csvContent = [
        headers.join(','),
        ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    return csvContent;
}
 
// Utility functions
function showLoading() {
    document.getElementById('loadingOverlay').style.display = 'flex';
}

function hideLoading() {
    document.getElementById('loadingOverlay').style.display = 'none';
}

function truncateText(text, maxLength) {
    // Convert to string first to handle numbers and other types
    const str = String(text);
    if (str.length <= maxLength) return str;
    return str.substring(0, maxLength) + '...';
}