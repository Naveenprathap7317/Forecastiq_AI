import numpy as np
import pandas as pd

from typing import List

from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import (
    mean_absolute_percentage_error,
    mean_squared_error,
    r2_score
)

from sklearn.model_selection import TimeSeriesSplit

from sklearn.model_selection import GridSearchCV


# ==========================
# Optional Models
# ==========================

try:
    from prophet import Prophet
except ImportError:
    Prophet = None


try:
    import xgboost as xgb
except ImportError:
    xgb = None


try:
    import lightgbm as lgb
except ImportError:
    lgb = None




class ForecastService:


    """
    Enterprise Forecast Engine

    Supports:
    - Random Forest
    - XGBoost
    - LightGBM
    - Prophet
    - Feature engineering
    - Forecast confidence
    """



        # ==========================
    # Prepare Dataset
    # ==========================

    @classmethod
    def _prepare_data(
        cls,
        df,
        date_col,
        target_col
    ):

        df = df.copy()

        # Validate columns
        if date_col not in df.columns:
            raise ValueError(f"{date_col} column not found")

        if target_col not in df.columns:
            raise ValueError(f"{target_col} column not found")

        # Convert data types
        df[date_col] = pd.to_datetime(
            df[date_col],
            errors="coerce"
        )

        df[target_col] = pd.to_numeric(
            df[target_col],
            errors="coerce"
        )

        # Remove invalid rows
        df = df.dropna(
            subset=[
                date_col,
                target_col
            ]
        )

        # Remove duplicate dates
        df = df.drop_duplicates(
            subset=[date_col],
            keep="last"
        )

        # Sort by date
        df = df.sort_values(
            date_col
        )

        # Reset index
        df = df.reset_index(
            drop=True
        )

        # Handle missing target values
        df[target_col] = (
            df[target_col]
            .ffill()
            .bfill()
        )

        # Remove negative values (optional for business metrics)
        df[target_col] = df[target_col].clip(lower=0)

        # Remove infinite values
        df.replace(
            [np.inf, -np.inf],
            np.nan,
            inplace=True
        )

        df = df.dropna(
            subset=[target_col]
        )

        return df




        # ==========================
    # Feature Creation
    # ==========================

    @classmethod
    def _create_features(
        cls,
        df,
        date_col,
        target_col=None
    ):

        features = pd.DataFrame(index=df.index)

        dates = pd.to_datetime(df[date_col])

        # ==========================
        # Calendar Features
        # ==========================

        features["year"] = dates.dt.year
        features["quarter"] = dates.dt.quarter
        features["month"] = dates.dt.month
        features["week"] = dates.dt.isocalendar().week.astype(int)
        features["day"] = dates.dt.day
        features["dayofweek"] = dates.dt.dayofweek
        features["dayofyear"] = dates.dt.dayofyear

        features["is_weekend"] = (
            dates.dt.dayofweek >= 5
        ).astype(int)

        features["is_month_start"] = (
            dates.dt.is_month_start
        ).astype(int)

        features["is_month_end"] = (
            dates.dt.is_month_end
        ).astype(int)

        features["time_index"] = np.arange(len(df))

        # ==========================
        # Target Based Features
        # ==========================

        if target_col and target_col in df.columns:

            sales = (
                pd.to_numeric(
                    df[target_col],
                    errors="coerce"
                )
                .ffill()
                .bfill()
                .fillna(0)
            )

            # Lag Features
            features["lag_1"] = sales.shift(1).bfill()
            features["lag_7"] = sales.shift(7).bfill()
            features["lag_14"] = sales.shift(14).bfill()
            features["lag_30"] = sales.shift(30).bfill()

            # Rolling Mean
            features["rolling_mean_3"] = (
                sales.rolling(3).mean().bfill()
            )

            features["rolling_mean_7"] = (
                sales.rolling(7).mean().bfill()
            )

            features["rolling_mean_30"] = (
                sales.rolling(30).mean().bfill()
            )

            # Rolling Standard Deviation
            features["rolling_std_7"] = (
                sales.rolling(7).std().fillna(0)
            )

            features["rolling_std_30"] = (
                sales.rolling(30).std().fillna(0)
            )

            # Rolling Max / Min
            features["rolling_max_7"] = (
                sales.rolling(7).max().bfill()
            )

            features["rolling_min_7"] = (
                sales.rolling(7).min().bfill()
            )

            # Growth Rate
            features["growth_rate"] = (
                sales
                .pct_change()
                .replace(
                    [np.inf, -np.inf],
                    0
                )
                .fillna(0)
            )

            # Difference
            features["difference"] = (
                sales.diff().fillna(0)
            )

            # Exponential Moving Average
            features["ema_7"] = (
                sales.ewm(span=7).mean()
            )

            features["ema_30"] = (
                sales.ewm(span=30).mean()
            )

        features = features.fillna(0)

        return features

       # ==========================
    # Feature Builder
    # ==========================

    @classmethod
    def _build_ml_features(
        cls,
        df,
        date_col,
        target_col,
        exogenous_cols
    ):

        X = cls._create_features(
            df,
            date_col,
            target_col
        )

        if exogenous_cols:

            for col in exogenous_cols:

                if col not in df.columns:
                    continue

                series = df[col]

                # Numeric column
                if pd.api.types.is_numeric_dtype(series):

                    X[col] = (
                        pd.to_numeric(
                            series,
                            errors="coerce"
                        )
                        .fillna(series.mean())
                    )

                # Datetime column
                elif pd.api.types.is_datetime64_any_dtype(series):

                    X[f"{col}_year"] = series.dt.year
                    X[f"{col}_month"] = series.dt.month
                    X[f"{col}_day"] = series.dt.day

                # Categorical column
                else:

                    X[col] = (
                        series
                        .astype(str)
                        .fillna("Unknown")
                        .astype("category")
                        .cat.codes
                    )

        X = X.replace(
            [np.inf, -np.inf],
            0
        )

        X = X.fillna(0)

        return X
    # =====================================
    # MAIN TRAINING PIPELINE
    # =====================================

    @classmethod
    def train_and_forecast(
        cls,
        df,
        date_col,
        target_col,
        exogenous_cols,
        horizon=30
    ):


        df=cls._prepare_data(
            df,
            date_col,
            target_col
        )



        if len(df)<30:

            raise ValueError(
                "Minimum 30 records required"
            )



        evaluations=[]



        # Random Forest

        rf=cls._evaluate_random_forest(
            df,
            date_col,
            target_col,
            exogenous_cols
        )


        evaluations.append(rf)



        # XGBoost

        if xgb:

            result=cls._evaluate_xgboost(
                df,
                date_col,
                target_col,
                exogenous_cols
            )

            if result:

                evaluations.append(
                    result
                )



        # LightGBM

        if lgb:

            result=cls._evaluate_lightgbm(
                df,
                date_col,
                target_col,
                exogenous_cols
            )


            if result:

                evaluations.append(
                    result
                )



        # Prophet

        if Prophet:

            result=cls._evaluate_prophet(
                df,
                date_col,
                target_col,
                exogenous_cols
            )


            if result:

                evaluations.append(
                    result
                )




        best=max(
            evaluations,
            key=lambda x:x["suitabilityScore"]
        )

        best_model=best["modelName"]


        # Generate a real future forecast for EVERY evaluated model, not
        # just the champion — this is what lets the frontend show any
        # model's own predictions when the user selects it, instead of
        # only ever being able to show the winner's forecast. This adds
        # meaningful extra compute (each model is retrained on the full
        # dataset to produce its horizon-length forecast), but keeps the
        # UX instant once generation completes, since every model's
        # forecast is already available rather than needing a fresh
        # request per model click.
        for evaluation in evaluations:

            try:

                evaluation["forecastData"] = cls._generate_forecast(
                    df,
                    date_col,
                    target_col,
                    exogenous_cols,
                    evaluation["modelName"],
                    horizon
                )

            except Exception as e:

                # If one model's forecast generation fails, don't take
                # down the whole request — just leave that model without
                # a forecast and let the frontend show a clear message
                # for it rather than crashing everything.
                evaluation["forecastData"] = None
                evaluation["forecastError"] = str(e)


        # Rank all models
        ranked_models = sorted(

            evaluations,

            key=lambda x: x["suitabilityScore"],

            reverse=True

        )



        forecast = next(
            (m["forecastData"] for m in ranked_models if m["modelName"] == best_model),
            None
        )



        historical=[]


        for _,row in df.iterrows():

            historical.append({

                "date":
                    row[date_col].strftime(
                        "%Y-%m-%d"
                    ),

                "value":
                    float(
                        row[target_col]
                    )

            })



        return {


            "bestModelName":
                best_model,


            "models": ranked_models,

            "secondBestModel":

                ranked_models[1]["modelName"]

                if len(ranked_models) > 1

                else None,


            "thirdBestModel":

                ranked_models[2]["modelName"]

                if len(ranked_models) > 2

                else None,


            "historicalData":
                historical,


            "forecastData":
                forecast,


            "forecastSummary":
                cls._forecast_summary(
                    forecast,
                    historical
                ),


            "dateCol":
                date_col,


            "targetCol":
                target_col,


            "isFineTuned":
                False

        }






       # =====================================
    # Model Metrics
    # =====================================

    @staticmethod
    def _calculate_metrics(
        name,
        actual,
        predicted,
        description
    ):

        actual = np.array(actual)
        predicted = np.array(predicted)

        # Prevent division by zero
        actual_safe = np.where(actual == 0, 1e-8, actual)

        # MAE
        mae = np.mean(
            np.abs(actual - predicted)
        )

        # MAPE
        mape = (
            np.mean(
                np.abs(
                    (actual - predicted) /
                    actual_safe
                )
            )
            * 100
        )

        # RMSE
        rmse = np.sqrt(
            mean_squared_error(
                actual,
                predicted
            )
        )

        # R²
        r2 = r2_score(
            actual,
            predicted
        )

        # SMAPE
        denominator = (
            np.abs(actual) +
            np.abs(predicted)
        ) / 2

        denominator = np.where(
            denominator == 0,
            1e-8,
            denominator
        )

        smape = (
            np.mean(
                np.abs(actual - predicted)
                / denominator
            )
            * 100
        )

        # Enterprise suitability score
        # Enterprise suitability score

        mape_score = max(
            0,
            100 - mape
        )

        rmse_score = max(
            0,
            100 - (
                rmse /
                max(np.mean(actual_safe), 1)
                * 100
            )
        )

        r2_score_value = max(
            0,
            r2 * 100
        )

        score = max(

            0,

            min(

                100,

                round(

                    (

                        0.45 * mape_score +

                        0.25 * rmse_score +

                        0.30 * r2_score_value

                    ),

                    2

                )

            )

        )

        return {

            "modelName": name,

            "mae": round(
                float(mae),
                2
            ),

            "mape": round(
                float(mape),
                2
            ),

            "smape": round(
                float(smape),
                2
            ),

            "rmse": round(
                float(rmse),
                2
            ),

            "r2": round(
                float(r2),
                4
            ),

            "suitabilityScore": score,

            "description": description

        }






    # =====================================
    # Random Forest
    # =====================================

    @classmethod
    def _evaluate_random_forest(
        cls,
        df,
        date_col,
        target_col,
        exogenous_cols
    ):


        X=cls._build_ml_features(
            df,
            date_col,
            target_col,
            exogenous_cols
        )


        y=df[target_col]


        split=int(
            len(df)*0.8
        )



        param_grid = {
            "n_estimators": [100, 200, 300],
            "max_depth": [5, 10, 20, None],
            "min_samples_split": [2, 5, 10]
        }

        search = GridSearchCV(
            RandomForestRegressor(random_state=42),
            param_grid,
            cv=3,
            scoring="neg_mean_squared_error",
            n_jobs=-1
        )

        search.fit(
            X.iloc[:split],
            y.iloc[:split]
        )

        model = search.best_estimator_


        tscv = TimeSeriesSplit(n_splits=5)

        actual = []
        predicted = []

        for train_idx, test_idx in tscv.split(X):

            X_train = X.iloc[train_idx]
            X_test = X.iloc[test_idx]

            y_train = y.iloc[train_idx]
            y_test = y.iloc[test_idx]

            model.fit(
                X_train,
                y_train
            )

            pred = model.predict(
                X_test
            )

            actual.extend(y_test.tolist())
            predicted.extend(pred.tolist())

        return cls._calculate_metrics(

            "Random Forest",

            actual,

            predicted,

            "Tree based regression model"

        )




    # =====================================
    # XGBoost
    # =====================================

    @classmethod
    def _evaluate_xgboost(
        cls,
        df,
        date_col,
        target_col,
        exogenous_cols
    ):


        X=cls._build_ml_features(
            df,
            date_col,
            target_col,
            exogenous_cols
        )


        y=df[target_col]


        split=int(
            len(df)*0.8
        )



        param_grid = {
            "n_estimators": [100, 200, 300],
            "max_depth": [3, 5, 7],
            "learning_rate": [0.01, 0.05, 0.1]
        }

        search = GridSearchCV(
            xgb.XGBRegressor(random_state=42),
            param_grid,
            cv=3,
            scoring="neg_mean_squared_error",
            n_jobs=-1
        )

        search.fit(
            X.iloc[:split],
            y.iloc[:split]
        )

        model = search.best_estimator_



        tscv = TimeSeriesSplit(n_splits=5)

        actual = []
        predicted = []

        for train_idx, test_idx in tscv.split(X):

            X_train = X.iloc[train_idx]
            X_test = X.iloc[test_idx]

            y_train = y.iloc[train_idx]
            y_test = y.iloc[test_idx]

            model.fit(
                X_train,
                y_train
            )

            pred = model.predict(
                X_test
            )

            actual.extend(y_test.tolist())
            predicted.extend(pred.tolist())

        return cls._calculate_metrics(

            "XGBoost",

            actual,

            predicted,

            "Gradient boosting forecasting model"

        )










    # =====================================
    # LightGBM
    # =====================================

    @classmethod
    def _evaluate_lightgbm(
        cls,
        df,
        date_col,
        target_col,
        exogenous_cols
    ):


        X=cls._build_ml_features(
            df,
            date_col,
            target_col,
            exogenous_cols
        )


        y=df[target_col]


        split=int(
            len(df)*0.8
        )



        param_grid = {
            "n_estimators": [100, 200, 300],
            "learning_rate": [0.01, 0.05, 0.1],
            "max_depth": [3, 5, 7]
        }

        search = GridSearchCV(
            lgb.LGBMRegressor(verbose=-1),
            param_grid,
            cv=3,
            scoring="neg_mean_squared_error",
            n_jobs=-1
        )

        search.fit(
            X.iloc[:split],
            y.iloc[:split]
        )

        model = search.best_estimator_



        tscv = TimeSeriesSplit(n_splits=5)

        actual = []
        predicted = []

        for train_idx, test_idx in tscv.split(X):

            X_train = X.iloc[train_idx]
            X_test = X.iloc[test_idx]

            y_train = y.iloc[train_idx]
            y_test = y.iloc[test_idx]

            model.fit(
                X_train,
                y_train
            )

            pred = model.predict(
                X_test
            )

            actual.extend(y_test.tolist())
            predicted.extend(pred.tolist())

        return cls._calculate_metrics(

            "LightGBM",

            actual,

            predicted,

            "Fast gradient boosting model"

        )
    # =====================================
    # PROPHET MODEL
    # =====================================

    @classmethod
    def _evaluate_prophet(
        cls,
        df,
        date_col,
        target_col,
        exogenous_cols
    ):


        try:

            data=pd.DataFrame({

                "ds":df[date_col],

                "y":df[target_col]

            })


            split=int(
                len(data)*0.8
            )


            train=data.iloc[:split]

            test=data.iloc[split:]


            model=Prophet(
                yearly_seasonality=True,
                weekly_seasonality=True
            )


            model.fit(
                train
            )


            future=model.predict(
                test[["ds"]]
            )


            return cls._calculate_metrics(
                "Prophet",
                test["y"],
                future["yhat"],
                "Time series seasonal model"
            )


        except Exception:

            return None





    # =====================================
    # FORECAST GENERATION
    # =====================================
    
    @classmethod
    def _generate_forecast(
        cls,
        df,
        date_col,
        target_col,
        exogenous_cols,
        model_name,
        horizon
    ):


        # ==========================
        # Training Features
        # ==========================

        X = cls._build_ml_features(
            df,
            date_col,
            target_col,
            exogenous_cols
        )

        y = df[target_col]



        # ==========================
        # Future Dates
        # ==========================

        last_date = df[date_col].max()


        freq = cls._detect_frequency(
            df,
            date_col
        )



        future_dates = pd.date_range(
            start=last_date,
            periods=horizon + 1,
            freq=freq
        )[1:]



        future_df = pd.DataFrame({

            date_col: future_dates

        })



        # ==========================
        # Future Feature Creation
        # ==========================

        future_features = cls._create_features(
            future_df,
            date_col
        )


        # add lag values manually

        last_values = list(
            df[target_col]
            .tail(30)
        )


        for i in range(horizon):

            future_features.loc[
                future_features.index[i],
                "lag_1"
            ] = last_values[-1]


            future_features.loc[
                future_features.index[i],
                "lag_7"
            ] = (
                last_values[-7]
                if len(last_values)>=7
                else last_values[-1]
            )


            future_features.loc[
                future_features.index[i],
                "lag_30"
            ] = (
                last_values[-30]
                if len(last_values)>=30
                else last_values[0]
            )



            future_features.loc[
                future_features.index[i],
                "rolling_mean_7"
            ] = np.mean(
                last_values[-7:]
            )


            future_features.loc[
                future_features.index[i],
                "rolling_mean_30"
            ] = np.mean(
                last_values[-30:]
            )



            future_features.loc[
                future_features.index[i],
                "growth_rate"
            ] = 0

        # Backfill any engineered features that weren't explicitly set
        # above (e.g. lag_14, rolling_mean_3, rolling_std_7/30,
        # rolling_max_7/min_7, difference, ema_7/30) using the most
        # recent known value from the training features. Without this,
        # selecting future_features[X.columns] below raises a KeyError
        # for every training feature that wasn't manually assigned.
        for col in X.columns:
            if col not in future_features.columns:
                future_features[col] = X[col].iloc[-1]



        # Exogenous columns

        if exogenous_cols:

            for col in exogenous_cols:

                # Only numeric exogenous columns get a direct mean
                # here. Datetime exogenous columns are expanded into
                # {col}_year/{col}_month/{col}_day by
                # _create_features/_build_ml_features, and categorical
                # columns are encoded as category codes under the same
                # column name — both cases are handled by the generic
                # backfill below instead of here, since calling
                # .mean() on a non-numeric column raises a TypeError.
                if col in df.columns and pd.api.types.is_numeric_dtype(
                    df[col]
                ):

                    future_features[col] = (
                        df[col]
                        .mean()
                    )



        # Match training columns

        future_features = future_features[
            X.columns
        ]



        future_features = future_features.fillna(0)



        # ==========================
        # Select Model
        # ==========================

        if "XGBoost" in model_name and xgb:


            model=xgb.XGBRegressor(

                n_estimators=300,

                max_depth=5,

                learning_rate=0.05,

                random_state=42

            )


        elif "LightGBM" in model_name and lgb:


            model=lgb.LGBMRegressor(

                n_estimators=300,

                learning_rate=0.05,

                max_depth=5,

                verbose=-1

            )


        else:


            model=RandomForestRegressor(

                n_estimators=300,

                random_state=42

            )



        # Train

        model.fit(
            X,
            y
        )



        predictions=model.predict(
            future_features
        )



        train_pred=model.predict(
            X
        )


        error=np.std(
            y-train_pred
        )



        forecast=[]



        for i,date in enumerate(future_dates):

            value=float(
                predictions[i]
            )


            uncertainty = (
                error *
                (1+(i*0.05))
            )


            forecast.append({

                "date":
                    date.strftime(
                        "%Y-%m-%d"
                    ),


                "value":
                    round(
                        value,
                        2
                    ),


                "confidenceLower":
                    round(
                        max(
                            0,
                            value-(1.96*uncertainty)
                        ),
                        2
                    ),


                "confidenceUpper":
                    round(
                        value+(1.96*uncertainty),
                        2
                    ),


                "modelName":
                    model_name

            })


        return forecast





    # =====================================
    # FORECAST SUMMARY
    # =====================================

    @staticmethod
    def _forecast_summary(
        forecast,
        historical
    ):


        future_total=sum(
            x["value"]
            for x in forecast
        )


        avg_daily=(
            future_total /
            len(forecast)
        )



        last_avg=(

            sum(
                x["value"]
                for x in historical[-30:]
            )
            /
            max(
                len(historical[-30:]),
                1
            )

        )


        growth=(

            (
                avg_daily-last_avg
            )
            /
            max(
                last_avg,
                1
            )

        )*100



        return {


            "next30DaysSales":
                round(
                    future_total,
                    2
                ),


            "averageDailySales":
                round(
                    avg_daily,
                    2
                ),


            "growthPercentage":
                round(
                    growth,
                    2
                ),


            "risk":

                "High"
                if growth < -10
                else
                "Low"

        }





    # =====================================
    # FINE TUNING
    # =====================================

    @classmethod
    def fine_tune_and_forecast(
        cls,
        df,
        date_col,
        target_col,
        exogenous_cols,
        best_model_name,
        horizon=30
    ):


        df=cls._prepare_data(
            df,
            date_col,
            target_col
        )



        forecast=cls._generate_forecast(

            df,

            date_col,

            target_col,

            exogenous_cols,

            best_model_name,

            horizon

        )



        historical=[]


        for _,row in df.iterrows():

            historical.append({

                "date":
                    row[date_col].strftime(
                        "%Y-%m-%d"
                    ),

                "value":
                    float(
                        row[target_col]
                    )

            })



        return {


            "bestModelName":

                "Tuned "+best_model_name,


            "forecastData":

                forecast,


            "historicalData":

                historical,


            "forecastSummary":

                cls._forecast_summary(
                    forecast,
                    historical
                ),


            "isFineTuned":

                True,


            "tunedParameters":

                {
                    "n_estimators":300
                }

        }
    

        # =====================================
    # Detect Forecast Frequency
    # =====================================

    @staticmethod
    def _detect_frequency(df, date_col):

        dates = pd.to_datetime(df[date_col]).sort_values()

        freq = pd.infer_freq(dates)

        if freq:
            return freq

        diff = dates.diff().dt.days.dropna()

        avg = diff.mean()

        if avg <= 1:
            return "D"

        elif avg <= 7:
            return "W"

        elif avg <= 31:
            return "MS"

        elif avg <= 92:
            return "QS"

        else:
            return "YS"
    

    # =====================================
    # AI MODEL INSIGHTS
    # =====================================

    @staticmethod
    def _generate_model_insights(
        ranked_models
    ):

        best = ranked_models[0]

        insights = []

        insights.append(

            f"{best['modelName']} achieved the highest suitability score ({best['suitabilityScore']}) and was selected as the best forecasting model."

        )

        insights.append(

            f"Forecast Accuracy (MAPE): {best['mape']}%."

        )

        insights.append(

            f"RMSE: {best['rmse']}."

        )

        insights.append(

            f"R² Score: {best['r2']}."

        )

        if best["mape"] < 10:

            insights.append(

                "Excellent forecast accuracy."

            )

        elif best["mape"] < 20:

            insights.append(

                "Good forecast accuracy."

            )

        else:

            insights.append(

                "Forecast accuracy can be improved with more historical data."

            )

        if best["r2"] > 0.90:

            insights.append(

                "The model explains most of the variance in the data."

            )

        elif best["r2"] > 0.75:

            insights.append(

                "The model has a good fit."

            )

        else:

            insights.append(

                "The relationship in the data is relatively weak."

            )

        return insights