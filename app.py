"""
POWERGRID Project Cost and Timeline Prediction API
Main Flask application for ML predictions
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import pandas as pd
import numpy as np
import joblib
import os
from datetime import datetime, timedelta
import warnings
warnings.filterwarnings('ignore')

from models.predictor import ProjectPredictor
from data.data_processor import DataProcessor
from utils.feature_engineering import FeatureEngineer

app = Flask(__name__)
CORS(app)

# Initialize components
predictor = ProjectPredictor()
data_processor = DataProcessor()
feature_engineer = FeatureEngineer()

@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'message': 'POWERGRID ML Prediction API is running',
        'timestamp': datetime.now().isoformat()
    })

@app.route('/api/predict', methods=['POST'])
def predict():
    """
    Predict project cost and timeline overruns
    
    Expected JSON payload:
    {
        "project_type": "substation",
        "terrain_type": "hilly",
        "environmental_factors": ["monsoon", "forest"],
        "estimated_cost": 50000000,
        "estimated_duration_days": 180,
        "region": "North",
        "vendor_performance_score": 0.75,
        "material_availability_score": 0.8,
        "regulatory_complexity": "high",
        "season": "monsoon",
        "trained_manpower_ratio": 0.7,
        "demand_supply_ratio": 1.2
    }
    """
    try:
        data = request.get_json()
        
        if not data:
            return jsonify({'error': 'No data provided'}), 400
        
        # Process and validate input
        processed_data = data_processor.process_input(data)
        
        # Make predictions
        predictions = predictor.predict(processed_data)
        
        # Identify risk hotspots
        hotspots = predictor.identify_hotspots(processed_data, predictions)
        
        return jsonify({
            'success': True,
            'predictions': {
                'cost_overrun_percentage': float(predictions['cost_overrun_pct']),
                'cost_overrun_amount': float(predictions['cost_overrun_amount']),
                'timeline_overrun_percentage': float(predictions['timeline_overrun_pct']),
                'timeline_overrun_days': float(predictions['timeline_overrun_days']),
                'risk_score': float(predictions['risk_score']),
                'confidence': float(predictions['confidence'])
            },
            'hotspots': hotspots,
            'recommendations': predictor.generate_recommendations(processed_data, predictions, hotspots)
        })
    
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/batch-predict', methods=['POST'])
def batch_predict():
    """
    Batch prediction for multiple projects
    """
    try:
        data = request.get_json()
        projects = data.get('projects', [])
        
        if not projects:
            return jsonify({'error': 'No projects provided'}), 400
        
        results = []
        for project in projects:
            try:
                processed_data = data_processor.process_input(project)
                predictions = predictor.predict(processed_data)
                hotspots = predictor.identify_hotspots(processed_data, predictions)
                
                results.append({
                    'project_id': project.get('project_id', 'unknown'),
                    'predictions': {
                        'cost_overrun_percentage': float(predictions['cost_overrun_pct']),
                        'cost_overrun_amount': float(predictions['cost_overrun_amount']),
                        'timeline_overrun_percentage': float(predictions['timeline_overrun_pct']),
                        'timeline_overrun_days': float(predictions['timeline_overrun_days']),
                        'risk_score': float(predictions['risk_score'])
                    },
                    'hotspots': hotspots
                })
            except Exception as e:
                results.append({
                    'project_id': project.get('project_id', 'unknown'),
                    'error': str(e)
                })
        
        return jsonify({
            'success': True,
            'results': results,
            'total_projects': len(projects),
            'successful': len([r for r in results if 'error' not in r])
        })
    
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/analyze-trends', methods=['POST'])
def analyze_trends():
    """
    Analyze trends from historical data
    """
    try:
        data = request.get_json()
        historical_data = data.get('historical_data', [])
        
        if not historical_data:
            return jsonify({'error': 'No historical data provided'}), 400
        
        df = pd.DataFrame(historical_data)
        trends = predictor.analyze_trends(df)
        
        return jsonify({
            'success': True,
            'trends': trends
        })
    
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/model-info', methods=['GET'])
def model_info():
    """Get information about loaded models"""
    return jsonify({
        'models_loaded': predictor.models_loaded,
        'model_version': predictor.model_version,
        'features_used': predictor.feature_names,
        'last_trained': predictor.last_trained_date
    })

if __name__ == '__main__':
    print("Starting POWERGRID ML Prediction API...")
    print("Loading models...")
    predictor.load_models()
    print("Models loaded successfully!")
    print("API running on http://localhost:5000")
    app.run(host='0.0.0.0', port=5000, debug=True)

