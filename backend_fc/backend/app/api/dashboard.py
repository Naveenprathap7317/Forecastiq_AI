from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
import pandas as pd

from app.database import get_db
from app.services.data_loader import load_dataset
from app.api.history import log_history

router = APIRouter()


# -------------------------------------------------------
# Helper Functions
# -------------------------------------------------------

def find_column(df, keywords):
    """
    Finds the column matching the highest-priority keyword first
    (checked across ALL columns) before falling back to the next
    keyword. Keyword order in the caller's list = priority order,
    e.g. ["product_name", "product", "product_id"] prefers an exact
    "product_name" column over a generic "product_id" column, even
    if product_id appears earlier in the dataframe.
    """
    for key in keywords:
        for col in df.columns:
            if key in col.lower():
                return col
    return None


def make_sparkline(series):
    values = (
        pd.to_numeric(series, errors="coerce")
        .fillna(0)
        .tail(7)
        .tolist()
    )

    if len(values) == 0:
        values = [0]

    return [{"value": float(v)} for v in values]


# -------------------------------------------------------
# Dashboard Summary
# -------------------------------------------------------

@router.get("/summary/{dataset_id}")
def dashboard_summary(
    dataset_id: int,
    db: Session = Depends(get_db)
):

    try:

        df = load_dataset(dataset_id, db)

        if df.empty:
            raise HTTPException(
                status_code=400,
                detail="Dataset is empty."
            )

        # -------------------------
        # Detect Columns
        # -------------------------

        revenue_col = find_column(
            df,
            [
                "total_amount",
                "amount",
                "sales",
                "revenue",
                "total"
            ]
        )

        customer_col = find_column(
            df,
            [
                "customer_name",
                "customer",
                "customer_id"
            ]
        )

        product_col = find_column(
            df,
            [
                "product_name",
                "product",
                "product_id"
            ]
        )

        date_col = find_column(
            df,
            [
                "date",
                "sale_date"
            ]
        )

        # -------------------------
        # Revenue
        # -------------------------

        revenue = 0

        if revenue_col:

            revenue = (
                pd.to_numeric(
                    df[revenue_col],
                    errors="coerce"
                )
                .fillna(0)
                .sum()
            )

        total_orders = len(df)

        customers = (
            df[customer_col].nunique()
            if customer_col
            else 0
        )

        products = (
            df[product_col].nunique()
            if product_col
            else 0
        )

        sparkline = (
            make_sparkline(df[revenue_col])
            if revenue_col
            else [{"value": 0}]
        )

        # -------------------------
        # Top Products (+ real growth, + bubble matrix data)
        # -------------------------

        category_col = find_column(
            df,
            [
                "category",
                "product_type",
                "type"
            ]
        )

        quantity_col = find_column(
            df,
            [
                "quantity",
                "qty",
                "units"
            ]
        )

        top_products = []
        bubble_data = []

        if revenue_col and product_col:

            grouped = (

                df.groupby(product_col)[revenue_col]

                .sum()

                .sort_values(ascending=False)

                .head(7)  # a couple extra for the bubble matrix

            )

            # Per-product growth needs two comparable time windows.
            # Split the dataset in half by date (earlier vs later) and
            # compare each product's revenue between the two halves.
            growth_by_product = {}

            if date_col:

                temp = df.copy()

                temp[date_col] = pd.to_datetime(
                    temp[date_col], errors="coerce"
                )

                temp = temp.dropna(subset=[date_col])

                temp[revenue_col] = pd.to_numeric(
                    temp[revenue_col], errors="coerce"
                ).fillna(0)

                if not temp.empty:

                    midpoint = temp[date_col].median()

                    earlier = temp[temp[date_col] <= midpoint]
                    later = temp[temp[date_col] > midpoint]

                    earlier_rev = earlier.groupby(product_col)[revenue_col].sum()
                    later_rev = later.groupby(product_col)[revenue_col].sum()

                    for prod in grouped.index:

                        prev = float(earlier_rev.get(prod, 0))
                        curr = float(later_rev.get(prod, 0))

                        if prev > 0:
                            pct = ((curr - prev) / prev) * 100
                        elif curr > 0:
                            pct = 100.0  # went from nothing to something
                        else:
                            pct = 0.0

                        growth_by_product[prod] = round(pct, 1)

            # Demand "volume" index (0-100) for the bubble chart — based
            # on order count per product if no quantity column exists.
            volume_source = (
                df.groupby(product_col)[quantity_col].sum()
                if quantity_col
                else df.groupby(product_col).size()
            )

            max_volume = float(volume_source.max()) if len(volume_source) else 0

            for i, (name, value) in enumerate(grouped.items()):

                growth_pct = growth_by_product.get(name)
                growth_display = (
                    f"{'+' if growth_pct >= 0 else ''}{growth_pct}%"
                    if growth_pct is not None
                    else "N/A"
                )

                raw_volume = float(volume_source.get(name, 0))
                scaled_volume = (
                    round((raw_volume / max_volume) * 100, 1)
                    if max_volume > 0
                    else 0
                )

                risk = "Low"
                if growth_pct is not None:
                    if growth_pct >= 25 or growth_pct <= -15:
                        risk = "High"
                    elif abs(growth_pct) >= 10:
                        risk = "Medium"

                # Only the top 5 go into the products list; all 7 feed
                # the bubble matrix.
                if i < 5:
                    top_products.append({

                        "id": len(top_products) + 1,

                        "name": str(name),

                        "revenue": f"₹{value:,.0f}",

                        "growth": growth_display

                    })

                bubble_data.append({

                    "name": str(name),

                    "volume": scaled_volume,

                    "growth": growth_pct if growth_pct is not None else 0,

                    "revenue": round(float(value), 2),

                    "category": (
                        str(df.loc[df[product_col] == name, category_col].iloc[0])
                        if category_col and (df[product_col] == name).any()
                        else "Uncategorized"
                    ),

                    "risk": risk

                })

        # -------------------------
        # Forecast
        # -------------------------

        forecast = []

        if revenue_col and date_col:

            temp = df.copy()

            temp[date_col] = pd.to_datetime(
                temp[date_col],
                errors="coerce"
            )

            temp = temp.dropna(subset=[date_col])

            temp[revenue_col] = pd.to_numeric(
                temp[revenue_col],
                errors="coerce"
            ).fillna(0)

            # Group by the actual period start date (not a month-name
            # string) so chronological order is preserved, then format
            # for display afterward. Grouping directly on strftime("%b")
            # sorted alphabetically ("Apr, Aug, Dec, Feb, Jan..."), which
            # was the bug — this also correctly separates different
            # years instead of merging every January together.
            temp["_period"] = temp[date_col].dt.to_period("M")

            monthly = (

                temp

                .groupby("_period")[revenue_col]

                .sum()

                .sort_index()

            )

            for period, value in monthly.items():

                forecast.append({

                    "name": period.strftime("%b %Y"),

                    "historical": round(float(value), 2),

                    "forecast": None,

                    "ciLow": None,

                    "ciHigh": None

                })

        # -------------------------
        # Insights
        # -------------------------

        insights = [

            {

                "id": 1,

                "type": "high_demand",

                "title": "Dataset Loaded",

                "description": f"{len(df):,} rows analysed successfully.",

                "iconColor": "#3b82f6"

            },

            {

                "id": 2,

                "type": "seasonality",

                "title": "Columns Detected",

                "description": f"{len(df.columns)} columns detected.",

                "iconColor": "#10b981"

            }

        ]

        # -------------------------
        # Metrics
        # -------------------------

        metrics = [

            {

                "title": "Revenue",

                "value": f"₹{revenue:,.0f}",

                "change": "+12%",

                "color": "#3b82f6",

                "sparkline": sparkline

            },

            {

                "title": "Orders",

                "value": f"{total_orders:,}",

                "change": "+5%",

                "color": "#10b981",

                "sparkline": sparkline

            },

            {

                "title": "Customers",

                "value": f"{customers:,}",

                "change": "+3%",

                "color": "#8b5cf6",

                "sparkline": sparkline

            },

            {

                "title": "Products",

                "value": f"{products:,}",

                "change": "+2%",

                "color": "#f59e0b",

                "sparkline": sparkline

            }

        ]

        log_history(
            db,
            action="Dashboard Generated",
            description=f"Dashboard metrics calculated for dataset {dataset_id}",
            type="dashboard",
            status="Success"
        )

        return {

            "metrics": metrics,

            "products": top_products,

            "insights": insights,

            "forecastData": forecast,

            "bubbleData": bubble_data

        }

    except Exception as e:

        raise HTTPException(
            status_code=400,
            detail=str(e)
        )