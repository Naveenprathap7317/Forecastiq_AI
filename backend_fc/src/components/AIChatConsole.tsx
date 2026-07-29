import { useState, useRef, useEffect, KeyboardEvent } from 'react';
import { Send, Sparkles, MessageSquare, Bot, User, RefreshCw } from 'lucide-react';

interface Message {
  id: string;
  sender: 'user' | 'ai';
  text: string;
}

interface AIChatConsoleProps {
  forecastResult: any;
}

export default function AIChatConsole({ forecastResult }: AIChatConsoleProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      sender: 'ai',
      text: `Hello! I am your AI Forecasting Assistant. I have analyzed the **${forecastResult.datasetName}** dataset. The optimal model **${forecastResult.bestModelName}** has been deployed. You can ask me custom questions about these prediction values, metric deviations, or strategic recommendations!`
    }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Suggestion chips
  const suggestions = [
    'When is the peak forecast expected?',
    'Explain why this model was selected.',
    'How should we adjust inventory stock?',
    'What is the margin of error (MAPE)?'
  ];

  // Auto scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleSend = async (textToSend: string) => {
    if (!textToSend.trim()) return;

    const userMsg: Message = {
      id: 'user-' + Date.now().toString(),
      sender: 'user',
      text: textToSend
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    try {
      const res = await fetch('/api/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          queryText: textToSend,
          forecastResult
        })
      });

      if (!res.ok) throw new Error('Query service error.');

      const data = await res.json();

      const aiMsg: Message = {
        id: 'ai-' + Date.now().toString(),
        sender: 'ai',
        text: data.answer || 'I am sorry, but I could not formulate an answer to that question.'
      };

      setMessages(prev => [...prev, aiMsg]);
    } catch (err) {
      const errorMsg: Message = {
        id: 'err-' + Date.now().toString(),
        sender: 'ai',
        text: 'I apologize, but I could not process your query at this moment. Please check your API configuration or network connections.'
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSend(input);
    }
  };

  return (
    <div id="ai-chat-console" className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 shadow-sm flex flex-col h-[520px]">
      
      {/* Header */}
      <div className="flex items-center space-x-2.5 border-b border-slate-800 pb-3 flex-shrink-0">
        <div className="p-2 bg-indigo-500/10 rounded-lg text-indigo-400 border border-indigo-500/20 shadow-inner">
          <MessageSquare className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-slate-100 uppercase tracking-wider flex items-center gap-1">
            <span>Conversational Forecast Analyst</span>
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
          </h3>
          <p className="text-xs text-slate-400">Query predictions, metrics, or request tailored scenarios.</p>
        </div>
      </div>

      {/* Messages Stream */}
      <div className="flex-grow overflow-y-auto space-y-4 pr-1.5 custom-scrollbar pb-2">
        {messages.map((m) => {
          const isAI = m.sender === 'ai';
          return (
            <div
              key={m.id}
              className={`flex items-start space-x-2.5 max-w-[85%] ${isAI ? 'mr-auto' : 'ml-auto flex-row-reverse space-x-reverse'}`}
            >
              {/* Avatar Icon */}
              <div className={`p-1.5 rounded-lg flex-shrink-0 border ${
                isAI ? 'bg-indigo-950/40 text-indigo-400 border-indigo-900/60' : 'bg-slate-800 text-slate-300 border-slate-700'
              }`}>
                {isAI ? <Bot className="w-4 h-4" /> : <User className="w-4 h-4" />}
              </div>

              {/* Speech Bubble */}
              <div className={`p-3 rounded-xl text-xs leading-relaxed border shadow-sm ${
                isAI 
                  ? 'bg-slate-950 border-slate-800/80 text-slate-200' 
                  : 'bg-indigo-600 border-indigo-500 text-white'
              }`}>
                {/* Check if contains markdown headers or lists for basic spacing formatting */}
                <p className="whitespace-pre-line font-sans">{m.text}</p>
              </div>
            </div>
          );
        })}

        {isTyping && (
          <div className="flex items-center space-x-2.5 mr-auto max-w-[80%]">
            <div className="p-1.5 rounded-lg bg-indigo-950/40 text-indigo-400 border border-indigo-900/60 flex-shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800/80 text-slate-400 text-xs flex items-center space-x-2 shadow-sm font-mono">
              <RefreshCw className="w-3 h-3 animate-spin text-indigo-400" />
              <span>Analyst is evaluating data...</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Suggestion Chips */}
      <div className="flex-shrink-0 space-y-1.5">
        <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest block">Suggested Queries</span>
        <div className="flex flex-wrap gap-2">
          {suggestions.map((text) => (
            <button
              key={text}
              onClick={() => !isTyping && handleSend(text)}
              disabled={isTyping}
              className={`px-2.5 py-1.5 bg-slate-950 border border-slate-800/80 rounded-lg text-[10px] text-slate-400 font-sans hover:text-indigo-400 hover:border-indigo-900 transition-all duration-200 cursor-pointer ${
                isTyping ? 'opacity-50 cursor-not-allowed' : ''
              }`}
            >
              {text}
            </button>
          ))}
        </div>
      </div>

      {/* Input controls */}
      <div className="flex items-center space-x-2 flex-shrink-0 pt-2 border-t border-slate-800">
        <input
          id="chat-input-field"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask a question about the forecast..."
          disabled={isTyping}
          className="flex-grow bg-slate-950 border border-slate-800 text-slate-200 text-xs rounded-xl p-3 focus:outline-none focus:border-indigo-500 font-sans"
        />
        <button
          id="send-chat-button"
          onClick={() => handleSend(input)}
          disabled={isTyping || !input.trim()}
          className={`p-3 rounded-xl flex items-center justify-center transition-all duration-200 cursor-pointer ${
            isTyping || !input.trim()
              ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
              : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm'
          }`}
        >
          <Send className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
