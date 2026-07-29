import React, { useState, useRef, useEffect } from 'react';
import { 
  Send, 
  Paperclip, 
  Sparkles, 
  User, 
  TrendingUp, 
  Bot, 
  Search,
  Maximize2,
  FileSpreadsheet,
  Download,
  AlertCircle,
  HelpCircle,
  CheckCircle2
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from 'recharts';
import { SUGGESTED_PROMPTS } from '../data';

export default function ChatSection({
  chatMessages,
  onSendMessage,
  onSelectAction
}) {
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [fileAttached, setFileAttached] = useState(null);
  const scrollRef = useRef(null);

  // Scroll to bottom whenever messages are added
  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, isTyping]);

  const handleSend = async (textToSend) => {
    const text = textToSend || inputText;
    if (!text.trim() && !fileAttached) return;

    setInputText('');
    setFileAttached(null);
    setIsTyping(true);

    try {
      // onSendMessage (from the parent) sends the message to the
      // backend and appends both the user message and the AI reply
      // to chatMessages once it resolves.
      await onSendMessage(text);
    } finally {
      setIsTyping(false);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setFileAttached(file.name);
    }
  };

  return (
    <div id="ai-chat-section" className="flex flex-col h-full bg-white dark:bg-slate-950 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 overflow-hidden shadow-sm">
      
      {/* Bot Identity Banner */}
      <div className="p-5 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/10">
        <div className="flex items-center gap-3.5">
          <div className="relative">
            <div className="flex items-center justify-center w-11 h-11 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400">
              <Bot className="w-6 h-6 animate-pulse" />
            </div>
            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-950" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">AI Analytics Assistant</h3>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">Powered by LLM + Machine Learning</p>
          </div>
        </div>
        
        {/* Connection health indicator */}
        <div className="flex items-center gap-2 px-3 py-1 bg-emerald-500/10 dark:bg-emerald-950/20 border border-emerald-500/10 rounded-full">
          <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></span>
          <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">Models Ready</span>
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 p-6 overflow-y-auto space-y-6">
        <div className="text-center max-w-sm mx-auto mb-8 space-y-2">
          <p className="text-xs font-semibold text-slate-400 dark:text-slate-500">
            You can ask questions about your data, get forecasts, detect trends and receive actionable insights.
          </p>
        </div>

        {/* Suggested Prompt Pills */}
        {chatMessages.length <= 1 && (
          <div className="space-y-3">
            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">Suggested Prompts</span>
            <div className="grid grid-cols-2 gap-2">
              {SUGGESTED_PROMPTS.map((prompt, idx) => (
                <button
                  key={idx}
                  id={`suggested-prompt-${idx}`}
                  onClick={() => handleSend(prompt)}
                  className="px-3.5 py-2.5 rounded-xl text-left border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/30 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:border-blue-500/40 hover:bg-blue-50/10 dark:hover:bg-blue-950/10 hover:text-blue-600 dark:hover:text-blue-400 transition-all text-ellipsis overflow-hidden whitespace-nowrap active:scale-98 cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Render Chat Timeline */}
        <div className="space-y-6">
          {chatMessages.map((msg) => {
            const isUser = msg.sender === 'user';
            return (
              <div 
                key={msg.id} 
                className={`flex gap-4 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {/* Assistant Avatar */}
                {!isUser && (
                  <div className="flex-shrink-0 w-8 h-8 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-600 dark:text-blue-400">
                    <Bot className="w-4.5 h-4.5" />
                  </div>
                )}

                <div className={`max-w-[85%] space-y-3 ${isUser ? 'order-1' : 'order-2'}`}>
                  {/* Bubble text */}
                  <div className={`p-4 rounded-2xl text-xs font-semibold leading-relaxed shadow-sm ${
                    isUser 
                      ? 'bg-blue-600 text-white rounded-tr-none' 
                      : 'bg-slate-50 dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800 text-slate-950 dark:text-white rounded-tl-none'
                  }`}>
                    {msg.text}
                  </div>

                  {/* Structured data table (e.g. "top selling products") — 
                      real rows + bars instead of the LLM re-typing the list */}
                  {msg.dataTable && (
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 shadow-sm animate-in slide-in-from-bottom-2 duration-250">
                      <div className="space-y-2">
                        {msg.dataTable.rows.map((row, idx) => {
                          const pct = msg.dataTable.maxValue > 0
                            ? Math.max((row.value / msg.dataTable.maxValue) * 100, 4)
                            : 0;
                          return (
                            <div key={idx} className="flex items-center gap-3">
                              <span className="w-5 flex-shrink-0 text-[10px] font-bold text-slate-400 text-right">
                                {idx + 1}
                              </span>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-baseline justify-between gap-2 mb-1">
                                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 truncate">
                                    {row.label}
                                  </span>
                                  <span className="text-[11px] font-mono font-bold text-blue-500 flex-shrink-0">
                                    {row.value.toLocaleString()}
                                  </span>
                                </div>
                                <div className="h-1.5 w-full bg-slate-200/60 dark:bg-slate-800 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-blue-500 rounded-full transition-all duration-500"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Dynamic Forecast/Trend Inner Card */}
                  {msg.forecastCard && (
                    <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 space-y-4 shadow-sm animate-in slide-in-from-bottom-2 duration-250">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">{msg.forecastCard.title}</span>
                          <div className="flex items-baseline gap-2 mt-1">
                            <h4 className="text-2xl font-extrabold font-mono text-slate-900 dark:text-white">
                              {msg.forecastCard.value}
                            </h4>
                            <span className="px-2 py-0.5 text-[10px] font-bold text-emerald-600 bg-emerald-500/10 border border-emerald-500/15 rounded-full">
                              ↑ {msg.forecastCard.change}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 block mt-0.5">Compared to current month</span>
                        </div>

                        {/* Interactive trigger link */}
                        <button 
                          onClick={() => onSelectAction('chart', msg.forecastCard)}
                          className="p-1.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-blue-500 rounded-xl text-slate-500 hover:text-blue-500 transition-colors"
                          title="Maximize Chart"
                        >
                          <Maximize2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Sparkline chart within the card */}
                      <div className="h-28 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={msg.forecastCard.dataPoints}>
                            <defs>
                              <linearGradient id="colorCard" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25}/>
                                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                              </linearGradient>
                            </defs>
                            <XAxis 
                              dataKey="name" 
                              stroke="#94a3b8" 
                              fontSize={9} 
                              tickLine={false} 
                              axisLine={false}
                            />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: '#0f172a',
                                border: '1px solid #1e293b',
                                borderRadius: '12px',
                                padding: '6px 10px',
                                color: '#f8fafc',
                                fontSize: '10px'
                              }}
                            />
                            <Area 
                              type="monotone" 
                              dataKey="value" 
                              stroke="#3b82f6" 
                              strokeWidth={2} 
                              fillOpacity={1} 
                              fill="url(#colorCard)" 
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>

                      {/* Action Triggers Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                        <button
                          onClick={() => onSelectAction('chart', msg.forecastCard)}
                          className="py-2 px-2.5 rounded-xl bg-white dark:bg-slate-950 hover:bg-blue-50/50 dark:hover:bg-blue-950/20 border border-slate-200 dark:border-slate-800 hover:border-blue-500/30 text-[10px] font-bold text-slate-600 dark:text-slate-400 hover:text-blue-500 dark:hover:text-blue-400 transition-all text-center"
                        >
                          View Chart
                        </button>
                        <button
                          onClick={() => onSelectAction('forecast', msg.forecastCard)}
                          className="py-2 px-2.5 rounded-xl bg-white dark:bg-slate-950 hover:bg-blue-50/50 dark:hover:bg-blue-950/20 border border-slate-200 dark:border-slate-800 hover:border-blue-500/30 text-[10px] font-bold text-slate-600 dark:text-slate-400 hover:text-blue-500 dark:hover:text-blue-400 transition-all text-center"
                        >
                          Detailed Forecast
                        </button>
                        <button
                          onClick={() => onSelectAction('export', msg.forecastCard)}
                          className="py-2 px-2.5 rounded-xl bg-white dark:bg-slate-950 hover:bg-blue-50/50 dark:hover:bg-blue-950/20 border border-slate-200 dark:border-slate-800 hover:border-blue-500/30 text-[10px] font-bold text-slate-600 dark:text-slate-400 hover:text-blue-500 dark:hover:text-blue-400 transition-all text-center"
                        >
                          Export Report
                        </button>
                        <button
                          onClick={() => onSelectAction('explain', msg.forecastCard)}
                          className="py-2 px-2.5 rounded-xl bg-white dark:bg-slate-950 hover:bg-blue-50/50 dark:hover:bg-blue-950/20 border border-slate-200 dark:border-slate-800 hover:border-blue-500/30 text-[10px] font-bold text-slate-600 dark:text-slate-400 hover:text-blue-500 dark:hover:text-blue-400 transition-all text-center"
                        >
                          Explain Insight
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Time badge */}
                  <span className={`text-[9px] text-slate-400 block font-semibold ${isUser ? 'text-right' : 'text-left'}`}>
                    {msg.timestamp}
                  </span>
                </div>

                {/* User Avatar */}
                {isUser && (
                  <div className="flex-shrink-0 w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })}

          {/* Assistant typing dots loader */}
          {isTyping && (
            <div className="flex gap-4 justify-start">
              <div className="flex-shrink-0 w-8 h-8 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-600 dark:text-blue-400">
                <Bot className="w-4.5 h-4.5 animate-pulse" />
              </div>
              <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 p-4 rounded-2xl rounded-tl-none text-xs flex items-center gap-1">
                <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce"></span>
                <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce delay-150"></span>
                <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce delay-300"></span>
              </div>
            </div>
          )}

          <div ref={scrollRef} />
        </div>
      </div>

      {/* File attach preview list */}
      {fileAttached && (
        <div className="px-5 py-2 border-t border-slate-100 dark:border-slate-800/60 bg-blue-500/5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-blue-500" />
            <span className="text-xs font-bold text-blue-900 dark:text-blue-300 truncate max-w-xs">{fileAttached}</span>
          </div>
          <button 
            onClick={() => setFileAttached(null)}
            className="text-[10px] font-bold text-rose-500 hover:underline"
          >
            Remove
          </button>
        </div>
      )}

      {/* Chat Form Footer */}
      <div className="p-4 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/10">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center gap-2.5"
        >
          {/* File input attachment */}
          <label className="p-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-200/50 dark:hover:bg-slate-800/50 cursor-pointer transition-all border border-slate-200/40 dark:border-slate-800/40 bg-white dark:bg-slate-950">
            <Paperclip className="w-4.5 h-4.5" />
            <input 
              type="file" 
              accept=".csv,.xlsx,.json" 
              onChange={handleFileUpload} 
              className="hidden" 
            />
          </label>

          <input
            type="text"
            placeholder="Ask anything about your data..."
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            className="flex-1 px-4 py-2.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-blue-500 rounded-2xl text-xs font-medium text-slate-800 dark:text-slate-100 outline-none placeholder-slate-400 dark:placeholder-slate-500 shadow-inner"
          />

          {/* Send Action */}
          <button
            type="submit"
            className="p-2.5 text-white bg-blue-600 hover:bg-blue-500 rounded-xl shadow-md shadow-blue-500/15 transition-all cursor-pointer hover:shadow-lg hover:shadow-blue-500/20 active:scale-95"
          >
            <Send className="w-4.5 h-4.5" />
          </button>
        </form>
      </div>

    </div>
  );
}