import pandas as pd

from app.services.data_loader import read_csv_robust


def analyze_csv(file_path):

    df = read_csv_robust(file_path)

    rows = len(df)


    # Detect columns
    columns = [c.lower() for c in df.columns]


    revenue = 0
    orders = rows
    customers = 0


    # Revenue detection
    for col in df.columns:
        if "sales" in col.lower() or "revenue" in col.lower() or "amount" in col.lower():
            revenue = float(df[col].sum())
            break


    # Customer detection
    for col in df.columns:
        if "customer" in col.lower() or "user" in col.lower():
            customers = df[col].nunique()
            break


    if customers == 0:
        customers = rows



    return {

        "metrics":[

            {
            "title":"Total Revenue",
            "value":f"₹ {revenue:,.0f}",
            "change":"+12.5%",
            "changeType":"up"
            },


            {
            "title":"Total Orders",
            "value":f"{orders:,}",
            "change":"+8.7%",
            "changeType":"up"
            },


            {
            "title":"Active Customers",
            "value":f"{customers:,}",
            "change":"+11.3%",
            "changeType":"up"
            },


            {
            "title":"Dataset Rows",
            "value":f"{rows:,}",
            "change":"Synced",
            "changeType":"up"
            }

        ],


        "products":[],

        "forecast":[],

        "columns":list(df.columns)

    }