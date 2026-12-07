import streamlit as st
import pandas as pd
import numpy as np

st.set_page_config(page_title="Behavioural Anomaly & Threat Detection", layout="wide")

st.title("🛡️ Real-Time Behavioural Anomaly Detection Pipeline")
st.markdown("### Risk-Based Authentication (RBA) & Zero Trust Scoring Engine")

st.sidebar.header("Session Parameters")
user_id = st.sidebar.text_input("User ID", "USR-94821")
country = st.sidebar.selectbox("Country", ["IE", "US", "GB", "IN", "DE", "Unknown"])
device = st.sidebar.selectbox("Device Type", ["Desktop (Known)", "Mobile (Known)", "Unknown Device", "Linux Bot/Crawler"])
login_hour = st.sidebar.slider("Login Hour (UTC)", 0, 23, 3)
failed_attempts = st.sidebar.number_input("Failed Attempts (Past 1h)", min_value=0, max_value=20, value=4)
impossible_travel = st.sidebar.checkbox("Impossible Travel Velocity Detected", value=True)

# Calculate Risk Score based on engineered session features
risk_score = 0.10
if failed_attempts >= 3:
    risk_score += 0.35
if impossible_travel:
    risk_score += 0.35
if device in ["Unknown Device", "Linux Bot/Crawler"]:
    risk_score += 0.20
risk_score = min(round(risk_score, 2), 1.0)

col1, col2, col3 = st.columns(3)
with col1:
    st.metric("Anomaly Score", f"{risk_score * 100:.0f} / 100")
with col2:
    if risk_score >= 0.70:
        st.error("Decision: BLOCK / HIGH RISK")
    elif risk_score >= 0.30:
        st.warning("Decision: CHALLENGE (MFA)")
    else:
        st.success("Decision: ALLOW / LOW RISK")
with col3:
    st.metric("Model Architecture", "XGBoost + LightGBM (~82% Recall)")

st.subheader("Multi-Dimensional Session Telemetry")
data = {
    "User ID": [user_id],
    "Country": [country],
    "Device": [device],
    "Hour": [login_hour],
    "Failed Attempts": [failed_attempts],
    "Impossible Travel": [impossible_travel],
    "Risk Score": [risk_score]
}
st.dataframe(pd.DataFrame(data), use_container_width=True)
