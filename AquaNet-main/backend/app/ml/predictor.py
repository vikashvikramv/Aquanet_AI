import numpy as np
import pandas as pd
import logging
import pickle
import os
from datetime import datetime, timezone
from typing import Optional, Dict

logger = logging.getLogger(__name__)

# --- Optional ML Dependencies ---
try:
    from sklearn.ensemble import GradientBoostingClassifier, GradientBoostingRegressor
    from sklearn.preprocessing import StandardScaler
    from sklearn.model_selection import train_test_split
    SKLEARN_AVAILABLE = True
except ImportError:
    SKLEARN_AVAILABLE = False
    logger.warning("scikit-learn not available — falling back to science-backed rule ensemble")

class FishingZonePredictor:
    """
    PFZ-Optimized Fishing Zone Predictor.
    Combines Gradient Boosting with Oceanographic Heuristics for the Tamil Nadu coast.
    """

    # Real Potential Fishing Zone (PFZ) optima for South Indian coastal species
    SPECIES_OPTIMA = {
        'Indian Oil Sardine': {
            'sst': (27.5, 1.2), 'chl': (3.5, 1.0), 'sal': (32.5, 1.5), 
            'months': [11, 12, 1, 2], 'depth': '15-40m'
        },
        'Indian Mackerel': {
            'sst': (26.8, 1.0), 'chl': (2.8, 0.8), 'sal': (33.0, 1.0), 
            'months': [9, 10, 11, 12], 'depth': '20-50m'
        },
        'Yellowfin Tuna': {
            'sst': (29.2, 1.5), 'chl': (0.8, 0.5), 'sal': (34.0, 1.0), 
            'months': [3, 4, 5, 6], 'depth': '60-150m'
        },
        'Banana Prawn': {
            'sst': (28.5, 0.8), 'chl': (5.2, 1.5), 'sal': (31.5, 2.0), 
            'months': [12, 1, 2, 3], 'depth': '5-25m'
        },
        'Indian Anchovy': {
            'sst': (27.2, 1.0), 'chl': (3.2, 1.0), 'sal': (32.8, 1.5), 
            'months': list(range(1, 13)), 'depth': '10-30m'
        },
    }

    MODEL_PATH = os.path.join(os.path.dirname(__file__), "model_v1.pkl")

    def __init__(self):
        self.species_list = list(self.SPECIES_OPTIMA.keys())
        self.is_trained = False
        
        if SKLEARN_AVAILABLE:
            self._init_models()
            self._load_or_train()
        else:
            logger.info("Operating in pure Science-Backed Heuristic Mode")

    def _init_models(self):
        self.confidence_model = GradientBoostingClassifier(n_estimators=100, max_depth=4, random_state=42)
        self.species_model = GradientBoostingClassifier(n_estimators=100, max_depth=4, random_state=42)
        self.scaler = StandardScaler()

    def _load_or_train(self):
        if os.path.exists(self.MODEL_PATH):
            try:
                with open(self.MODEL_PATH, 'rb') as f:
                    data = pickle.load(f)
                    self.confidence_model = data['confidence_model']
                    self.species_model = data['species_model']
                    self.scaler = data['scaler']
                    self.is_trained = True
                logger.info("Successfully loaded pre-trained model version 1.0")
                return
            except Exception as e:
                logger.error(f"Failed to load model: {e}. Re-training...")

        self.train()
        self._save_model()

    def _save_model(self):
        try:
            with open(self.MODEL_PATH, 'wb') as f:
                pickle.dump({
                    'confidence_model': self.confidence_model,
                    'species_model': self.species_model,
                    'scaler': self.scaler
                }, f)
        except Exception as e:
            logger.warning(f"Could not save model to disk: {e}")

    def generate_training_data(self, n=1500) -> pd.DataFrame:
        """Deterministic samples for South Indian Oceanography."""
        np.random.seed(1337)
        records = []
        for _ in range(n):
            month = np.random.randint(1, 13)
            sst = np.random.uniform(25.0, 32.0)
            chl = np.random.uniform(0.1, 7.0)
            sal = np.random.uniform(30.0, 35.0)
            
            # Label based on closest PFZ match
            best_score = -1.0
            best_sp = 0
            for i, sp in enumerate(self.species_list):
                opt = self.SPECIES_OPTIMA[sp]
                score = np.exp(-0.5 * ((sst - opt['sst'][0]) / opt['sst'][1])**2) * \
                        np.exp(-0.5 * ((chl - opt['chl'][0]) / opt['chl'][1])**2)
                if month in opt['months']: score *= 1.2
                if score > best_score:
                    best_score, best_sp = score, i
            
            records.append({
                'sst': sst, 'chlorophyll': chl, 'salinity': sal,
                'month': month, 'species_label': best_sp,
                'target_conf': 2 if best_score > 0.6 else (1 if best_score > 0.3 else 0)
            })
        return pd.DataFrame(records)

    def train(self):
        if not SKLEARN_AVAILABLE: return
        df = self.generate_training_data()
        X = df[['sst', 'chlorophyll', 'salinity', 'month']].values
        self.scaler.fit(X)
        X_sc = self.scaler.transform(X)
        self.species_model.fit(X_sc, df['species_label'])
        self.confidence_model.fit(X_sc, df['target_conf'])
        self.is_trained = True
        logger.info("FishingZonePredictor (Refined) trained successfully.")

    def predict(self, sst: float, chlorophyll: float, salinity: float,
                wind_speed: float, wave_height: float, month: int,
                weather_status: str = "active",
                historical_success_rate: float = 0.4,
                total_trips: int = 0) -> dict:
        """
        Hardened Adaptive Predictor with Statistical Confidence.
        Final Score = [(Env * 0.7) + (Hist * 0.3)] * DataVolumeConfidence
        """
        reasons = []

        # --- Mandatory Safety Interlock ---
        if weather_status == "dangerous":
            return self._safety_emergency_result("Unsafe weather: Severe wind/waves.")
        
        # 1. Base Prediction (Heuristic or ML)
        if self.is_trained and SKLEARN_AVAILABLE:
            res = self._ml_predict(sst, chlorophyll, salinity, month)
        else:
            res = self._heuristic_predict(sst, chlorophyll, salinity, month)
        
        # 2. Extract Base Confidence & Species
        base_env_confidence = res['confidence']
        species = res['primary_species']
        
        # 3. Add Environmental Reasons
        if base_env_confidence > 0.65:
            reasons.append(f"Highly favorable {species} conditions")
        elif base_env_confidence > 0.45:
            reasons.append(f"Moderate {species} probability")

        # 4. Blend with Historical Feedback (30% weight)
        # historical_success_rate is Bayesian smoothed (2/5 baseline)
        blended_rate = (base_env_confidence * 0.7) + (historical_success_rate * 0.3)
        
        # 5. Final Hardened Confidence Model (Step 5 Spec)
        # confidence = min( log(total_trips + 1) * base_confidence, 1.0 )
        # This penalizes low data volume but scales naturally.
        vol_factor = np.log(total_trips + 1)
        hardened_confidence = float(np.clip(vol_factor * blended_rate, 0.0, 1.0))

        # 6. Output Metadata & Reasons
        if total_trips >= 10:
            reasons.append("High community validation")
        elif total_trips > 0:
            reasons.append(f"Hardened by {total_trips} historical data points")
        else:
            reasons.append("Scientific projection (new zone)")

        # 7. Weather Penalty (Safety Context)
        if weather_status == "caution":
            hardened_confidence *= 0.6
            reasons.append("Caution: Volatile sea conditions")
        elif weather_status == "unknown":
            hardened_confidence *= 0.4
            reasons.append("Limited live weather data")
        
        # Final Clipping & Metadata Structure (Step 6 Spec)
        final_conf = float(np.clip(hardened_confidence, 0.05, 0.98))
        res.update({
            'confidence': round(final_conf, 4),
            'confidence_pct': int(final_conf * 100),
            'data_points': total_trips,
            'zone_tier': "HIGH" if final_conf >= 0.70 else ("MEDIUM" if final_conf >= 0.45 else "LOW"),
            'reasons': reasons,
            'historical_adjustment_pct': int((historical_success_rate - base_env_confidence) * 100) if total_trips > 0 else 0
        })
        
        return res

    def _ml_predict(self, sst, chl, sal, month) -> dict:
        X = np.array([[sst, chl, sal, month]])
        X_sc = self.scaler.transform(X)
        
        sp_probs = self.species_model.predict_proba(X_sc)[0]
        sp_idx = int(np.argmax(sp_probs))
        primary = self.species_list[sp_idx]
        
        conf_probs = self.confidence_model.predict_proba(X_sc)[0]
        # Weighted confidence: P(High) + 0.5 * P(Mid)
        confidence = float(conf_probs[2] + (conf_probs[1] * 0.5))
        
        return {
            'confidence': confidence,
            'primary_species': primary,
            'species_probabilities': {sp: round(float(p), 3) for sp, p in zip(self.species_list, sp_probs)},
            'recommended_depth': self.SPECIES_OPTIMA[primary]['depth'],
            'valid_hours': 12
        }

    def _heuristic_predict(self, sst, chl, sal, month) -> dict:
        """Scientific Heuristic derived from PFZ research."""
        scores = {}
        for sp, opt in self.SPECIES_OPTIMA.items():
            sst_f = np.exp(-0.5 * ((sst - opt['sst'][0]) / opt['sst'][1])**2)
            chl_f = np.exp(-0.5 * ((chl - opt['chl'][0]) / opt['chl'][1])**2)
            sal_f = np.exp(-0.5 * ((sal - opt['sal'][0]) / opt['sal'][1])**2)
            time_f = 1.0 if month in opt['months'] else 0.4
            scores[sp] = sst_f * chl_f * sal_f * time_f
            
        primary = max(scores, key=scores.get)
        confidence = scores[primary]
        total = sum(scores.values()) or 1.0
        
        return {
            'confidence': float(confidence),
            'primary_species': primary,
            'species_probabilities': {sp: round(v/total, 3) for sp, v in scores.items()},
            'recommended_depth': self.SPECIES_OPTIMA[primary]['depth'],
            'valid_hours': 12
        }

    def _safety_emergency_result(self, message: str) -> dict:
        return {
            'confidence': 0.05,
            'confidence_pct': 5,
            'primary_species': "None",
            'species_probabilities': {},
            'recommended_depth': "N/A",
            'zone_tier': "LOW",
            'valid_hours': 0,
            'status_message': message
        }
