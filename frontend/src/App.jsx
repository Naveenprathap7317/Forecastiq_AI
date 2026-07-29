import React, { useState, useEffect } from "react";

import {
  INITIAL_CHAT
} from "./data";

import {
  fetchDatasets,
  fetchDashboardSummary,
  createChatSession,
  createForecastChatSession,
  sendChatMessage
} from "./api";

import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import Auth from "./components/Auth";
import Dashboard from "./components/Dashboard";
import ChatSection from "./components/ChatSection";
import TabsAuxiliary from "./components/TabsAuxiliary";

import {
  ChangeDatabaseModal,
  ExportReportModal,
  ExplainInsightModal,
  UploadFileModal
} from "./components/Modals";

import FloatingAIBot from "./components/FloatingAIBot";



// Turns the backend's raw dataQuery.data (a {label: number} dict, or a
// list of records) into a simple sorted rows array ChatSection can
// render as a table + bar chart. Returns null when the shape doesn't
// look like a rankable table (e.g. a single scalar result like a
// plain sum), so the UI falls back to just the text answer.
function buildDataTable(dataQuery) {

    if (!dataQuery || dataQuery.success === false) {
        return null;
    }

    const data = dataQuery.data;

    if (!data) {
        return null;
    }

    let rows = [];

    if (Array.isArray(data)) {

        // List of {label, value}-ish records — try common key names.
        rows = data
            .map((item) => {
                if (item && typeof item === "object") {
                    const label =
                        item.name ?? item.label ?? item.product ?? item.product_name ?? null;
                    const value =
                        item.value ?? item.total ?? item.amount ?? item.count ?? null;
                    return label !== null && value !== null
                        ? { label: String(label), value: Number(value) }
                        : null;
                }
                return null;
            })
            .filter(Boolean);

    } else if (typeof data === "object") {

        // {label: value} dict — the common shape from groupby().to_dict()
        rows = Object.entries(data)
            .filter(([, v]) => typeof v === "number")
            .map(([label, value]) => ({ label, value: Number(value) }));

    }

    // A single row isn't really a "table" worth rendering — let it
    // stay as plain text (e.g. "total revenue" style questions).
    if (rows.length < 2) {
        return null;
    }

    rows.sort((a, b) => b.value - a.value);

    return {
        rows: rows.slice(0, 15),
        maxValue: Math.max(...rows.map((r) => r.value))
    };

}


// Default source priority: a connected MySQL database wins over an
// uploaded CSV/Excel file if both exist, since the DB is usually the
// primary business source. Datasets are never auto-merged — if the
// user wants a specific one active, the source picker banner (shown
// when more than one exists) lets them switch explicitly instead.
function pickPrioritySource(datasets) {
    if (!datasets || datasets.length === 0) return null;

    const dbSource = datasets.find(d => {
        const type = (d.source_type || d.type || "").toUpperCase();
        return type === "MYSQL" || type === "DATABASE";
    });

    return dbSource || datasets[0];
}


// Active dataset persistence — deliberately sessionStorage, same
// scope as the login session itself. This is what lets a same-tab
// refresh resume the dataset you were just using, while a genuinely
// new login (new tab/browser, or after logout) starts fresh with
// nothing remembered.
const ACTIVE_DATASET_KEY = "forecastiq_active_dataset";

function saveActiveDataset(info) {
    if (info?.id) {
        sessionStorage.setItem(ACTIVE_DATASET_KEY, JSON.stringify(info));
    }
}

function loadSavedActiveDataset() {
    try {
        const saved = sessionStorage.getItem(ACTIVE_DATASET_KEY);
        return saved ? JSON.parse(saved) : null;
    } catch {
        return null;
    }
}

function clearActiveDataset() {
    sessionStorage.removeItem(ACTIVE_DATASET_KEY);
}


