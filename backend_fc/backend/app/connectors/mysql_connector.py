import pandas as pd
from typing import Dict, Any, List, Optional
import mysql.connector
from mysql.connector import Error
from app.core.config import settings

class MySQLConnector:
    """
    Handles secure database connections, schema extraction, 
    and fast data-frame retrieval for analytical queries.
    """
    
    @staticmethod
    def get_connection(
        host: Optional[str] = None,
        port: Optional[int] = None,
        user: Optional[str] = None,
        password: Optional[str] = None,
        database: Optional[str] = None
    ):
        return mysql.connector.connect(
            host=host or settings.DB_HOST,
            port=port or settings.DB_PORT,
            user=user or settings.DB_USER,
            password=password or settings.DB_PASSWORD,
            database=database or settings.DB_NAME
        )
        
    @classmethod
    def test_connection(cls, db_config: Dict[str, Any]) -> bool:
        try:
            conn = cls.get_connection(
                host=db_config.get("host"),
                port=db_config.get("port"),
                user=db_config.get("user"),
                password=db_config.get("password"),
                database=db_config.get("database")
            )
            if conn.is_connected():
                conn.close()
                return True
            return False
        except Error as e:
            print(f"Database connection test failed: {e}")
            return False

    @classmethod
    def execute_query(cls, sql: str, db_config: Optional[Dict[str, Any]] = None) -> pd.DataFrame:
        """
        Executes an SQL query and returns the results as a Pandas DataFrame.
        """
        config = db_config or {}
        conn = None
        try:
            conn = cls.get_connection(
                host=config.get("host"),
                port=config.get("port"),
                user=config.get("user"),
                password=config.get("password"),
                database=config.get("database")
            )
            df = pd.read_sql(sql, conn)
            return df
        except Error as e:
            raise RuntimeError(f"Database Query Execution Failed: {str(e)}")
        finally:
            if conn and conn.is_connected():
                conn.close()

    @classmethod
    def get_schema_summary(cls, db_config: Optional[Dict[str, Any]] = None) -> str:
        """
        Extract tables and columns to provide the LLM with exact structural information
        for reliable SQL generation.
        """
        config = db_config or {}
        conn = None
        schema_info = []
        try:
            conn = cls.get_connection(
                host=config.get("host"),
                port=config.get("port"),
                user=config.get("user"),
                password=config.get("password"),
                database=config.get("database")
            )
            cursor = conn.cursor()
            
            # Fetch tables
            cursor.execute("SHOW TABLES")
            tables = [row[0] for row in cursor.fetchall()]
            
            for table in tables:
                cursor.execute(f"DESCRIBE `{table}`")
                columns = cursor.fetchall()
                cols_str = ", ".join([f"{col[0]} ({col[1]})" for col in columns])
                schema_info.append(f"Table: {table}\nColumns: {cols_str}\n")
                
            return "\n".join(schema_info)
        except Error as e:
            return f"Error extracting schema metadata: {str(e)}"
        finally:
            if conn and conn.is_connected():
                conn.close()
