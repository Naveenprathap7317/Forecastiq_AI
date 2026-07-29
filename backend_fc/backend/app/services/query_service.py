import os
import io
import re
import json
import numpy as np
import pandas as pd

from typing import Dict, Any, Optional

from groq import Groq

from app.core.config import settings


def _to_jsonable(obj):
    """
    Recursively converts pandas/numpy result objects (as commonly
    produced by exec'd aggregation code like `.sum()`, `.to_dict()`,
    `.nlargest()`) into plain Python types that json.dumps can
    actually serialize. Without this, numpy.int64/float64 values
    silently break the HTTP response after the route handler has
    already "succeeded" — which the browser then misreports as a
    CORS failure, since no valid response ever gets sent.
    """
    if isinstance(obj, (np.integer,)):
        return int(obj)
    if isinstance(obj, (np.floating,)):
        return float(obj)
    if isinstance(obj, np.ndarray):
        return _to_jsonable(obj.tolist())
    if isinstance(obj, pd.Series):
        return {str(k): _to_jsonable(v) for k, v in obj.to_dict().items()}
    if isinstance(obj, pd.DataFrame):
        return _to_jsonable(obj.to_dict(orient="records"))
    if isinstance(obj, dict):
        return {str(k): _to_jsonable(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple, set)):
        return [_to_jsonable(v) for v in obj]
    try:
        if pd.isna(obj):
            return None
    except (TypeError, ValueError):
        pass
    return obj


# Tokens that are never allowed in AI-generated pandas code before it is
# exec'd. This is a defense-in-depth check, not a full sandbox — the code
# still runs in-process — but it blocks the obvious escape hatches (file
# access, imports, subprocess, network, etc.) now that every chat message
# can trigger a live query against the real dataset.
_DANGEROUS_CODE_PATTERNS = [
    r"__\w+__", r"\bimport\b", r"\bopen\s*\(", r"\bexec\s*\(",
    r"\beval\s*\(", r"\bcompile\s*\(", r"\bos\.", r"\bsys\.",
    r"\bsubprocess\b", r"\bsocket\b", r"\bshutil\b", r"\bglobals\s*\(",
    r"\blocals\s*\(", r"\bgetattr\s*\(", r"\bsetattr\s*\(",
]

_SAFE_BUILTINS = {
    "abs": abs, "min": min, "max": max, "sum": sum, "len": len,
    "round": round, "sorted": sorted, "list": list, "dict": dict,
    "set": set, "tuple": tuple, "range": range, "enumerate": enumerate,
    "zip": zip, "float": float, "int": int, "str": str, "bool": bool,
}


def _summarize_for_prompt(result, max_items=20, max_chars=3000):
    """
    Produces a size-bounded string of a query result for embedding in
    an LLM prompt. This does NOT affect what's returned to the
    frontend (the full "data" field stays untouched) — it only limits
    what gets sent to the LLM for the natural-language explanation,
    since large results (e.g. an entire 12k-row dataset dumped
    verbatim) were blowing past the model's context window and
    causing an outright 400 on any vague question that didn't narrow
    the result down on its own.
    """
    try:
        if isinstance(result, list):
            preview = result[:max_items]
            text = str(preview)
            if len(result) > max_items:
                text += f" ... ({len(result) - max_items} more items truncated)"
        elif isinstance(result, dict):
            items = list(result.items())
            preview = dict(items[:max_items])
            text = str(preview)
            if len(items) > max_items:
                text += f" ... ({len(items) - max_items} more items truncated)"
        else:
            text = str(result)
    except Exception:
        text = str(result)[:max_chars]

    if len(text) > max_chars:
        text = text[:max_chars] + " ... (truncated)"

    return text


class QueryService:


    # ==========================================
    # GROQ CLIENT
    # ==========================================

    @classmethod
    def _get_client(cls):

        api_key = (
            settings.GROQ_API_KEY
            or os.getenv("GROQ_API_KEY")
        )

        if not api_key:
            raise Exception(
                "Groq API key missing"
            )

        return Groq(
            api_key=api_key
        )



    # ==========================================
    # MAIN HANDLER
    # ==========================================

    @classmethod
    def handle_natural_language_query(
        cls,
        question: str,
        db_config=None,
        dataframe_context: Optional[pd.DataFrame]=None,
        csv_content: Optional[str]=None
    ):


        if dataframe_context is None and csv_content:
            try:
                dataframe_context = pd.read_csv(io.StringIO(csv_content))
            except Exception as e:
                return {
                    "success": False,
                    "answer": f"Could not read the uploaded dataset: {str(e)}"
                }

        if dataframe_context is not None:

            return cls.query_dataframe(
                question,
                dataframe_context
            )


        return {
            "success":False,
            "answer":
            "No dataset provided"
        }




    # ==========================================
    # CSV / EXCEL AI QUERY
    # ==========================================


    @classmethod
    def query_dataframe(
        cls,
        question,
        df
    ):


        try:


            columns = list(
                df.columns
            )


            prompt = f"""

You are a senior data analyst.

Dataset columns:

{columns}


User question:

{question}


Generate ONLY python pandas code.

Rules:

1. dataframe name is df
2. Store final answer in variable result
3. Do not use print()
4. Do not import libraries


Examples:

Question:
total sales

Code:
result=df['total_amount'].sum()


Question:
top 5 products

Code:
result=df.groupby('product_name')['total_amount'].sum().nlargest(5).to_dict()


"""


            client = cls._get_client()


            response = client.chat.completions.create(

                model="llama-3.3-70b-versatile",

                messages=[

                    {
                        "role":"system",
                        "content":
                        "Generate pandas code only"
                    },

                    {
                        "role":"user",
                        "content":prompt
                    }

                ],

                temperature=0

            )



            code = (
                response
                .choices[0]
                .message
                .content
            )



            # Remove markdown

            code = (
                code
                .replace(
                    "```python",
                    ""
                )
                .replace(
                    "```",
                    ""
                )
                .strip()
            )



            # Defense-in-depth: refuse to run generated code that touches
            # imports, file/network/system access, or introspection hooks,
            # rather than trusting the LLM output blindly.
            for pattern in _DANGEROUS_CODE_PATTERNS:
                if re.search(pattern, code):
                    raise ValueError(
                        "Generated code contained a disallowed operation "
                        "and was not executed."
                    )

            local_env = {

                "df":df

            }



            exec(

                code,

                {"__builtins__": _SAFE_BUILTINS},

                local_env

            )



            result = local_env.get(
                "result"
            )

            # Convert numpy/pandas types (int64, float64, Series, etc.)
            # to plain Python types now, before they're used in the
            # explanation prompt or the JSON response.
            result = _to_jsonable(result)



            # AI Explanation

            explain_prompt=f"""

Explain this analytics result.

Question:
{question}

Result:
{_summarize_for_prompt(result)}

Give a short business friendly answer.

"""


            explanation = client.chat.completions.create(

                model="llama-3.3-70b-versatile",

                messages=[

                    {
                        "role":"user",
                        "content":
                        explain_prompt
                    }

                ],

                temperature=0.3

            )


            answer = (
                explanation
                .choices[0]
                .message
                .content
            )



            return {


                "success":True,


                "question":question,


                "answer":answer,


                "data":result,


                "generated_code":code,


                "query_source":
                "csv_excel"

            }



        except Exception as e:


            return {

                "success":False,

                "question":question,

                "answer":
                f"Query failed: {str(e)}"

            }