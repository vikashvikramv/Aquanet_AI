import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.calibration import CalibratedClassifierCV
from sklearn.model_selection import train_test_split

np.random.seed(42)
n = 100
X = np.random.rand(n, 5)
y = np.random.randint(0, 3, n)

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2)

model = GradientBoostingClassifier()
model.fit(X_train, y_train)

try:
    calibrator = CalibratedClassifierCV(model, cv='prefit')
    calibrator.fit(X_train, y_train)
    print("Success with prefit")
except Exception as e:
    print(f"Failed with prefit: {e}")

try:
    calibrator = CalibratedClassifierCV(model, cv=3)
    calibrator.fit(X_train, y_train)
    print("Success with cv=3")
except Exception as e:
    print(f"Failed with cv=3: {e}")
