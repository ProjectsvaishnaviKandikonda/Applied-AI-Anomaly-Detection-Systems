# Real-Time Behavioural Anomaly Pipeline & Risk-Based Authentication System

[![Python](https://img.shields.io/badge/Python-3.10%2B-blue.svg)](https://www.python.org/)
[![Flask](https://img.shields.io/badge/Framework-Flask%203.1-black.svg)](https://flask.palletsprojects.com/)
[![XGBoost](https://img.shields.io/badge/Model-XGBoost%203.0-orange.svg)](https://xgboost.readthedocs.io/)
[![LightGBM](https://img.shields.io/badge/Model-LightGBM%204.6-brightgreen.svg)](https://lightgbm.readthedocs.io/)
[![Scikit-Learn](https://img.shields.io/badge/Toolkit-Scikit--Learn%201.5-yellow.svg)](https://scikit-learn.org/)
[![Security](https://img.shields.io/badge/Domain-Zero%20Trust%20%2F%20RBA-red.svg)](#architecture)

An end-to-end applied AI and anomaly detection pipeline designed for **Risk-Based Authentication (RBA)** and **Zero Trust Session Security**. The system ingests multi-dimensional authentication telemetry, executes real-time feature engineering across temporal, spatial, and device dimensions, and scores session risk using gradient-boosted decision trees (**XGBoost** and **LightGBM**) achieving **~82% recall** on threat detection.

Includes a complete REST API with Flask, interactive security dashboard, audit logging, and batch prediction capabilities.

---

## 📌 Executive Summary & Key Results

| Metric | XGBoost | LightGBM | Stacking Ensemble |
| :--- | :---: | :---: | :---: |
| **Recall (Anomaly / Attack)** | **82.3%** | **82.1%** | **82.3%** |
| **Weighted Average F1-Score** | **0.81** | **0.80** | **0.82** |
| **Overall Accuracy** | **76.3%** | **75.5%** | **75.6%** |
| **Inference Latency** | `< 25ms` | `< 18ms` | `< 40ms` |
| **Decision Threshold** | `p ≥ 0.40` | `p ≥ 0.40` | `p ≥ 0.40` |

> **High Recall by Design:** In threat detection and zero-trust authentication, minimizing false negatives (missed cyber attacks or account takeovers) is critical. The decision boundary was tuned to **82%+ recall** on test datasets exceeding 625,000 authentication records.

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    A[Authentication Event / Session Telemetry] --> B[Data Preprocessing & Sanitization]
    B --> C[Real-Time Feature Engineering Engine]
    
    subgraph Feature Dimensions
        C --> D1[Temporal & Velocity Features]
        C --> D2[Geo & Network Inconsistencies]
        C --> D3[Device & User-Agent Fingerprinting]
        C --> D4[Historical User Behavioral Baselines]
    end
    
    D1 & D2 & D3 & D4 --> E[Vectorized Feature Matrix]
    E --> F[Inference Engine: XGBoost / LightGBM]
    F --> G{Risk Assessment Gate}
    
    G -->|Risk Score < 0.30| H[ALLOW / Low Risk]
    G -->|0.30 ≤ Risk Score < 0.70| I[CHALLENGE / MFA Trigger]
    G -->|Risk Score ≥ 0.70| J[BLOCK / High Threat Alert]
    
    H & I & J --> K[(SQLite Audit Log & Dashboard)]
```

---

## ⚙️ Core Technical Features

### 1. High-Performance Feature Ingestion & Transformation
* **Multi-Dimensional Signal Extraction**:
  * **Temporal Dynamics**: Login velocity, inter-session delta, off-hours access patterns.
  * **Network & Geo-Telemetry**: ASN volatility, IP geographic jumping, impossible travel velocity detection.
  * **Device Fingerprinting**: Client User-Agent drift, OS/Browser consistency validation.
  * **Behavioral Baselines**: Historical failure ratios, credential stuffing indicators.
* **Acceleration**: Engineered with Numba JIT compilation and vectorized NumPy/Pandas pipelines for sub-millisecond per-record transformation.

### 2. Threat Classification Modeling
* **Algorithm Suite**: Evaluated Decision Trees, Random Forests, XGBoost, LightGBM, and Stacking Classifiers with meta-learners.
* **Imbalance Handling**: Handled severe real-world class imbalance (attacks representing a small fraction of total authentications) using tuned sample weights and class priors.
* **Calibrated Probability Scoring**: Outputs continuous risk probabilities mapped to tier-based security policies (`LOW`, `MEDIUM`, `HIGH`).

### 3. Production Serving & Web Application
* **Flask Microservice**: Modular architecture serving asynchronous API endpoints for real-time and bulk CSV inferences.
* **Dynamic Threat Dashboard**: Real-time visualization of risk distributions, threat categories, and session flags via Chart.js and Plotly.
* **Audit Trail**: Persistent SQLite transaction store tracking all scored logins, anomaly reasons, and user identities.

---

## 📂 Repository File Structure

```text
├── EDA_and_Model_Training.ipynb   # Complete ML lifecycle (EDA, feature engineering, benchmark, ensemble)
├── app.py                         # Production Flask backend (auth, prediction endpoints, DB manager)
├── app_database.db                # SQLite database for users, sessions, and prediction audit logs
├── requirements.txt               # Pinned Python package dependencies
├── app.js                         # Core client-side logic and API request handling
├── dashboard.js                   # Visual analytics, threat distribution, and risk gauge charts
├── history.js                     # Historical prediction table with search, filter, and CSV export
├── style.css                      # Application styling and security console theme
├── auth.css                       # Authentication portal styling
└── README.md                      # Project documentation
```

---

## 🚀 Quickstart & Local Setup

### 1. Clone the Repository
```bash
git clone https://github.com/ProjectsvaishnaviKandikonda/DBS.git
cd DBS
```

### 2. Create and Activate a Virtual Environment
```bash
python3 -m venv venv
source venv/bin/activate    # On Windows: venv\Scripts\activate
```

### 3. Install Dependencies
```bash
pip install --upgrade pip
pip install -r requirements.txt
```

### 4. Run the Flask Application
```bash
python app.py
```
By default, the server launches at **`http://127.0.0.1:5000`**.

---

## 📡 API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/predict` | Real-time prediction on a single session's telemetry |
| `POST` | `/api/predict-bulk` | Batch prediction via CSV file upload |
| `GET` | `/api/history` | Retrieve past anomaly scores and audit logs |
| `GET` | `/api/history/<tx_id>` | Detailed feature breakdown for a specific transaction |
| `GET` | `/api/download-sample-csv`| Download template CSV formatted for bulk evaluation |
| `POST` | `/api/export` | Export filtered prediction history to CSV/JSON |

### Example Real-Time Prediction Request:
```json
POST /api/predict
Content-Type: application/json

{
  "User_ID": "usr_94821",
  "IP_Address": "185.220.101.5",
  "Country": "IE",
  "Device_Type": "Linux x86_64",
  "Browser": "TorBrowser",
  "Login_Hour": 3,
  "Is_Known_Device": 0,
  "Failed_Attempts_Last_Hour": 4
}
```

---

## 🛠️ Technology Stack

* **Language**: Python 3.10+
* **Machine Learning**: XGBoost, LightGBM, Scikit-Learn, Imbalanced-Learn
* **Feature Acceleration**: Numba (JIT compilation), NumPy, Pandas
* **Web Framework**: Flask 3.1, Werkzeug
* **Visualization & Frontend**: Plotly, Chart.js, HTML5, Modern CSS, Vanilla ES6+ JavaScript
* **Database**: SQLite3
* **Serialization**: Joblib

---

## 👤 Author

**Vaishnavi Kandikonda**  
*MSc in Information Systems, University College Dublin*  
*Dublin, Ireland*  
* GitHub: [@ProjectsvaishnaviKandikonda](https://github.com/ProjectsvaishnaviKandikonda)
