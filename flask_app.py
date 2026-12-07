from flask import Flask, render_template, request, jsonify, session, redirect, url_for, send_file
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
import joblib
import random
import warnings
import os
import json
import uuid
import sqlite3
from werkzeug.security import generate_password_hash, check_password_hash
from functools import wraps
warnings.filterwarnings('ignore')

app = Flask(__name__)
app.secret_key = 'your-secret-key-change-this-in-production'

# Database file
DATABASE = 'app_database.db'

def get_db():
    """Get database connection"""
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    return conn

def init_database():
    """Initialize database with required tables"""
    conn = get_db()
    cursor = conn.cursor()
    
    # Create users table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT UNIQUE NOT NULL,
        username TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    ''')
    
    # Create login_tracking table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS login_tracking (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT,
        username TEXT NOT NULL,
        timestamp TIMESTAMP NOT NULL,
        ip_address TEXT,
        country TEXT,
        region TEXT,
        city TEXT,
        asn INTEGER,
        user_agent TEXT,
        browser TEXT,
        os TEXT,
        device_type TEXT,
        login_successful BOOLEAN,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    ''')
    
    # Create prediction_history table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS prediction_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT,
        username TEXT,
        transaction_id TEXT UNIQUE NOT NULL,
        timestamp TIMESTAMP NOT NULL,
        mode TEXT NOT NULL,
        total_records INTEGER,
        high_risk INTEGER,
        medium_risk INTEGER,
        low_risk INTEGER,
        latest_risk_level TEXT,
        latest_risk_message TEXT,
        latest_risk_score REAL,
        records_data TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    ''')
    
    conn.commit()
    conn.close()

init_database()

def get_client_info(request):
    """Extract client information from request"""
    user_agent = request.headers.get('User-Agent', 'Unknown')
    ip_address = request.headers.get('X-Forwarded-For', request.remote_addr)
    
    ua_lower = user_agent.lower()
    
    if 'chrome' in ua_lower and 'edg' not in ua_lower:
        browser = 'Chrome'
    elif 'firefox' in ua_lower:
        browser = 'Firefox'
    elif 'safari' in ua_lower and 'chrome' not in ua_lower:
        browser = 'Safari'
    elif 'edg' in ua_lower:
        browser = 'Edge'
    elif 'msie' in ua_lower or 'trident' in ua_lower:
        browser = 'IE'
    else:
        browser = 'Unknown'
    
    if 'windows' in ua_lower:
        os_name = 'Windows 10'
    elif 'mac' in ua_lower:
        os_name = 'macOS 10.15'
    elif 'linux' in ua_lower:
        os_name = 'Linux Ubuntu 20.04'
    elif 'android' in ua_lower:
        os_name = 'Android 10.0'
    elif 'iphone' in ua_lower or 'ipad' in ua_lower:
        os_name = 'iOS 13.1.3'
    else:
        os_name = 'Unknown'
    
    if 'mobile' in ua_lower or 'android' in ua_lower or 'iphone' in ua_lower:
        device_type = 'mobile'
    elif 'tablet' in ua_lower or 'ipad' in ua_lower:
        device_type = 'tablet'
    else:
        device_type = 'desktop'
    
    return {
        'ip_address': ip_address,
        'user_agent': user_agent,
        'browser': f"{browser} 91.0",
        'os': os_name,
        'device_type': device_type
    }

def login_required(f):
    """Decorator to require login for routes"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return redirect(url_for('login_page'))
        return f(*args, **kwargs)
    return decorated_function

class PredictionSystem:
    def __init__(self, model_path='login_attack_model.pkl'):
        """Load trained model and components"""
        try:
            model_data = joblib.load(model_path)
            self.model = model_data['model']
            self.feature_cols = model_data['feature_cols']
            self.label_encoders = model_data['label_encoders']
            self.categorical_cols = model_data.get('categorical_cols', [])
            self.model_loaded = True
        except:
            print("Warning: Model file not found. Using mock predictions.")
            self.model_loaded = False
        
        self.all_login_data = pd.DataFrame()
    
    def generate_sample_data(self, config):
        """Generate sample login data based on configuration"""
        num_records = int(config.get('num_records', 5))
        user_id_mode = config.get('user_id_mode', 'single')
        ip_mode = config.get('ip_mode', 'multiple')
        country_mode = config.get('country_mode', 'multiple')
        browser_mode = config.get('browser_mode', 'multiple')
        device_mode = config.get('device_mode', 'multiple')
        success_rate = float(config.get('success_rate', 50))
        
        if user_id_mode == 'single':
            user_ids = [f"223{random.randint(10, 99)}"] * num_records
        else:
            user_ids = [f"223{random.randint(10, 99)}" for _ in range(num_records)]
        
        if ip_mode == 'single':
            base_ip = f"209.236.117.{random.randint(1, 255)}"
            ips = [base_ip] * num_records
        else:
            ips = [f"209.236.117.{random.randint(1, 255)}" for _ in range(num_records)]
        
        countries_list = [
            'United States', 'Brazil', 'China', 'Russia', 'Norway', 
            'India', 'Pakistan', 'Netherlands', 'Germany', 'France',
            'United Kingdom', 'Canada', 'Australia', 'Japan', 'South Korea',
            'Mexico', 'Spain', 'Italy', 'Singapore', 'Thailand',
            'United Arab Emirates', 'Saudi Arabia', 'South Africa', 'Egypt', 'Nigeria'
        ]
        if country_mode == 'single':
            country = random.choice(countries_list)
            countries = [country] * num_records
        else:
            countries = [random.choice(countries_list) for _ in range(num_records)]
        
        browsers_list = ['Firefox 20.0', 'Chrome Mobile 81.0', 'IE Mobile 11.0', 
                        'Chrome 91.0', 'Safari 14.0', 'Edge 90.0']
        if browser_mode == 'single':
            browser = random.choice(browsers_list)
            browsers = [browser] * num_records
        else:
            browsers = [random.choice(browsers_list) for _ in range(num_records)]
        
        devices_list = ['mobile', 'desktop', 'tablet']
        if device_mode == 'single':
            device = random.choice(devices_list)
            devices = [device] * num_records
        else:
            devices = [random.choice(devices_list) for _ in range(num_records)]
        
        os_mapping = {
            'mobile': ['iOS 11.2.6', 'iOS 13.1.3', 'Android 5.0', 'Android 10.0'],
            'desktop': ['Windows 10', 'macOS 10.15', 'Linux Ubuntu 20.04'],
            'tablet': ['iOS 13.1.3', 'Android 9.0']
        }
        
        data = []
        base_time = datetime.now()
        
        for i in range(num_records):
            device_type = devices[i]
            os_options = os_mapping.get(device_type, ['Windows 10'])
            
            record = {
                'Login Timestamp': (base_time + timedelta(minutes=random.randint(1, i+1))).strftime('%Y-%m-%d %H:%M:%S'),
                'User ID': user_ids[i],
                'IP Address': ips[i],
                'Country': countries[i],
                'Region': random.choice([
                    'Unknown', 'California', 'Texas', 'Sao Paulo', 'Beijing',
                    'Maharashtra', 'New York', 'London', 'Tokyo', 'Ontario',
                    'New South Wales', 'Bavaria', 'Ile-de-France', 'Seoul',
                    'Moscow', 'Dubai', 'Gauteng', 'Cairo', 'Lagos'
                ]),
                'City': random.choice([
                    'Unknown', 'San Francisco', 'Houston', 'Rio', 'Shanghai',
                    'Mumbai', 'New York City', 'London', 'Tokyo', 'Toronto',
                    'Sydney', 'Munich', 'Paris', 'Seoul', 'Moscow',
                    'Dubai', 'Johannesburg', 'Cairo', 'Lagos', 'Los Angeles',
                    'Chicago', 'Berlin', 'Madrid', 'Rome', 'Singapore'
                ]),
                'ASN': random.choice([393398, 500194, 61349, 25400, 15169]),
                'User Agent String': f"Mozilla/5.0 ({device_type.title()}) {random.randint(1000, 9999)}",
                'Browser Name and Version': browsers[i],
                'OS Name and Version': random.choice(os_options),
                'Device Type': device_type,
                'Login Successful': random.random() * 100 < success_rate,
                'Is Account Takeover': False
            }
            data.append(record)
        
        df = pd.DataFrame(data)
        df['Login Timestamp'] = pd.to_datetime(df['Login Timestamp'])
        return df.sort_values('Login Timestamp').reset_index(drop=True)
    
    def create_manual_data(self, records):
        """Create dataframe from manual input"""
        data = []
        for record in records:
            data.append({
                'Login Timestamp': pd.to_datetime(record['timestamp']),
                'User ID': record['user_id'],
                'IP Address': record['ip_address'],
                'Country': record['country'],
                'Region': record.get('region', 'Unknown'),
                'City': record.get('city', 'Unknown'),
                'ASN': int(record.get('asn', 393398)),
                'User Agent String': record.get('user_agent', 'Mozilla/5.0'),
                'Browser Name and Version': record['browser'],
                'OS Name and Version': record['os'],
                'Device Type': record['device_type'],
                'Login Successful': record['login_successful'] == 'true',
                'Is Account Takeover': False
            })
        
        df = pd.DataFrame(data)
        return df.sort_values('Login Timestamp').reset_index(drop=True)
    
    def load_bulk_data(self, file_path):
        """Load data from CSV file"""
        try:
            df = pd.read_csv(file_path)
            print(f"Loaded CSV with columns: {df.columns.tolist()}")
            
            required_columns = {
                'Login Timestamp': ['timestamp', 'login_timestamp', 'time', 'date', 'datetime', 'login_time'],
                'User ID': ['user_id', 'userid', 'user', 'username', 'user_name'],
                'IP Address': ['ip_address', 'ip', 'ipaddress', 'ip_addr'],
                'Country': ['country', 'location_country'],
                'Browser Name and Version': ['browser', 'browser_name', 'browser_version', 'user_browser'],
                'OS Name and Version': ['os', 'operating_system', 'os_name', 'operating_system_name'],
                'Device Type': ['device_type', 'device', 'device_name'],
                'Login Successful': ['login_successful', 'success', 'successful', 'is_successful', 'status']
            }
            
            column_map = {}
            df_columns_lower = {col.lower(): col for col in df.columns}
            
            for std_col, possible_cols in required_columns.items():
                found = False
                for col in possible_cols:
                    if col in df_columns_lower:
                        actual_col = df_columns_lower[col]
                        if actual_col != std_col:
                            column_map[actual_col] = std_col
                        found = True
                        break
                
                if not found and std_col not in df.columns:
                    raise ValueError(f"Required column not found. Looking for '{std_col}' or one of: {', '.join(possible_cols)}")
            
            if column_map:
                print(f"Mapping columns: {column_map}")
                df.rename(columns=column_map, inplace=True)
            
            if 'Region' not in df.columns:
                df['Region'] = 'Unknown'
            if 'City' not in df.columns:
                df['City'] = 'Unknown'
            if 'ASN' not in df.columns:
                df['ASN'] = 393398
            if 'User Agent String' not in df.columns:
                df['User Agent String'] = 'Mozilla/5.0'
            if 'Is Account Takeover' not in df.columns:
                df['Is Account Takeover'] = False
            
            try:
                df['Login Timestamp'] = pd.to_datetime(df['Login Timestamp'])
            except Exception as e:
                raise ValueError(f"Error parsing timestamp column: {str(e)}. Make sure dates are in a standard format (e.g., YYYY-MM-DD HH:MM:SS)")
            
            if df['Login Successful'].dtype == 'object':
                df['Login Successful'] = df['Login Successful'].astype(str).str.lower().isin(['true', '1', 'yes', 'success'])
            
            print(f"Successfully processed {len(df)} records")
            return df.sort_values('Login Timestamp').reset_index(drop=True)
            
        except Exception as e:
            print(f"Error loading CSV: {str(e)}")
            raise
    
    def calculate_features_batch(self, df):
        """Calculate all features from complete dataset"""
        df = df.copy()
        df = df.sort_values(['User ID', 'Login Timestamp']).reset_index(drop=True)
        
        df['hour'] = df['Login Timestamp'].dt.hour
        df['minute'] = df['Login Timestamp'].dt.minute
        df['month'] = df['Login Timestamp'].dt.month
        df['day_of_week'] = df['Login Timestamp'].dt.dayofweek
        df['week_of_year'] = df['Login Timestamp'].dt.isocalendar().week.astype(int)
        df['is_weekend'] = (df['day_of_week'] >= 5).astype(int)
        df['is_business_hours'] = ((df['hour'] >= 9) & (df['hour'] <= 17)).astype(int)
        
        df['time_since_last_login'] = df.groupby('User ID')['Login Timestamp'].diff().dt.total_seconds().fillna(0)
        df['login_velocity'] = df.groupby('User ID').cumcount() + 1
        
        df['login_count_last_hour'] = df.groupby('User ID')['User ID'].transform('count')
        df['login_count_recent'] = df.groupby('User ID').cumcount() + 1
        
        country_risk = {
            'United States': 0.25, 'Brazil': 0.01, 'China':  0.25, 'Russia': 0.25, 
            'Norway': 0.01, 'Netherlands': 0.02, 'India': 0.15, 'Pakistan': 0.25,
            'Germany': 0.05, 'France': 0.05, 'United Kingdom': 0.08, 'Canada': 0.03,
            'Australia': 0.03, 'Japan': 0.04, 'South Korea': 0.06, 'Mexico': 0.18,
            'Spain': 0.07, 'Italy': 0.08, 'Singapore': 0.02, 'Thailand': 0.12,
            'United Arab Emirates': 0.10, 'Saudi Arabia': 0.15, 'South Africa': 0.14,
            'Egypt': 0.20, 'Nigeria': 0.22
        }
        df['country_risk_score'] = df['Country'].map(country_risk).fillna(0.15)
        
        df['country_changed'] = (df.groupby('User ID')['Country'].shift() != df['Country']).astype(int)
        df['region_changed'] = (df.groupby('User ID')['Region'].shift() != df['Region']).astype(int)
        df['Country_count'] = df.groupby('User ID')['Country'].transform('nunique')
        df['Region_count'] = df.groupby('User ID')['Region'].transform('nunique')
        df['City_count'] = df.groupby('User ID')['City'].transform('nunique')
        
        df['ip_changed'] = (df.groupby('User ID')['IP Address'].shift() != df['IP Address']).astype(int)
        df['user_ip_diversity'] = df.groupby('User ID')['IP Address'].transform('nunique')
        
        df['Browser_Family'] = df['Browser Name and Version'].str.split().str[0]
        df['OS_Family'] = df['OS Name and Version'].str.split().str[0]
        
        df['device_changed'] = (df.groupby('User ID')['Device Type'].shift() != df['Device Type']).astype(int)
        df['browser_changed'] = (df.groupby('User ID')['Browser_Family'].shift() != df['Browser_Family']).astype(int)
        df['os_changed'] = (df.groupby('User ID')['OS_Family'].shift() != df['OS_Family']).astype(int)
        df['user_agent_diversity'] = df.groupby('User ID')['User Agent String'].transform('nunique')
        
        device_risk = {'mobile': 0.14, 'desktop': 0.028, 'tablet': 0.1}
        df['device_risk_score'] = df['Device Type'].map(device_risk).fillna(0.1)
        
        df['total_logins'] = df.groupby('User ID').cumcount() + 1
        df['success_rate'] = df.groupby('User ID')['Login Successful'].expanding().mean().reset_index(level=0, drop=True)
        
        df['recent_failed_logins'] = df.groupby('User ID')['Login Successful'].transform(
            lambda x: (~x.astype(bool)).sum()
        )
        
        df['avg_rtt'] = 0
        df['rtt_deviation'] = 0
        
        df['geo_risk'] = (df['country_risk_score'] * 0.6 + 
                          df['country_changed'] * 0.2 + 
                          df['region_changed'] * 0.2)
        
        df['network_risk'] = (df['ip_changed'] * 0.6 + 
                              (df['user_ip_diversity'] > 1).astype(int) * 0.4)
        
        df['device_risk'] = (df['device_risk_score'] * 0.5 + 
                             df['device_changed'] * 0.2 + 
                             df['browser_changed'] * 0.15 + 
                             df['os_changed'] * 0.15)
        
        df['behavioral_risk'] = (df['recent_failed_logins'] / df['total_logins'].replace(0, 1) * 0.4 + 
                                 (1 - df['success_rate'].fillna(0.5)) * 0.3 + 
                                 (df['login_count_last_hour'] > 5).astype(int) * 0.3)
        
        df['overall_risk_score'] = (df['geo_risk'] * 0.25 + 
                                    df['network_risk'] * 0.35 + 
                                    df['device_risk'] * 0.2 + 
                                    df['behavioral_risk'] * 0.2)
        
        return df
    
    def prepare_features_for_prediction(self, df):
        """Prepare features for model prediction"""
        if not self.model_loaded:
            return df
        
        df_encoded = df.copy()
        
        for col in self.categorical_cols:
            if col in df_encoded.columns:
                le = self.label_encoders.get(col)
                if le:
                    df_encoded[col] = df_encoded[col].apply(
                        lambda x: x if x in le.classes_ else le.classes_[0]
                    )
                    df_encoded[col] = le.transform(df_encoded[col].astype(str))
                else:
                    df_encoded[col] = 0
        
        missing_features = set(self.feature_cols) - set(df_encoded.columns)
        if missing_features:
            print(f"Warning: Adding missing features with default values: {missing_features}")
            for feature in missing_features:
                df_encoded[feature] = 0
        
        X = df_encoded[self.feature_cols].fillna(0)
        return X
    
    def categorize_risk(self, risk_score):
        """Categorize risk level"""
        if risk_score >= 0.3:
            return 'HIGH', 'danger'
        elif risk_score >= 0.25:
            return 'MEDIUM', 'warning'
        else:
            return 'LOW', 'success'
    
    def get_risk_message(self, risk_level, failed_logins):
        """Get risk-based message for user"""
        if risk_level == 'HIGH':
            return "This user is high risk. Access cannot be granted until further authorization, MFA, or admin approval is provided."
        elif risk_level == 'MEDIUM':
            return "User requires additional authorization to access the system."
        else:
            if failed_logins > 3:
                return "Multiple failed login attempts detected. User requires additional verification."
            return "User created successfully."
    
    def predict(self, df):
        """Make predictions on dataframe"""
        df_with_features = self.calculate_features_batch(df)
        
        if self.model_loaded:
            X = self.prepare_features_for_prediction(df_with_features)
            predictions = self.model.predict(X)
            probabilities = self.model.predict_proba(X)[:, 1]
        else:
            probabilities = df_with_features['overall_risk_score'].values
            predictions = (probabilities > 0.4).astype(int)
        
        df_with_features['Is_Attack_Predicted'] = predictions
        df_with_features['Attack_Probability'] = probabilities
        df_with_features['Risk_Level'], df_with_features['Risk_Badge'] = zip(
            *df_with_features['Attack_Probability'].apply(self.categorize_risk)
        )
        
        df_with_features['Risk_Message'] = df_with_features.apply(
            lambda row: self.get_risk_message(row['Risk_Level'], row['recent_failed_logins']),
            axis=1
        )
        
        return df_with_features

predictor = PredictionSystem('login_attack_model.pkl')

# Authentication routes
@app.route('/')
def home():
    """Redirect to login or dashboard"""
    if 'user_id' in session:
        return redirect(url_for('dashboard'))
    return redirect(url_for('login_page'))

@app.route('/login')
def login_page():
    """Render login page"""
    if 'user_id' in session:
        return redirect(url_for('dashboard'))
    return render_template('login.html')

@app.route('/signup')
def signup_page():
    """Render signup page"""
    if 'user_id' in session:
        return redirect(url_for('dashboard'))
    return render_template('signup.html')

@app.route('/api/signup', methods=['POST'])
def signup():
    """Handle user registration"""
    try:
        data = request.json
        username = data.get('username', '').strip()
        email = data.get('email', '').strip()
        password = data.get('password', '')
        
        if not username or not email or not password:
            return jsonify({'error': 'All fields are required'}), 400
        
        conn = get_db()
        cursor = conn.cursor()
        
        try:
            user_id = str(uuid.uuid4())
            cursor.execute('''
            INSERT INTO users (user_id, username, email, password)
            VALUES (?, ?, ?, ?)
            ''', (user_id, username, email, generate_password_hash(password)))
            conn.commit()
            return jsonify({'message': 'User registered successfully'}), 200
        except sqlite3.IntegrityError as e:
            if 'username' in str(e):
                return jsonify({'error': 'Username already exists'}), 400
            elif 'email' in str(e):
                return jsonify({'error': 'Email already registered'}), 400
            else:
                return jsonify({'error': 'Registration failed'}), 400
        finally:
            conn.close()
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/login', methods=['POST'])
def login():
    """Handle user login with tracking and risk prediction"""
    try:
        data = request.json
        username = data.get('username', '').strip()
        password = data.get('password', '')
        
        if not username or not password:
            return jsonify({'error': 'Username and password required'}), 400
        
        client_info = get_client_info(request)
        
        conn = get_db()
        cursor = conn.cursor()
        
        cursor.execute('SELECT * FROM users WHERE username = ?', (username,))
        user = cursor.fetchone()
        
        login_successful = False
        user_id = None
        
        if user and check_password_hash(user['password'], password):
            login_successful = True
            user_id = user['user_id']
        
        login_record = {
            'timestamp': datetime.now().isoformat(),
            'username': username,
            'user_id': user_id if user_id else 'unknown',
            'ip_address': client_info['ip_address'],
            'country': 'United States',
            'region': 'Unknown',
            'city': 'Unknown',
            'asn': 393398,
            'user_agent': client_info['user_agent'],
            'browser': client_info['browser'],
            'os': client_info['os'],
            'device_type': client_info['device_type'],
            'login_successful': login_successful
        }
        
        cursor.execute('''
        INSERT INTO login_tracking 
        (user_id, username, timestamp, ip_address, country, region, city, asn, user_agent, browser, os, device_type, login_successful)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (
            login_record['user_id'],
            login_record['username'],
            login_record['timestamp'],
            login_record['ip_address'],
            login_record['country'],
            login_record['region'],
            login_record['city'],
            login_record['asn'],
            login_record['user_agent'],
            login_record['browser'],
            login_record['os'],
            login_record['device_type'],
            login_record['login_successful']
        ))
        conn.commit()
        
        cursor.execute('SELECT * FROM login_tracking WHERE username = ? ORDER BY timestamp DESC LIMIT 10', (username,))
        login_history = [dict(row) for row in cursor.fetchall()]
        conn.close()
        
        if not login_successful:
            try:
                risk_assessment = analyze_login_risk(username, login_history)
                return jsonify({
                    'error': 'Invalid username or password',
                    'risk_level': risk_assessment.get('risk_level', 'UNKNOWN'),
                    'risk_message': risk_assessment.get('risk_message', '')
                }), 401
            except:
                return jsonify({'error': 'Invalid username or password'}), 401
        
        risk_assessment = analyze_login_risk(username, login_history)
        
        if risk_assessment['risk_level'] == 'HIGH':
            return jsonify({
                'error': risk_assessment['risk_message'],
                'risk_level': 'HIGH',
                'requires_additional_auth': True
            }), 403
        
        session['user_id'] = user_id
        session['username'] = username
        
        response_data = {
            'message': 'Login successful',
            'risk_level': risk_assessment['risk_level'],
            'risk_message': risk_assessment['risk_message']
        }
        
        if risk_assessment['risk_level'] == 'MEDIUM':
            response_data['requires_additional_auth'] = True
            response_data['message'] = 'Additional verification required'
        
        return jsonify(response_data), 200
    
    except Exception as e:
        print(f"Login error: {e}")
        return jsonify({'error': str(e)}), 500

