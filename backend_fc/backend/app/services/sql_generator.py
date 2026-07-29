import os
import re
from typing import Dict, Any, Tuple
from groq import Groq
from app.core.config import settings

class SQLGenerator:
    """
    Translates business-level natural language questions into highly optimized, 
    secure, and correct SQL statements based on database schema metadata using Groq.
    """

    @classmethod
    def _get_client(cls) -> Groq:
        api_key = settings.GROQ_API_KEY or os.getenv("GROQ_API_KEY", "")
        if not api_key:
            raise ValueError("GROQ_API_KEY is not set.")
        return Groq(api_key=api_key)

    @classmethod
    def generate_sql(cls, user_question: str, schema_metadata: str) -> Tuple[str, str]:
        """
        Generates the SQL statement and a brief analytical approach description.
        Returns: Tuple[sql_query, explanation]
        """
        try:
            client = cls._get_client()
            
            prompt = f"""
            You are an expert SQL DBA and Senior Data Analytics Engineer. 
            Translate the user's plain text business query into a valid, optimized SQL statement.
            
            DATABASE SCHEMA DEFINITION:
            {schema_metadata}
            
            USER QUESTION:
            "{user_question}"
            
            RULES & CONSTRAINTS:
            1. ONLY query columns and tables present in the Schema Definition above.
            2. Prioritize clean syntax with correct casing. Use proper SQL aggregate functions (SUM, AVG, COUNT).
            3. Limit output sizes (e.g. LIMIT 100) if not specified to prevent oversized queries.
            4. Make sure dates are parsed or matched correctly.
            5. Return your answer in EXACTLY the following format:
               
               [SQL]
               SELECT ... FROM ...
               [EXPLANATION]
               This query executes ...
            """
            
            models_to_try = [
                "llama-3.3-70b-versatile",
                "llama3-70b-8192",
                "mixtral-8x7b-32768"
            ]
            
            text = ""
            last_error = None
            for model in models_to_try:
                try:
                    chat_completion = client.chat.completions.create(
                        messages=[
                            {"role": "system", "content": "You are a professional SQL architect."},
                            {"role": "user", "content": prompt}
                        ],
                        model=model,
                        temperature=0.1,
                        max_tokens=1024
                    )
                    text = chat_completion.choices[0].message.content
                    break
                except Exception as e:
                    last_error = e
                    continue
            
            if not text:
                raise last_error or Exception("Failed to query Groq models.")
            
            # Simple parsing of response text
            sql_match = re.search(r"\[SQL\](.*?)\[EXPLANATION\]", text, re.DOTALL | re.IGNORECASE)
            explanation_match = re.search(r"\[EXPLANATION\](.*)", text, re.DOTALL | re.IGNORECASE)
            
            sql_query = ""
            explanation = ""
            
            if sql_match:
                sql_query = sql_match.group(1).strip()
                # Clean up any residual markdown backticks
                sql_query = re.sub(r"```sql|```", "", sql_query).strip()
            else:
                # Fallback extraction
                code_blocks = re.findall(r"```sql(.*?)```", text, re.DOTALL)
                if code_blocks:
                    sql_query = code_blocks[0].strip()
                else:
                    sql_query = text.split("\n")[0]
                    
            if explanation_match:
                explanation = explanation_match.group(1).strip()
            else:
                explanation = "Analyzed user intent and selected matching columns for structured execution."
                
            return sql_query, explanation
            
        except Exception as e:
            # Safe default fallback query
            return f"SELECT * FROM dataset_table LIMIT 50;", f"Default SQL fallback generated due to system error: {str(e)}"