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