def analyze_login_risk(username, login_history):
    """Analyze risk for user's login attempts"""
    try:
        if len(login_history) < 2:
            return {
                'risk_level': 'LOW',
                'risk_message': 'User created successfully.',
                'risk_score': 0.0
            }
        
        df_records = []
        for log in login_history[:10]:
            df_records.append({
                'Login Timestamp': log['timestamp'],
                'User ID': log['user_id'],
                'IP Address': log['ip_address'],
                'Country': log['country'],
                'Region': log['region'],
                'City': log['city'],
                'ASN': log['asn'],
                'User Agent String': log['user_agent'],
                'Browser Name and Version': log['browser'],
                'OS Name and Version': log['os'],
                'Device Type': log['device_type'],
                'Login Successful': log['login_successful'],
                'Is Account Takeover': False
            })
        
        df = pd.DataFrame(df_records)
        df['Login Timestamp'] = pd.to_datetime(df['Login Timestamp'])
        
        results = predictor.predict(df)
        latest_result = results.iloc[-1]
        
        risk_level = latest_result['Risk_Level']
        risk_message = latest_result['Risk_Message']
        risk_score = latest_result['overall_risk_score']
        
        conn = get_db()
        cursor = conn.cursor()
        
        prediction_data = {
            'transaction_id': str(uuid.uuid4()),
            'timestamp': datetime.now().isoformat(),
            'mode': 'login_tracking',
            'username': username,
            'total_records': len(results),
            'high_risk': int((results['Risk_Level'] == 'HIGH').sum()),
            'medium_risk': int((results['Risk_Level'] == 'MEDIUM').sum()),
            'low_risk': int((results['Risk_Level'] == 'LOW').sum()),
            'latest_risk_level': risk_level,
            'latest_risk_message': risk_message,
            'latest_risk_score': float(risk_score),
            'records': []
        }
        
        for idx, row in results.iterrows():
            prediction_data['records'].append({
                'id': idx + 1,
                'timestamp': row['Login Timestamp'].strftime('%Y-%m-%d %H:%M:%S'),
                'user_id': row['User ID'],
                'ip_address': row['IP Address'],
                'country': row['Country'],
                'region': row['Region'],
                'city': row['City'],
                'browser': row['Browser Name and Version'],
                'os': row['OS Name and Version'],
                'device_type': row['Device Type'],
                'login_successful': bool(row['Login Successful']),
                'is_attack': bool(row['Is_Attack_Predicted']),
                'risk_level': row['Risk_Level'],
                'risk_badge': row['Risk_Badge'],
                'risk_message': row['Risk_Message'],
                'geo_risk': float(row['geo_risk']),
                'network_risk': float(row['network_risk']),
                'device_risk': float(row['device_risk']),
                'behavioral_risk': float(row['behavioral_risk']),
                'overall_risk': float(row['overall_risk_score']),
                'recent_failed_logins': int(row['recent_failed_logins'])
            })
        
        cursor.execute('''
        INSERT INTO prediction_history 
        (user_id, username, transaction_id, timestamp, mode, total_records, high_risk, medium_risk, low_risk, latest_risk_level, latest_risk_message, latest_risk_score, records_data)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (
            'unknown',
            username,
            prediction_data['transaction_id'],
            prediction_data['timestamp'],
            prediction_data['mode'],
            prediction_data['total_records'],
            prediction_data['high_risk'],
            prediction_data['medium_risk'],
            prediction_data['low_risk'],
            prediction_data['latest_risk_level'],
            prediction_data['latest_risk_message'],
            prediction_data['latest_risk_score'],
            json.dumps(prediction_data['records'])
        ))
        conn.commit()
        conn.close()
        
        return {
            'risk_level': risk_level,
            'risk_message': risk_message,
            'risk_score': float(risk_score)
        }
        
    except Exception as e:
        print(f"Risk analysis error: {e}")
        return {
            'risk_level': 'LOW',
            'risk_message': 'User created successfully.',
            'risk_score': 0.0
        }

@app.route('/api/logout', methods=['POST'])
def logout():
    """Handle user logout"""
    session.clear()
    return jsonify({'message': 'Logged out successfully'}), 200

@app.route('/dashboard')
@login_required
def dashboard():
    """Render main dashboard"""
    return render_template('index.html', username=session.get('username'))

@app.route('/history')
@login_required
def history_page():
    """Render history page"""
    return render_template('history.html', username=session.get('username'))

# Prediction routes
@app.route('/api/predict', methods=['POST'])
@login_required
def predict():
    """Handle prediction requests"""
    try:
        data = request.json
        mode = data.get('mode', 'generate')
        
        if mode == 'generate':
            config = data.get('config', {})
            df = predictor.generate_sample_data(config)
        elif mode == 'bulk':
            return jsonify({'error': 'Use /api/predict-bulk for file uploads'}), 400
        else:
            records = data.get('records', [])
            if not records:
                return jsonify({'error': 'No records provided'}), 400
            df = predictor.create_manual_data(records)
        
        results = predictor.predict(df)
        
        response_data = {
            'total_records': len(results),
            'high_risk': int((results['Risk_Level'] == 'HIGH').sum()),
            'medium_risk': int((results['Risk_Level'] == 'MEDIUM').sum()),
            'low_risk': int((results['Risk_Level'] == 'LOW').sum()),
            'records': []
        }
        
        for idx, row in results.iterrows():
            response_data['records'].append({
                'id': idx + 1,
                'timestamp': row['Login Timestamp'].strftime('%Y-%m-%d %H:%M:%S'),
                'user_id': row['User ID'],
                'ip_address': row['IP Address'],
                'country': row['Country'],
                'region': row['Region'],
                'city': row['City'],
                'browser': row['Browser Name and Version'],
                'os': row['OS Name and Version'],
                'device_type': row['Device Type'],
                'login_successful': bool(row['Login Successful']),
                'is_attack': bool(row['Is_Attack_Predicted']),
                'risk_level': row['Risk_Level'],
                'risk_badge': row['Risk_Badge'],
                'risk_message': row['Risk_Message'],
                'geo_risk': float(row['geo_risk']),
                'network_risk': float(row['network_risk']),
                'device_risk': float(row['device_risk']),
                'behavioral_risk': float(row['behavioral_risk']),
                'overall_risk': float(row['overall_risk_score']),
                'recent_failed_logins': int(row['recent_failed_logins'])
            })
        
        save_to_history(session['user_id'], mode, response_data)
        
        return jsonify(response_data)
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/predict-bulk', methods=['POST'])
@login_required
def predict_bulk():
    """Handle bulk CSV file upload and prediction"""
    try:
        if 'file' not in request.files:
            return jsonify({'error': 'No file uploaded'}), 400
        
        file = request.files['file']
        if file.filename == '':
            return jsonify({'error': 'No file selected'}), 400
        
        if not file.filename.endswith('.csv'):
            return jsonify({'error': 'Only CSV files are allowed'}), 400
        
        temp_dir = os.path.join(os.getcwd(), 'temp')
        os.makedirs(temp_dir, exist_ok=True)
        
        temp_filename = f'{uuid.uuid4()}.csv'
        temp_path = os.path.join(temp_dir, temp_filename)
        
        try:
            file.save(temp_path)
            
            if not os.path.exists(temp_path):
                raise Exception(f"Failed to save file to {temp_path}")
            
            df = predictor.load_bulk_data(temp_path)
            results = predictor.predict(df)
            
            response_data = {
                'total_records': len(results),
                'high_risk': int((results['Risk_Level'] == 'HIGH').sum()),
                'medium_risk': int((results['Risk_Level'] == 'MEDIUM').sum()),
                'low_risk': int((results['Risk_Level'] == 'LOW').sum()),
                'records': []
            }
            
            for idx, row in results.iterrows():
                response_data['records'].append({
                    'id': idx + 1,
                    'timestamp': row['Login Timestamp'].strftime('%Y-%m-%d %H:%M:%S'),
                    'user_id': row['User ID'],
                    'ip_address': row['IP Address'],
                    'country': row['Country'],
                    'region': row['Region'],
                    'city': row['City'],
                    'browser': row['Browser Name and Version'],
                    'os': row['OS Name and Version'],
                    'device_type': row['Device Type'],
                    'login_successful': bool(row['Login Successful']),
                    'is_attack': bool(row['Is_Attack_Predicted']),
                    'risk_level': row['Risk_Level'],
                    'risk_badge': row['Risk_Badge'],
                    'risk_message': row['Risk_Message'],
                    'geo_risk': float(row['geo_risk']),
                    'network_risk': float(row['network_risk']),
                    'device_risk': float(row['device_risk']),
                    'behavioral_risk': float(row['behavioral_risk']),
                    'overall_risk': float(row['overall_risk_score']),
                    'recent_failed_logins': int(row['recent_failed_logins'])
                })
            
            save_to_history(session['user_id'], 'bulk', response_data)
            
            return jsonify(response_data)
        
        finally:
            if os.path.exists(temp_path):
                try:
                    os.remove(temp_path)
                except:
                    pass
    
    except Exception as e:
        print(f"Bulk upload error: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

def save_to_history(user_id, mode, results):
    """Save prediction results to history"""
    try:
        conn = get_db()
        cursor = conn.cursor()
        
        transaction_id = str(uuid.uuid4())
        
        cursor.execute('''
        INSERT INTO prediction_history 
        (user_id, transaction_id, timestamp, mode, total_records, high_risk, medium_risk, low_risk, records_data)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (
            user_id,
            transaction_id,
            datetime.now().isoformat(),
            mode,
            results['total_records'],
            results['high_risk'],
            results['medium_risk'],
            results['low_risk'],
            json.dumps(results['records'])
        ))
        
        conn.commit()
        conn.close()
    
    except Exception as e:
        print(f"Error saving history: {e}")