export default function App(){


const [user,setUser]=useState(null);

const [activeTab,setActiveTab]=useState("dashboard");

const [database,setDatabase]=useState(null);

const [dashboardData, setDashboardData] = useState({
    metrics: [],
    products: [],
    insights: [],
    forecastData: [],
    bubbleData: []
});

const [availableSources, setAvailableSources] = useState([]);
const [sourcePickerDismissed, setSourcePickerDismissed] = useState(false);

const [loading, setLoading] = useState(true);
const [error, setError] = useState(null);

const [darkMode,setDarkMode]=useState(false);

const [chatMessages,setChatMessages]=useState(INITIAL_CHAT);

const [chatSessionId,setChatSessionId]=useState(null);


const [isSidebarOpen,setIsSidebarOpen]=useState(false);


const [activeModal,setActiveModal]=useState(null);

const [selectedInsight,setSelectedInsight]=useState(null);

const [exportReportTitle,setExportReportTitle]=useState(
"Forecast Export Report"
);





// ================================
// LOAD USER
// ================================

useEffect(()=>{

// sessionStorage (not localStorage) is intentional here — it's
// scoped per tab/window, so a new tab requires a fresh login while a
// reload of the same tab stays logged in.
const saved =
sessionStorage.getItem(
"forecastiq_user"
);


if(saved){

setUser(
JSON.parse(saved)
);

}


},[]);





// ================================
// THEME
// ================================

useEffect(()=>{


if(darkMode){

document.documentElement.classList.add(
"dark"
);

}
else{

document.documentElement.classList.remove(
"dark"
);

}


},[darkMode]);







// ================================
// LOAD DATASET FROM BACKEND
// ================================


useEffect(()=>{


async function loadData(){


try{


console.log("Calling backend...");

const datasets = await fetchDatasets();

setAvailableSources(datasets || []);

// Deliberately NOT auto-picking from the full dataset list (that
// used to resume whatever was last uploaded/connected — by anyone,
// since datasets aren't scoped per-user). Instead, only resume a
// dataset if THIS tab/session had one active before — e.g. a
// same-tab refresh. That comes from sessionStorage, which is empty
// for a genuinely new login (new tab/browser, or after logout), so
// fresh logins still start empty as intended.
const savedActive = loadSavedActiveDataset();

if (savedActive?.id) {

    setLoading(true);

    try {

        const dashboard = await fetchDashboardSummary(savedActive.id);

        setDashboardData({
            metrics: dashboard.metrics || [],
            products: dashboard.products || [],
            insights: dashboard.insights || [],
            forecastData: dashboard.forecastData || [],
            bubbleData: dashboard.bubbleData || []
        });

        setDatabase(savedActive);

        try {
            const session = await createChatSession(savedActive.id);
            setChatSessionId(session.chatSession?.id);
        } catch (sessionErr) {
            console.error("Failed to restore chat session", sessionErr);
        }

    } catch (restoreErr) {

        // The saved dataset may have been deleted since this tab's
        // last load — fall back to a clean empty state rather than
        // erroring the whole page out.
        console.error("Failed to restore active dataset", restoreErr);
        clearActiveDataset();
        setDashboardData({ metrics: [], products: [], insights: [], forecastData: [], bubbleData: [] });
        setDatabase(null);

    } finally {

        setLoading(false);

    }

    return;

}

setDashboardData({
    metrics: [],
    products: [],
    insights: [],
    forecastData: [],
    bubbleData: []
});

setDatabase(null);

setLoading(false);


}
catch(error){

    console.error("Dataset loading failed", error);

    setError(error.message);

    setLoading(false);

}


}



if(user){

loadData();

}



},[user]);








// ================================
// LOGIN
// ================================


function handleLoginSuccess(data){


setUser(data);


sessionStorage.setItem(
"forecastiq_user",
JSON.stringify(data)
);


}





function handleLogout(){

setUser(null);

sessionStorage.removeItem(
"forecastiq_user"
);

clearActiveDataset();

}





// ================================
// CHAT
// ================================


async function handleSendMessage(text){

    // User message
    const userMessage = {
        id: Date.now(),
        sender: "user",
        text,
        timestamp: new Date().toLocaleTimeString()
    };

    setChatMessages(prev => [
        ...prev,
        userMessage
    ]);

    try{

        if(!chatSessionId){

            throw new Error("No active dataset yet — upload a file or connect a database first");

        }

        // Ask backend AI
        const response = await sendChatMessage(
            chatSessionId,
            text
        );

        const aiMessage = {

            id: Date.now()+1,

            sender:"assistant",

            text:
                response.newMessage?.content ||
                response.answer ||
                response.response ||
                "No response",

            timestamp:
                new Date().toLocaleTimeString(),

            // Only attach a forecast card if the backend actually
            // sent one — ChatSection renders it automatically when
            // present, and just shows plain text otherwise.
            ...(response.forecastCard || response.chart
                ? { forecastCard: response.forecastCard || response.chart }
                : {}),

            // Same idea for tabular query results (e.g. "top selling
            // products") — turn the raw {label: value} dict/list from
            // dataQuery.data into rows ChatSection can render as a
            // real table + bar chart instead of prose.
            ...(buildDataTable(response.dataQuery)
                ? { dataTable: buildDataTable(response.dataQuery) }
                : {})

        };

        setChatMessages(prev=>[
            ...prev,
            aiMessage
        ]);

    }
    catch(error){

        setChatMessages(prev=>[
            ...prev,
            {

                id:Date.now()+2,

                sender:"assistant",

                text:
                `Unable to get AI response. (${error.message})`,

                timestamp:
                new Date().toLocaleTimeString()

            }
        ]);

        console.error(error);

    }

}




function handleNewChat(){


setChatMessages([

{

id:Date.now(),

sender:"assistant",

text:
"Hello! ForecastIQ AI is ready. Ask me about sales, revenue, inventory or forecasts.",

timestamp:
new Date().toLocaleTimeString()

}


]);


}




async function handleUploadSuccess(databaseInfo){

    try{

        const dashboard =
        await fetchDashboardSummary(
            databaseInfo.id
        );

        setDashboardData({
          metrics: dashboard.metrics || [],
          products: dashboard.products || [],
          insights: dashboard.insights || [],
          forecastData: dashboard.forecastData || [],
          bubbleData: dashboard.bubbleData || []
        });

        setDatabase({

            id:databaseInfo.id,

            name:databaseInfo.name,

            tables:[]

        });

        saveActiveDataset({ id: databaseInfo.id, name: databaseInfo.name, tables: [] });

        // A chat session is no longer created automatically on login
        // (see loadData), so it needs to happen here instead — right
        // after the user's first real action — or AI Chat would have
        // no session to send messages to at all.
        try {
            const session = await createChatSession(databaseInfo.id);
            setChatSessionId(session.chatSession?.id);
        } catch (sessionErr) {
            console.error("Failed to create chat session", sessionErr);
        }

        // Refresh the source list so the picker (if shown) knows
        // about this new file alongside any existing connection.
        fetchDatasets().then(setAvailableSources).catch(() => {});

    }
    catch(error){

        console.error(error);

    }

}


async function handleConnectDatabaseSuccess(databaseInfo){

    try{

        const dashboard =
        await fetchDashboardSummary(
            databaseInfo.id
        );

        setDashboardData({
          metrics: dashboard.metrics || [],
          products: dashboard.products || [],
          insights: dashboard.insights || [],
          forecastData: dashboard.forecastData || [],
          bubbleData: dashboard.bubbleData || []
        });

        setDatabase({

            id:databaseInfo.id,

            name:databaseInfo.name,

            tables:[]

        });

        saveActiveDataset({ id: databaseInfo.id, name: databaseInfo.name, tables: [] });

        try {
            const session = await createChatSession(databaseInfo.id);
            setChatSessionId(session.chatSession?.id);
        } catch (sessionErr) {
            console.error("Failed to create chat session", sessionErr);
        }

        setSourcePickerDismissed(false);

        fetchDatasets().then(setAvailableSources).catch(() => {});

    }
    catch(error){

        console.error(error);

    }

}


// Explicit source switch — used by the "multiple sources detected"
// picker. Datasets are never merged automatically; this just changes
// which single dataset is currently active.
async function handleSwitchSource(datasetId){

    try{

        const dashboard = await fetchDashboardSummary(datasetId);

        setDashboardData({
          metrics: dashboard.metrics || [],
          products: dashboard.products || [],
          insights: dashboard.insights || [],
          forecastData: dashboard.forecastData || [],
          bubbleData: dashboard.bubbleData || []
        });

        const chosen = availableSources.find(d => d.id === datasetId);

        setDatabase({
            id: datasetId,
            name: chosen?.name || "Dataset",
            tables: []
        });

        saveActiveDataset({ id: datasetId, name: chosen?.name || "Dataset", tables: [] });

        // Chat should be grounded in whichever source is now active.
        try {
            const session = await createChatSession(datasetId);
            setChatSessionId(session.chatSession?.id);
        } catch (sessionErr) {
            console.error("Failed to switch chat session", sessionErr);
        }

    }
    catch(error){

        console.error(error);

    }

}


async function handleRefreshData() {

    if (!database?.id) return;

    try {

        const dashboard = await fetchDashboardSummary(database.id);

        setDashboardData({
            metrics: dashboard.metrics || [],
            products: dashboard.products || [],
            insights: dashboard.insights || [],
            forecastData: dashboard.forecastData || [],
            bubbleData: dashboard.bubbleData || []
        });

    } catch (error) {

        console.error("Refresh failed", error);

    }

}


function handleDeleteConnection() {

    // The actual DELETE call already happened in Sidebar — this just
    // clears the now-stale local state so the UI reflects it.
    setDatabase(null);

    clearActiveDataset();

    setDashboardData({
        metrics: [],
        products: [],
        insights: [],
        forecastData: [],
        bubbleData: []
    });

}



// ================================
// MODAL ACTIONS
// ================================


function handleInsight(insight){

setSelectedInsight(
insight
);

setActiveModal(
"explain-insight"
);

}





function handleGenerateForecast(product) {

    setActiveTab("chat");

    handleSendMessage(
        `Generate a demand forecast for "${product.name}" based on its recent sales trend.`
    );

}


async function handleAskAIAboutForecast(forecastSessionId, title) {

    if (!forecastSessionId) return;

    try {

        const session = await createForecastChatSession(
            forecastSessionId,
            title || "Forecast Analysis Chat"
        );

        const newSessionId = session.chatSession?.id;

        if (!newSessionId) {
            throw new Error("Forecast chat session was created but returned no id");
        }

        // Backend messages are {role, content, timestamp} — convert to
        // the {id, sender, text, timestamp} shape ChatSection expects.
        const seedMessages = (session.chatSession.messages || []).map((m, idx) => ({
            id: Date.now() + idx,
            sender: m.role === "user" ? "user" : "assistant",
            text: m.content,
            timestamp: new Date(m.timestamp).toLocaleTimeString()
        }));

        setChatSessionId(newSessionId);
        setChatMessages(seedMessages.length
            ? seedMessages
            : [{
                id: Date.now(),
                sender: "assistant",
                text: `Ready — ask me anything about this forecast ("${title || 'Forecast'}").`,
                timestamp: new Date().toLocaleTimeString()
            }]
        );
        setActiveTab("chat");

    } catch (err) {
        console.error("Failed to start forecast chat", err);
    }

}


function handleChatAction(action, forecastCard) {

    switch (action) {

        case "export":
            handleExport(forecastCard?.title || "Forecast Report");
            break;

        case "explain":
            setSelectedInsight({
                title: forecastCard?.title || "AI Insight",
                description: forecastCard
                    ? `${forecastCard.title}: ${forecastCard.value} (${forecastCard.change})`
                    : "No additional detail available."
            });
            setActiveModal("explain-insight");
            break;

        case "chart":
        case "forecast":
        default:
            // Send them to the dashboard where the real chart lives.
            setActiveTab("dashboard");
            break;

    }

}


function handleExport(title){

setExportReportTitle(
title
);

setActiveModal(
"export"
);

}







if(!user){

return (

<Auth

onLoginSuccess={
handleLoginSuccess
}

/>

);

}


if (loading) {
    return (
        <div className="min-h-screen flex items-center justify-center">
            <h2 className="text-xl font-semibold">
                Loading Dashboard...
            </h2>
        </div>
    );
}

if (error) {
    return (
        <div className="min-h-screen flex items-center justify-center text-red-500">
            {error}
        </div>
    );
}




return (

<div
className="
min-h-screen
flex
bg-white
dark:bg-slate-950
text-slate-800
dark:text-white
"
>



<Sidebar

activeTab={activeTab}

setActiveTab={setActiveTab}

database={database}

user={user}

onLogout={handleLogout}

onNewChat={handleNewChat}

isOpen={isSidebarOpen}

setIsOpen={setIsSidebarOpen}

onConnectDB={()=>
setActiveModal("connect-db")
}

onUploadFile={()=>
setActiveModal("upload-file")
}

onRefreshData={handleRefreshData}

onDeleteConnection={handleDeleteConnection}

/>







<div
className="
flex-1
flex
flex-col
min-w-0
lg:pl-16
transition-all
duration-200
"
>



<Header


user={user}

onLogout={handleLogout}

onSidebarToggle={()=>
setIsSidebarOpen(!isSidebarOpen)
}


/>






<main
className="
p-6
max-w-7xl
w-full
mx-auto
"
>

{
availableSources.length > 1 &&
!sourcePickerDismissed &&
new Set(availableSources.map(d => {
    const t = (d.source_type || d.type || "").toUpperCase();
    return (t === "MYSQL" || t === "DATABASE") ? "db" : "file";
})).size > 1 &&
(
    <div className="mb-4 p-4 rounded-2xl border border-amber-300/40 bg-amber-50 dark:bg-amber-950/20 flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-amber-800 dark:text-amber-300">
                ⚠ Multiple data sources detected
            </p>
            <p className="text-[11px] text-amber-700/80 dark:text-amber-400/70 mt-0.5">
                Choose which one powers your Dashboard, Forecasts, and AI Chat. Sources are never combined automatically.
            </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
            {availableSources.map(d => (
                <button
                    key={d.id}
                    onClick={() => handleSwitchSource(d.id)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
                        database?.id === d.id
                            ? "bg-amber-500 text-white border-amber-500"
                            : "bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300 border-amber-300/60 hover:border-amber-500"
                    }`}
                >
                    {database?.id === d.id ? "● " : ""}{d.name}
                </button>
            ))}
            <button
                onClick={() => setSourcePickerDismissed(true)}
                className="px-2 py-1.5 text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:text-amber-800"
            >
                Dismiss
            </button>
        </div>
    </div>
)
}



{/* All four views below stay mounted permanently once first
    visited, and are just shown/hidden with CSS instead of being
    conditionally mounted in JSX. Conditionally mounting them (the
    previous approach) fully destroyed each component's internal
    state — e.g. a generated Forecast result, Analytics data, chat
    scroll position — every single time you navigated away and back,
    since React unmounts a component the moment its condition goes
    false and creates a brand new instance when it becomes true
    again. */}

<div style={{ display: activeTab === "dashboard" ? "block" : "none" }}>
    <Dashboard
        metrics={dashboardData.metrics}
        products={dashboardData.products}
        insights={dashboardData.insights}
        forecastData={dashboardData.forecastData}
        bubbleData={dashboardData.bubbleData}
        forecastTitle="Sales Forecast"
        onSelectInsight={handleInsight}
        onSelectExport={handleExport}
        onConnectDB={() => setActiveModal("connect-db")}
        onUploadFile={() => setActiveModal("upload-file")}
        onViewAllProducts={() => setActiveTab("reports")}
        onViewAllInsights={() => setActiveTab("history")}
        onGenerateForecast={handleGenerateForecast}
    />
</div>


<div style={{ display: activeTab === "chat" ? "block" : "none" }}>
    <ChatSection

    chatMessages={chatMessages}

    onSendMessage={handleSendMessage}

    onSelectAction={handleChatAction}


    />
</div>


<div style={{
    display: [
        "forecasts",
        "analytics",
        "history",
        "reports",
        "settings"
    ].includes(activeTab) ? "block" : "none"
}}>
    <TabsAuxiliary


    activeTab={activeTab}

    database={database}

    onSelectExport={handleExport}

    onUpdateDatabase={
    setDatabase
    }

    onAskAIAboutForecast={handleAskAIAboutForecast}

    onGoToForecasts={() => setActiveTab("forecasts")}

    user={user}

    darkMode={darkMode}

    setDarkMode={setDarkMode}


    />
</div>


</main>



</div>








<ChangeDatabaseModal

isOpen={
activeModal==="connect-db"
}

onClose={()=>
setActiveModal(null)
}

onConnectSuccess={handleConnectDatabaseSuccess}


/>






<UploadFileModal

isOpen={
activeModal==="upload-file"
}

onClose={()=>
setActiveModal(null)
}

onUploadSuccess={
handleUploadSuccess
}

/>





<ExportReportModal


isOpen={
activeModal==="export"
}


onClose={()=>
setActiveModal(null)
}


reportTitle={
exportReportTitle
}


/>






<ExplainInsightModal


isOpen={
activeModal==="explain-insight"
}


onClose={()=>
setActiveModal(null)
}


insightTitle={
selectedInsight?.title
}


insightDesc={
selectedInsight?.description
}


/>






<FloatingAIBot database={database}/>





</div>


);


}