// src/components/RizzAIAssistant.jsx - Smart AI Assistant Component
import React, { useState, useRef, useEffect } from 'react';
import { 
  Bot, Send, X, Sparkles, TrendingUp, Award, MessageSquare,
  Lightbulb, Target, Zap, ChevronDown, RefreshCw, HelpCircle
} from 'lucide-react';

const RizzAIAssistant = ({ 
  currentUser, 
  appContext = {},
  onClose,
  initialMode = 'chat' // 'chat', 'analysis', 'suggestions'
}) => {
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      text: getWelcomeMessage(currentUser),
      isAI: true,
      timestamp: new Date()
    }
  ]);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [mode, setMode] = useState(initialMode);
  const [showQuickActions, setShowQuickActions] = useState(true);
  
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const sendMessage = async (text = input, type = 'assistant') => {
    if (!text.trim() && type === 'assistant') return;

    const userMessage = {
      id: Date.now(),
      text: text.trim(),
      isAI: false,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsThinking(true);
    setShowQuickActions(false);

    try {
      // Build comprehensive app context
      const fullContext = {
        ...appContext,
        currentUser,
        recentScores: appContext.recentScores || [],
        leaderboardPosition: appContext.leaderboardPosition,
        totalUsers: appContext.totalUsers,
        weaknesses: appContext.weaknesses || [],
        strengths: appContext.strengths || [],
        hasRecentAnalysis: appContext.lastAnalysis ? 
          (Date.now() - appContext.lastAnalysis) < 24 * 60 * 60 * 1000 : false
      };

      const response = await fetch(import.meta.env.VITE_API_URL || '/api/groq', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser?.uid || 'anonymous',
          'x-app-context': JSON.stringify(fullContext)
        },
        body: JSON.stringify({
          messages: [
            ...messages.slice(-6).map(m => ({
              role: m.isAI ? 'assistant' : 'user',
              content: m.text
            })),
            { role: 'user', content: text.trim() }
          ],
          type,
          userProfile: currentUser,
          appContext: fullContext
        })
      });

      if (!response.ok) {
        throw new Error('AI request failed');
      }

      const data = await response.json();

      const aiMessage = {
        id: Date.now() + 1,
        text: data.message,
        isAI: true,
        timestamp: new Date(),
        suggestions: data.suggestions,
        contextualActions: data.contextual_actions,
        improvementTips: data.improvement_tips,
        insights: data.insights
      };

      setMessages(prev => [...prev, aiMessage]);

    } catch (error) {
      console.error('AI Error:', error);
      
      const errorMessage = {
        id: Date.now() + 1,
        text: "Oops! My brain glitched for a sec. Mind trying that again? 🤖",
        isAI: true,
        timestamp: new Date(),
        isError: true
      };

      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsThinking(false);
    }
  };

  const handleQuickAction = (action) => {
    switch (action) {
      case 'analyze_me':
        sendMessage("Can you analyze my current rizz game?", 'suggestions');
        break;
      case 'improve':
        sendMessage("What should I focus on to improve?", 'suggestions');
        break;
      case 'leaderboard':
        sendMessage("How am I doing on the leaderboard?", 'leaderboard_analysis');
        break;
      case 'tips':
        sendMessage("Give me some quick tips", 'assistant');
        break;
      default:
        sendMessage(action, 'assistant');
    }
  };

  const quickActions = [
    { id: 'analyze_me', label: 'Analyze my game', icon: Target },
    { id: 'improve', label: 'How to improve?', icon: TrendingUp },
    { id: 'leaderboard', label: 'Leaderboard status', icon: Award },
    { id: 'tips', label: 'Quick tips', icon: Lightbulb }
  ];

  return (
    <div className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-lg flex items-center justify-center p-4">
      <div className="w-full max-w-2xl h-[600px] bg-gradient-to-br from-purple-900/90 via-pink-900/90 to-blue-900/90 backdrop-blur-2xl rounded-3xl border-2 border-white/20 shadow-2xl flex flex-col">
        
        {/* Header */}
        <div className="p-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <Bot className="w-8 h-8 text-yellow-400" />
              <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-green-400 rounded-full border-2 border-black animate-pulse"></div>
            </div>
            <div>
              <h2 className="font-black text-white text-lg flex items-center gap-2">
                Rizz AI Assistant
                <Sparkles className="w-4 h-4 text-yellow-400" />
              </h2>
              <p className="text-xs text-gray-400">Your personal wingman 24/7</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="bg-white/10 hover:bg-white/20 p-2 rounded-lg transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Stats Banner */}
        {currentUser && (
          <div className="px-4 py-2 bg-black/20 border-b border-white/10">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-4">
                <span className="text-gray-400">
                  Score: <span className="text-pink-400 font-bold">{currentUser.rizzScore?.toFixed(1) || 'N/A'}</span>
                </span>
                <span className="text-gray-400">
                  Rank: <span className="text-purple-400 font-bold">{currentUser.rank || 'Unranked'}</span>
                </span>
                {currentUser.loginStreak > 1 && (
                  <span className="text-orange-400">
                    🔥 {currentUser.loginStreak} day streak
                  </span>
                )}
              </div>
              <button
                onClick={() => handleQuickAction('analyze_me')}
                className="text-yellow-400 hover:text-yellow-300 transition-all flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" />
                Analyze
              </button>
            </div>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
          {messages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.isAI ? 'justify-start' : 'justify-end'} animate-slide-in`}>
              <div className={`max-w-[80%] ${msg.isAI ? '' : 'ml-auto'}`}>
                {msg.isAI && (
                  <div className="flex items-center gap-2 mb-1">
                    <Bot className="w-4 h-4 text-yellow-400" />
                    <span className="text-xs text-yellow-400 font-bold">Rizz AI</span>
                  </div>
                )}
                
                <div className={`
                  rounded-2xl px-4 py-3 
                  ${msg.isAI 
                    ? msg.isError 
                      ? 'bg-red-500/20 border border-red-500/50' 
                      : 'bg-white/10 backdrop-blur-lg border border-white/20' 
                    : 'bg-gradient-to-r from-pink-500 to-purple-600'
                  }
                  ${!msg.isAI ? 'rounded-br-sm' : 'rounded-bl-sm'}
                `}>
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                  
                  {/* Suggestions */}
                  {msg.suggestions && msg.suggestions.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-white/10 space-y-2">
                      <p className="text-xs font-bold text-yellow-400 flex items-center gap-1">
                        <Lightbulb className="w-3 h-3" />
                        Quick suggestions:
                      </p>
                      {msg.suggestions.map((suggestion, i) => (
                        <button
                          key={i}
                          onClick={() => handleQuickAction(suggestion)}
                          className="block w-full text-left text-xs bg-white/5 hover:bg-white/10 p-2 rounded-lg transition-all"
                        >
                          → {suggestion}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Improvement Tips */}
                  {msg.improvementTips && msg.improvementTips.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-white/10 space-y-1">
                      <p className="text-xs font-bold text-green-400">💪 Focus areas:</p>
                      {msg.improvementTips.map((tip, i) => (
                        <p key={i} className="text-xs text-gray-300">• {tip}</p>
                      ))}
                    </div>
                  )}

                  {/* Insights */}
                  {msg.insights && (
                    <div className="mt-3 pt-3 border-t border-white/10">
                      <p className="text-xs font-bold text-blue-400 mb-2">📊 Insights:</p>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        {Object.entries(msg.insights).map(([key, value]) => (
                          <div key={key} className="bg-black/20 p-2 rounded">
                            <p className="text-gray-400 capitalize">{key.replace(/_/g, ' ')}</p>
                            <p className="text-white font-bold">{value}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {!msg.isAI && (
                  <div className="text-xs text-gray-500 mt-1 text-right">
                    {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                )}
              </div>
            </div>
          ))}

          {isThinking && (
            <div className="flex justify-start animate-slide-in">
              <div className="flex items-center gap-2 bg-white/10 backdrop-blur-lg border border-white/20 rounded-2xl px-4 py-3 rounded-bl-sm">
                <div className="flex gap-1">
                  <div className="w-2 h-2 bg-yellow-400 rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-yellow-400 rounded-full animate-bounce" style={{animationDelay: '0.1s'}}></div>
                  <div className="w-2 h-2 bg-yellow-400 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                </div>
                <span className="text-xs text-gray-400">AI is thinking...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Quick Actions */}
        {showQuickActions && messages.length <= 2 && (
          <div className="px-4 py-3 border-t border-white/10 bg-black/20">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-bold text-gray-400">Quick actions:</p>
              <button
                onClick={() => setShowQuickActions(false)}
                className="text-gray-500 hover:text-gray-400"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {quickActions.map(action => {
                const Icon = action.icon;
                return (
                  <button
                    key={action.id}
                    onClick={() => handleQuickAction(action.id)}
                    className="flex items-center gap-2 bg-white/5 hover:bg-white/10 p-2 rounded-lg transition-all text-sm"
                  >
                    <Icon className="w-4 h-4 text-yellow-400" />
                    <span className="text-gray-300">{action.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Input */}
        <div className="p-4 border-t border-white/10 bg-black/20">
          <div className="flex gap-2">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={(e) => {
                if (e.key === 'Enter' && !isThinking) {
                  sendMessage();
                }
              }}
              placeholder="Ask me anything... 💬"
              disabled={isThinking}
              className="flex-1 bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-pink-500 disabled:opacity-50"
            />
            <button
              onClick={() => sendMessage()}
              disabled={isThinking || !input.trim()}
              className="bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed p-3 rounded-xl transition-all transform hover:scale-105 active:scale-95"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
          <p className="text-xs text-gray-500 mt-2 text-center">
            Powered by Groq AI • Always here to help you level up 🚀
          </p>
        </div>
      </div>

      <style jsx>{`
        @keyframes slide-in {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-slide-in {
          animation: slide-in 0.3s ease-out;
        }
      `}</style>
    </div>
  );
};

// Helper function for welcome message
function getWelcomeMessage(user) {
  if (!user) {
    return "Yo! I'm Rizz AI, your personal wingman! Ready to level up your game? 🔥";
  }

  const score = user.rizzScore || 0;
  const name = user.username || 'friend';

  if (score >= 95) {
    return `Yooo ${name}! Legend status! 👑 What can I help you with today?`;
  } else if (score >= 85) {
    return `Hey ${name}! You're killing it at ${score.toFixed(1)}! 🔥 How can I help you hit that next level?`;
  } else if (score >= 75) {
    return `What's good ${name}! Solid ${score.toFixed(1)} score! 💪 Ready to level up even more?`;
  } else if (score > 0) {
    return `Hey ${name}! Let's work on boosting that ${score.toFixed(1)} score! I got you! 🚀`;
  }
  
  return `Welcome ${name}! Let's find out your vibe and start leveling up! Ready? 😎`;
}

export default RizzAIAssistant;