@app.route('/api/history', methods=['GET'])
@login_required
def get_history():
    """Get prediction history for current user including login tracking"""
    try:
        user_id = session['user_id']
        username = session['username']
        
        conn = get_db()
        cursor = conn.cursor()
        
        cursor.execute('''
        SELECT transaction_id, timestamp, mode, total_records, high_risk, medium_risk, low_risk, latest_risk_level, latest_risk_message
        FROM prediction_history 
        WHERE user_id = ? OR username = ?
        ORDER BY timestamp DESC
        ''', (user_id, username))
        
        history = [dict(row) for row in cursor.fetchall()]
        conn.close()
        
        return jsonify({'history': history})
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/history/<transaction_id>', methods=['GET'])
@login_required
def get_history_detail(transaction_id):
    """Get detailed history for a specific transaction"""
    try:
        user_id = session['user_id']
        username = session['username']
        
        conn = get_db()
        cursor = conn.cursor()
        
        cursor.execute('''
        SELECT * FROM prediction_history 
        WHERE transaction_id = ? AND (user_id = ? OR username = ?)
        ''', (transaction_id, user_id, username))
        
        row = cursor.fetchone()
        conn.close()
        
        if row:
            result = dict(row)
            if result['records_data']:
                result['records'] = json.loads(result['records_data'])
            return jsonify(result)
        
        return jsonify({'error': 'Transaction not found'}), 404
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/download-sample-csv', methods=['GET'])
def download_sample_csv():
    """Download sample CSV template for bulk upload"""
    try:
        sample_csv = """timestamp,user_id,ip_address,country,region,city,browser,os,device_type,login_successful
2025-01-01 10:00:00,22345,209.236.117.123,United States,California,San Francisco,Chrome 91.0,Windows 10,desktop,true
2025-01-01 10:15:00,22345,209.236.117.123,United States,California,San Francisco,Chrome 91.0,Windows 10,desktop,true
2025-01-01 11:30:00,22345,192.168.1.100,United States,California,San Francisco,Chrome 91.0,Windows 10,desktop,false
2025-01-01 12:00:00,22346,210.145.88.45,India,Maharashtra,Mumbai,Chrome Mobile 81.0,Android 10.0,mobile,true
2025-01-01 12:30:00,22346,210.145.88.45,India,Maharashtra,Mumbai,Chrome Mobile 81.0,Android 10.0,mobile,true
"""
        
        temp_dir = os.path.join(os.getcwd(), 'temp')
        os.makedirs(temp_dir, exist_ok=True)
        temp_path = os.path.join(temp_dir, 'sample_template.csv')
        
        with open(temp_path, 'w') as f:
            f.write(sample_csv)
        
        return send_file(temp_path, as_attachment=True, download_name='sample_bulk_upload.csv', mimetype='text/csv')
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/login-tracking', methods=['GET'])
@login_required
def get_login_tracking():
    """Get all login tracking data for current user"""
    try:
        username = session.get('username')
        
        conn = get_db()
        cursor = conn.cursor()
        
        cursor.execute('''
        SELECT * FROM login_tracking 
        WHERE username = ? 
        ORDER BY timestamp DESC 
        LIMIT 20
        ''', (username,))
        
        user_logins = [dict(row) for row in cursor.fetchall()]
        conn.close()
        
        return jsonify({
            'username': username,
            'total_logins': len(user_logins),
            'login_history': user_logins
        })
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/export', methods=['POST'])
@login_required
def export_results():
    """Export results to CSV"""
    try:
        data = request.json
        records = data.get('records', [])
        
        if not records:
            return jsonify({'error': 'No records to export'}), 400
        
        df = pd.DataFrame(records)
        csv_filename = f'predictions_{datetime.now().strftime("%Y%m%d_%H%M%S")}.csv'
        
        temp_dir = os.path.join(os.getcwd(), 'temp')
        os.makedirs(temp_dir, exist_ok=True)
        csv_path = os.path.join(temp_dir, csv_filename)
        
        df.to_csv(csv_path, index=False)
        
        return send_file(csv_path, as_attachment=True, download_name=csv_filename)
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/csv-generator')
@login_required
def csv_generator():
    """Render CSV generator page"""
    return render_template('csv_generator.html', username=session.get('username'))

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
