import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import {
  MessageSquare, Send, Bot, User, X,
  ShieldCheck, Compass, AlertTriangle, Wind, Database, Info, SlidersHorizontal
} from 'lucide-react';

const SUGGESTED_PROMPTS = [
  { text: 'What if a severe cyclone hits Paradip during transit?', icon: Wind },
  { text: "Why can't a Capesize bulk carrier call directly at Haldia?", icon: AlertTriangle },
  { text: 'Should we secure tonnage or wait right now for Australian coal?', icon: Compass },
  { text: 'How does the multi-criteria shipment optimization engine work?', icon: SlidersHorizontal },
  { text: 'Explain the Sagar-Sandheads STS lightering protocol for PSUs.', icon: ShieldCheck },
  { text: 'How does the leak-free 30-day ensemble forecast prevent data leakage?', icon: Database },
];

export default function ChatbotModal({
  apiBase, isOpen, onClose, embedded = false, currentContext = {}
}) {
  const [messages, setMessages] = useState([
    {
      sender: 'bot',
      title: 'FreightWise Operations Decision Assistant',
      text: (
        'Welcome! I am the **Maritime Operations Assistant** for dry bulk logistics and procurement into East Coast India.\n\n' +
        '**System Capabilities (Rule-Based Expert Knowledge Base):**\n' +
        '• **Severe Weather & Cyclones**: Bay of Bengal emergency diversions & demurrage avoidance economics.\n' +
        '• **Physical Port Constraints**: Draft ceilings, LOA limits, and river lock navigation (Paradip, Haldia, Gangavaram, Visakhapatnam).\n' +
        '• **Naval Architecture Sizing**: Capesize vs Panamax vs Supramax feasibility and multi-voyage allocations.\n' +
        '• **Chartering Decision Logic**: Commercial market entry rules (Spot vs Time Charter vs COA).\n' +
        '• **Optimization Model**: Multi-criteria trade-offs balancing landed cost, transit time, and berth queuing.\n\n' +
        '*Click any suggested topic below or type your operational inquiry!*'
      ),
      tag: 'Verified Rule-Based System',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const handleSend = async (queryText) => {
    const textToSend = queryText || inputText.trim();
    if (!textToSend || loading) return;

    const userMsg = {
      sender: 'user',
      text: textToSend,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!queryText) setInputText('');
    setLoading(true);

    try {
      const res = await axios.post(`${apiBase}/api/chat`, {
        message: textToSend,
        context: currentContext
      });

      const botMsg = {
        sender: 'bot',
        title: res.data.title,
        text: res.data.content,
        tag: res.data.tag || 'Expert Knowledge',
        summary: res.data.summary,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      console.warn('Using client-side fallback rule-based response:', err);
      const lower = textToSend.toLowerCase();
      let fallbackTitle = 'Maritime Advisor Response';
      let fallbackContent = 'Analyzing your inquiry regarding East Coast India maritime logistics.';
      let fallbackTag = 'Rule-Based Knowledge';

      if (lower.includes('cyclone') || lower.includes('disaster') || lower.includes('storm')) {
        fallbackTitle = 'Bay of Bengal Cyclone Emergency Protocol';
        fallbackTag = 'Disaster Response';
        fallbackContent = (
          '**Contingency Protocol:**\n'
          + '1. **Emergency Reroute**: Inbound vessels to Paradip/Dhamra are diverted south of 18°N to Gangavaram natural deepwater basin.\n'
          + '2. **Demurrage Avoidance**: 6-day shutdown at $28,000/day costs $168,000. Detour fuel costs only ~$11,000, saving **+$157,000 net**!\n'
          + '3. **Legal Notice**: Declare Force Majeure under BIMCO/GENCON Clause 33.'
        );
      } else if (lower.includes('haldia') || lower.includes('lightering') || lower.includes('sagar')) {
        fallbackTitle = 'Haldia Draft Restriction & Sagar-Sandheads Lightering';
        fallbackTag = 'Port Feasibility';
        fallbackContent = (
          '**Haldia Port (Max Draft: 9.5m):**\n'
          + '• Capesize (12.5m) and Panamax (11.0m) cannot dock directly without catastrophic grounding.\n'
          + '• **Sagar-Sandheads STS Protocol**: Mother vessel discharges 40,000 MT at deepwater anchorage (15.0m) onto river barges, reducing draft to 8.8m for safe lock dock entry!'
        );
      }

      setMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          title: fallbackTitle,
          text: fallbackContent,
          tag: fallbackTag,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen && !embedded) return null;

  return (
    <div
      className={
        embedded
          ? 'w-full h-full flex flex-col bg-[#131722] border border-hairline rounded-xl overflow-hidden'
          : 'fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-sm'
      }
    >
      <div
        className={
          embedded
            ? 'flex-1 flex flex-col h-full overflow-hidden'
            : 'bg-[#131722] border border-hairline rounded-xl w-full max-w-2xl h-[85vh] max-h-[700px] flex flex-col shadow-2xl overflow-hidden animate-rise'
        }
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-[#090b10] border-b border-hairline">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#1b212f] border border-hairline flex items-center justify-center">
              <Bot size={18} className="text-sky-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-semibold text-frost uppercase tracking-wider font-mono">
                  Maritime Operations Assistant
                </h3>
                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#1b212f] text-mist border border-hairline">
                  Rule-Based Engine
                </span>
              </div>
              <p className="text-[10px] text-mist font-sans">Domain-Specific Knowledge &amp; Constraint Logic</p>
            </div>
          </div>

          {!embedded && (
            <button
              onClick={onClose}
              className="text-mist hover:text-frost p-1 rounded-lg transition-colors"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Transparent Attribution Banner */}
        <div className="px-4 py-1.5 bg-sky-500/5 border-b border-hairline text-[10px] text-sky-300 font-mono flex items-center gap-1.5">
          <Info size={11} className="text-sky-400 shrink-0" />
          <span>Transparent architecture: Deterministic maritime rule engine, not a generative black-box model.</span>
        </div>

        {/* Message Thread */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs font-sans">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex gap-2.5 ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {m.sender === 'bot' && (
                <div className="w-7 h-7 rounded-lg bg-[#1b212f] border border-hairline flex items-center justify-center shrink-0 mt-0.5">
                  <Bot size={14} className="text-sky-400" />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-xl p-3.5 space-y-1.5 ${
                  m.sender === 'user'
                    ? 'bg-[#1b212f] text-frost font-medium rounded-tr-none border border-hairline'
                    : 'bg-[#0d1117] border border-hairline text-frost rounded-tl-none'
                }`}
              >
                {m.title && (
                  <div className="flex items-center justify-between gap-2 border-b border-hairline pb-1 mb-1 font-mono text-[11px]">
                    <span className="font-medium text-sky-300">{m.title}</span>
                    {m.tag && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#1b212f] border border-hairline text-mist">
                        {m.tag}
                      </span>
                    )}
                  </div>
                )}

                <div className="whitespace-pre-wrap leading-relaxed text-[11.5px] text-frost/90">
                  {m.text}
                </div>

                <div className={`text-[9px] font-mono ${m.sender === 'user' ? 'text-mist' : 'text-mist/60'} text-right mt-1`}>
                  {m.time}
                </div>
              </div>

              {m.sender === 'user' && (
                <div className="w-7 h-7 rounded-lg bg-[#1b212f] border border-hairline flex items-center justify-center shrink-0 mt-0.5">
                  <User size={14} className="text-mist" />
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex gap-2.5 items-center text-mist text-xs font-mono">
              <Bot size={14} className="text-sky-400 animate-spin" />
              <span>Evaluating maritime rules &amp; port constraints…</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Quick Suggested Prompts */}
        <div className="px-4 py-2 border-t border-hairline bg-[#090b10]/80">
          <span className="text-[10px] uppercase font-mono text-mist font-medium block mb-1.5">
            Suggested Operational Queries:
          </span>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {SUGGESTED_PROMPTS.map((p, idx) => {
              const Icon = p.icon;
              return (
                <button
                  key={idx}
                  onClick={() => handleSend(p.text)}
                  className="px-2.5 py-1 rounded-lg bg-[#1b212f] hover:bg-[#232b3d] text-[10.5px] text-mist border border-hairline whitespace-nowrap transition-colors flex items-center gap-1.5 shrink-0"
                >
                  <Icon size={12} className="text-sky-400" />
                  <span>{p.text}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Input Bar */}
        <div className="p-3 bg-[#090b10] border-t border-hairline flex items-center gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Ask about draft constraints, cyclones, optimization, or chartering timing…"
            className="flex-1 bg-[#131722] border border-hairline rounded-lg px-3.5 py-2 text-xs text-frost placeholder-mist/50 focus:outline-none focus:border-sky-500/50 font-sans"
          />
          <button
            onClick={() => handleSend()}
            disabled={!inputText.trim() || loading}
            className="px-3.5 py-2 rounded-lg bg-[#eef0f5] text-[#090b10] hover:bg-white font-medium text-xs transition-colors disabled:opacity-30 flex items-center gap-1.5"
          >
            <Send size={13} />
            <span className="hidden sm:inline">Submit</span>
          </button>
        </div>
      </div>
    </div>
  );
}
