import pandas as pd


class DataSourceManager:


    def load_csv(self, file_path):

        """
        Load CSV/Excel file
        """

        if file_path.endswith(".xlsx"):

            df = pd.read_excel(file_path)

        else:

            df = pd.read_csv(file_path)



        return self._create_dataset(
            df,
            source="csv",
            name=file_path
        )




    def load_dataframe(
            self,
            df,
            source,
            name
    ):

        return self._create_dataset(
            df,
            source,
            name
        )




    def load_database(
            self,
            connection,
            query,
            name="database"
    ):

        """
        Load data from SQL database
        """

        df = pd.read_sql(
            query,
            connection
        )


        return self._create_dataset(
            df,
            source="database",
            name=name
        )




    def _create_dataset(
            self,
            df,
            source,
            name
    ):


        return {

            "source": source,

            "name": name,

            "dataframe": df,

            "columns": list(df.columns),

            "rows": len(df),

            "shape": df.shape

        }



# Singleton
data_source_manager = DataSourceManager()