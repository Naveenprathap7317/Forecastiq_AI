import pandas as pd



def analyze_dataset(dataset):


    df = dataset["dataframe"]



    numeric_columns = list(
        df.select_dtypes(
            include=["number"]
        ).columns
    )



    result = {


        "source":
        dataset["source"],


        "dataset_name":
        dataset["name"],


        "rows":
        dataset["rows"],


        "columns":
        dataset["columns"],


        "numeric_columns":
        numeric_columns,


        "summary":
        df.describe()
        .fillna(0)
        .to_dict()

    }



    return result