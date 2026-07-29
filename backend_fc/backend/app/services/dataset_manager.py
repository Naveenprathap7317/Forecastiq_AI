import pandas as pd
import os


DATASET_STORAGE = "uploads"

os.makedirs(DATASET_STORAGE, exist_ok=True)


# Memory cache
dataset_cache = {}



def save_dataframe(dataset_id, df):

    dataset_cache[str(dataset_id)] = df



def get_dataframe(dataset_id):

    return dataset_cache.get(str(dataset_id))



def save_csv_file(dataset_id, filename, df):

    path = f"{DATASET_STORAGE}/{dataset_id}_{filename}"

    df.to_csv(
        path,
        index=False
    )

    return path



def load_csv_file(path):

    return pd.read_csv(path)