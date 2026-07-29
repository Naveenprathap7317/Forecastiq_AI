// Upload CSV Dataset Modal
import React, { useState } from "react";
import { connectDatabase } from "../api";


export function UploadFileModal({
    isOpen,
    onClose,
    onUploadSuccess
}) {


    const [file,setFile] = useState(null);
    const [loading,setLoading] = useState(false);
    const [error,setError] = useState("");



    if(!isOpen)
        return null;



    const handleUpload = async()=>{


        if(!file){

            setError("Please select CSV file");
            return;

        }



        try{


            setLoading(true);
            setError("");



            const formData = new FormData();

            formData.append(
                "file",
                file
            );



            const response = await fetch(
    "http://127.0.0.1:8000/api/v1/data/upload",
    {
        method: "POST",
        body: formData
    }
);



            if(!response.ok){

                throw new Error(
                    "Upload failed"
                );

            }



            const data = await response.json();



            console.log(
                "UPLOAD RESPONSE",
                data
            );



            if (typeof onUploadSuccess === "function") {

    onUploadSuccess(
        data.database,
        // data.analytics
    );

}



            onClose();



        }
        catch(err){

            console.error(err);

            setError(
                "Upload failed. Check backend."
            );

        }
        finally{

            setLoading(false);

        }


    };





    return (

        <div className="
        fixed inset-0
        bg-black/50
        flex
        items-center
        justify-center
        z-50
        ">



            <div className="
            bg-white
            dark:bg-slate-900
            p-8
            rounded-2xl
            w-[420px]
            ">


                <h2 className="
                text-xl
                font-bold
                mb-5
                ">

                    Upload CSV Database

                </h2>



                <input

                type="file"

                accept=".csv"

                onChange={(e)=>
                    setFile(
                        e.target.files[0]
                    )
                }

                className="
                mb-4
                w-full
                "
                />



                {
                    error &&
                    <p className="
                    text-red-500
                    mb-3
                    ">

                        {error}

                    </p>
                }



                <div className="
                flex
                justify-end
                gap-3
                ">


                    <button

                    onClick={onClose}

                    className="
                    px-4
                    py-2
                    rounded-lg
                    bg-gray-200
                    ">

                        Cancel

                    </button>



                    <button

                    onClick={handleUpload}

                    disabled={loading}

                    className="
                    px-5
                    py-2
                    rounded-lg
                    bg-blue-600
                    text-white
                    ">


                    {
                        loading
                        ?
                        "Uploading..."
                        :
                        "Upload"
                    }


                    </button>


                </div>


            </div>


        </div>

    );


}
// Temporary placeholders to fix App.jsx imports

export function ChangeDatabaseModal({ isOpen, onClose, onConnectSuccess }) {

    const [form, setForm] = useState({
        name: "",
        host: "localhost",
        port: 3306,
        user: "",
        password: "",
        database: "",
        table: ""
    });

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    if (!isOpen) return null;

    const update = (field) => (e) => {
        setForm((prev) => ({ ...prev, [field]: e.target.value }));
    };

    const handleConnect = async () => {

        if (!form.name || !form.user || !form.password || !form.database || !form.table) {
            setError("Fill in all fields (name, user, password, database, table).");
            return;
        }

        setLoading(true);
        setError("");

        try {

            const data = await connectDatabase({
                ...form,
                port: Number(form.port) || 3306
            });

            if (typeof onConnectSuccess === "function") {
                onConnectSuccess(data.database);
            }

            onClose();

        } catch (err) {

            console.error(err);
            setError(err.message || "Connection failed. Check your credentials.");

        } finally {

            setLoading(false);

        }

    };

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white dark:bg-slate-900 p-8 rounded-2xl w-[440px] max-w-[90vw]">

                <h2 className="text-xl font-bold mb-1 text-slate-900 dark:text-white">
                    Connect MySQL Database
                </h2>
                <p className="text-xs text-slate-500 mb-5">
                    Credentials are tested live before saving — nothing is stored unless the connection succeeds.
                </p>

                <div className="space-y-3">

                    <input
                        type="text"
                        placeholder="Connection name (e.g. Sales DB)"
                        value={form.name}
                        onChange={update("name")}
                        className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-lg text-sm bg-transparent"
                    />

                    <div className="flex gap-2">
                        <input
                            type="text"
                            placeholder="Host"
                            value={form.host}
                            onChange={update("host")}
                            className="flex-1 px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-lg text-sm bg-transparent"
                        />
                        <input
                            type="number"
                            placeholder="Port"
                            value={form.port}
                            onChange={update("port")}
                            className="w-24 px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-lg text-sm bg-transparent"
                        />
                    </div>

                    <input
                        type="text"
                        placeholder="Username"
                        value={form.user}
                        onChange={update("user")}
                        className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-lg text-sm bg-transparent"
                    />

                    <input
                        type="password"
                        placeholder="Password"
                        value={form.password}
                        onChange={update("password")}
                        className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-lg text-sm bg-transparent"
                    />

                    <input
                        type="text"
                        placeholder="Database name"
                        value={form.database}
                        onChange={update("database")}
                        className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-lg text-sm bg-transparent"
                    />

                    <input
                        type="text"
                        placeholder="Table name"
                        value={form.table}
                        onChange={update("table")}
                        className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-lg text-sm bg-transparent"
                    />

                </div>

                {error && (
                    <p className="text-red-500 text-xs mt-3">{error}</p>
                )}

                <div className="flex justify-end gap-3 mt-6">

                    <button
                        onClick={onClose}
                        className="px-4 py-2 rounded-lg bg-gray-200 dark:bg-slate-800 text-sm"
                    >
                        Cancel
                    </button>

                    <button
                        onClick={handleConnect}
                        disabled={loading}
                        className="px-5 py-2 rounded-lg bg-blue-600 text-white text-sm disabled:opacity-60"
                    >
                        {loading ? "Testing connection..." : "Connect"}
                    </button>

                </div>

            </div>
        </div>
    );
}


export function ExportReportModal({ isOpen, onClose, reportTitle }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white dark:bg-slate-900 rounded-xl p-6 w-[420px] max-w-[90vw]">
        <h2 className="font-bold text-lg text-slate-900 dark:text-white">
          Export Report
        </h2>

        {reportTitle && (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            {reportTitle}
          </p>
        )}

        <button
          onClick={onClose}
          className="mt-6 px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm font-semibold"
        >
          Close
        </button>
      </div>
    </div>
  );
}


export function ExplainInsightModal({ isOpen, onClose, insightTitle, insightDesc }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white dark:bg-slate-900 rounded-xl p-6 w-[420px] max-w-[90vw]">
        <h2 className="font-bold text-lg text-slate-900 dark:text-white">
          {insightTitle || "AI Insight"}
        </h2>

        {insightDesc && (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
            {insightDesc}
          </p>
        )}

        <button
          onClick={onClose}
          className="mt-6 px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-sm font-semibold"
        >
          Close
        </button>
      </div>
    </div>
  );
}