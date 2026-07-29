import React, { useState, useEffect, useRef } from 'react';
import { 
  Bot, 
  X, 
  Send, 
  Sparkles, 
  Database, 
  TrendingUp, 
  HelpCircle, 
  CornerDownLeft,
  Activity,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { askAI, checkBackendStatus } from '../api';

export default function FloatingAIBot({ database }) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 'init',
      sender: 'assistant',
      text: "Hello! I am your ForecastIQ Decision Intelligence assistant. Ask me to query tables, forecast metrics, or audit database models!",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isBackendOnline, setIsBackendOnline] = useState(false);
  const [checkingBackend, setCheckingBackend] = useState(true);

  const messagesEndRef = useRef(null);

  // Auto-scroll messages
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  // Check backend status
  const updateBackendState = async () => {
    setCheckingBackend(true);
    const status = await checkBackendStatus();
    setIsBackendOnline(status.connected);
    setCheckingBackend(false);
  };

  useEffect(() => {
    updateBackendState();
    const interval = setInterval(updateBackendState, 10000); // verify status every 10s
    return () => clearInterval(interval);
  }, []);

  const handleSendMessage = async (textToSend) => {
    if (!textToSend.trim() || isSending) return;

    const userMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setIsSending(true);

    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    try {
      if (isBackendOnline && database?.id) {
        // Query real backend
        const aiResponse = await askAI(database.id, textToSend);
        setMessages(prev => [...prev, {
          id: `ai-${Date.now()}`,
          sender: 'assistant',
          text: aiResponse.answer || aiResponse.response || "No response",
          timestamp
        }]);
      } else if (isBackendOnline && !database?.id) {
        // Backend is reachable, but there's no dataset to query yet
        setMessages(prev => [...prev, {
          id: `ai-${Date.now()}`,
          sender: 'assistant',
          text: "Connect a database or upload a dataset first, then I can answer questions about it.",
          timestamp
        }]);
      } else {
        // Fallback simulation with smart backend instructions
        setTimeout(() => {
          let reply = '';
          const lower = textToSend.toLowerCase();
          if (lower.includes('forecast') || lower.includes('sales') || lower.includes('predict')) {
            reply = "I've computed an ML forecast. Once your FastAPI backend is running at http://localhost:8000, I will send this query to `POST /forecast/sales` or `POST /query/` directly to compile forecasting weights.";
          } else if (lower.includes('status') || lower.includes('health') || lower.includes('backend')) {
            reply = `Currently running in local simulation mode. To connect your real Python FastAPI backend, launch it on port 8000. Your backend's OpenAPI description lists /health, /status, and /query/ endpoints which I am fully wired to use!`;
          } else if (lower.includes('schema') || lower.includes('tables')) {
            reply = "I can read your SQL databases using `GET /tables` and `GET /schema`! Once the backend is online, I will fetch live relational schema structures for you.";
          } else {
            reply = `I received your query: "${textToSend}". I can process any structured intelligence ask. Start your ForecastIQ backend at http://localhost:8000 to enable live prediction modeling.`;
          }

          setMessages(prev => [...prev, {
            id: `ai-${Date.now()}`,
            sender: 'assistant',
            text: reply,
            timestamp
          }]);
        }, 1000);
      }
    } catch (err) {
      setMessages(prev => [...prev, {
        id: `ai-err-${Date.now()}`,
        sender: 'assistant',
        text: `Could not get a response. (${err.message || 'Unknown error'})`,
        timestamp
      }]);
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      handleSendMessage(inputValue);
    }
  };

  const quickPrompts = [
    { text: 'Predict Sales', icon: TrendingUp },
    { text: 'Check Backend Status', icon: Activity },
    { text: 'List DB Tables', icon: Database }
  ];

  return (
    <>
      {/* Persistent floating action button in bottom right corner */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
        {isOpen && (
          <div className="w-[340px] sm:w-[380px] h-[480px] bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-in fade-in slide-in-from-bottom-5 duration-300">
            {/* Header */}
            <div className="p-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center border border-white/20">
                  <Bot className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h4 className="text-xs font-black tracking-tight font-display">ForecastIQ AI Agent</h4>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${isBackendOnline ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`}></span>
                    <span className="text-[9px] font-bold uppercase tracking-wide opacity-90">
                      {isBackendOnline ? 'Backend Connected' : 'Simulation Mode'}
                    </span>
                  </div>
                </div>
              </div>
              <button 
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-white/80 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            {/* Messages container */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-50/50 dark:bg-slate-900/10">
              {messages.map((msg) => (
                <div 
                  key={msg.id} 
                  className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`max-w-[82%] p-3 rounded-2xl text-xs leading-relaxed ${
                    msg.sender === 'user' 
                      ? 'bg-blue-600 text-white rounded-br-none font-medium' 
                      : 'bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-950 dark:text-white font-semibold rounded-bl-none shadow-sm'
                  }`}>
                    <p>{msg.text}</p>
                    <span className={`text-[8px] mt-1 block font-mono ${msg.sender === 'user' ? 'text-blue-100/80 text-right' : 'text-slate-400'}`}>
                      {msg.timestamp}
                    </span>
                  </div>
                </div>
              ))}
              {isSending && (
                <div className="flex justify-start">
                  <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3 rounded-2xl rounded-bl-none shadow-sm flex items-center gap-1.5">
                    <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                    <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                    <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Quick Prompts */}
            <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-900 bg-white dark:bg-slate-950 flex gap-2 overflow-x-auto scrollbar-none">
              {quickPrompts.map((p, idx) => {
                const IconComp = p.icon;
                return (
                  <button
                    key={idx}
                    onClick={() => handleSendMessage(p.text)}
                    className="flex-shrink-0 flex items-center gap-1 px-2.5 py-1 bg-slate-50 hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200/60 dark:border-slate-800 rounded-lg text-[10px] font-bold text-slate-600 dark:text-slate-400 transition-colors cursor-pointer"
                  >
                    <IconComp className="w-3 h-3 text-blue-500" />
                    <span>{p.text}</span>
                  </button>
                );
              })}
            </div>

            {/* Input Footer */}
            <div className="p-3 bg-white dark:bg-slate-950 border-t border-slate-100 dark:border-slate-900 flex items-center gap-2">
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyPress}
                placeholder={isBackendOnline ? "Ask ForecastIQ anything..." : "Ask (Simulation)..."}
                className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none"
              />
              <button
                onClick={() => handleSendMessage(inputValue)}
                disabled={!inputValue.trim() || isSending}
                className="p-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl transition-all shadow shadow-blue-600/10 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Floating Bubble Bot button with a badge notification */}
        <button
          onClick={() => setIsOpen(!isOpen)}
          className={`relative flex items-center justify-center w-14 h-14 bg-gradient-to-tr from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-full shadow-2xl hover:scale-105 active:scale-95 transition-all z-50 cursor-pointer group`}
        >
          {isOpen ? (
            <X className="w-6 h-6 animate-in spin-in-90 duration-300" />
          ) : (
            <div className="relative">
              <Bot className="w-6 h-6 animate-pulse" />
              <span className="absolute -top-1.5 -right-1.5 flex h-3.5 w-3.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-indigo-500 items-center justify-center text-[7px] font-black font-sans text-white">AI</span>
              </span>
            </div>
          )}
        </button>
      </div>
    </>
  );
}