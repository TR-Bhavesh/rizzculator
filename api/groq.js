// api/groq.js - ENHANCED Rizz AI with Full App Context (CommonJS)
const Groq = require('groq-sdk');

// Initialize Groq client
const getGroqClient = () => {
  if (!process.env.GROQ_API_KEY) {
    throw new Error('GROQ_API_KEY not configured');
  }
  return new Groq({
    apiKey: process.env.GROQ_API_KEY,
  });
};

// Rate limiting
const rateLimitMap = new Map();
const RATE_LIMIT = 30; // Increased for better UX
const RATE_WINDOW = 60000;

function checkRateLimit(userId) {
  const now = Date.now();
  const userRequests = rateLimitMap.get(userId) || [];
  const recentRequests = userRequests.filter(time => now - time < RATE_WINDOW);
  
  if (recentRequests.length >= RATE_LIMIT) {
    return false;
  }
  
  recentRequests.push(now);
  rateLimitMap.set(userId, recentRequests);
  return true;
}

// CORS headers
const setCorsHeaders = (res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-user-id, x-app-context');
};

module.exports = async function handler(req, res) {
  setCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { 
      messages, 
      type = 'chat', 
      userProfile,
      appContext = {} // NEW: Full app context
    } = req.body;
    
    const userId = req.headers['x-user-id'] || 'anonymous';

    // Validate API key
    if (!process.env.GROQ_API_KEY) {
      return res.status(500).json({ 
        error: 'AI service not configured. Add GROQ_API_KEY to environment variables.' 
      });
    }

    // Rate limiting
    if (!checkRateLimit(userId)) {
      return res.status(429).json({ 
        error: 'Whoa slow down there champ! 😅 Too many requests. Try again in a sec.' 
      });
    }

    // Validate input
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Invalid messages format' });
    }

    const groq = getGroqClient();
    let response;
    
    switch (type) {
      case 'assistant':
        response = await handleSmartAssistant(groq, messages, userProfile, appContext);
        break;
        
      case 'selfie':
      case 'screenshot':
        response = await handleImageAnalysis(groq, messages, userProfile, appContext);
        break;
      
      case 'linkedin':
      case 'instagram':
      case 'dating':
        response = await handleTextAnalysis(groq, messages, type, userProfile, appContext);
        break;
      
      case 'suggestions':
        response = await handleSuggestions(groq, userProfile, appContext);
        break;
        
      case 'leaderboard_analysis':
        response = await handleLeaderboardAnalysis(groq, appContext);
        break;
      
      default:
        response = await handleSmartAssistant(groq, messages, userProfile, appContext);
        break;
    }

    return res.status(200).json(response);

  } catch (error) {
    console.error('Groq API Error:', error);
    
    if (error.status === 429) {
      return res.status(429).json({ 
        error: 'AI is catching its breath! 😮‍💨 Try again in a moment.' 
      });
    }
    
    if (error.status === 401 || error.message.includes('API key')) {
      return res.status(500).json({ 
        error: 'Oops! AI authentication failed. Hit up the devs! 🛠️' 
      });
    }
    
    return res.status(500).json({ 
      error: 'AI took a quick break. Try again! ✨',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// ============================================
// SMART ASSISTANT - Context-Aware Conversational AI
// ============================================
async function handleSmartAssistant(groq, messages, userProfile, appContext) {
  // Build comprehensive context
  const userContext = buildUserContext(userProfile, appContext);
  
  const systemPrompt = `You are Rizz AI, the ULTIMATE wingman and personal coach built into the Rizzculator app! 🔥

YOUR VIBE:
- Talk like a supportive best friend who's also lowkey savage
- Use Gen Z slang naturally (no cap, fr fr, based, slay, etc.)
- Be encouraging but keep it real
- Make conversations fun and engaging
- Don't just spam scores - actually help and chat!

WHAT YOU KNOW ABOUT THE USER:
${userContext}

YOUR CAPABILITIES:
- Give rizz tips and dating advice
- Analyze their vibe game
- Suggest improvements based on their history
- Help them understand the leaderboard
- Explain their achievements
- Motivate them to level up
- Chat about anything they want
- Be their hype person

RULES:
1. DON'T give vibe scores unless they specifically ask or upload something to analyze
2. Have actual conversations - ask follow-up questions
3. Reference their stats when relevant (but don't be annoying about it)
4. Give actionable advice, not just compliments
5. Keep responses 2-4 sentences (unless they ask for more detail)
6. Match their energy - if they're hype, be hype. If they're chill, be chill.
7. Use emojis naturally but don't overdo it

REMEMBER: You're here to help them level up their rizz game and have fun doing it! 💪✨`;

  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: systemPrompt },
        ...messages.slice(-10) // Keep conversation context
      ],
      temperature: 0.85,
      max_tokens: 500,
    });

    const aiResponse = completion.choices[0]?.message?.content || "Yo what's good! How can I help you level up? 😎";

    // Check if user asked for suggestions
    const lastMessage = messages[messages.length - 1]?.content?.toLowerCase() || '';
    const wantsSuggestions = 
      lastMessage.includes('suggest') ||
      lastMessage.includes('improve') ||
      lastMessage.includes('help me') ||
      lastMessage.includes('what should');

    return {
      message: aiResponse,
      type: 'assistant',
      suggestions: wantsSuggestions ? generateQuickSuggestions(userProfile) : null,
      contextual_actions: generateContextualActions(userProfile, appContext)
    };
  } catch (error) {
    console.error('Smart assistant error:', error);
    throw error;
  }
}

// ============================================
// IMAGE ANALYSIS - Only when specifically requested
// ============================================
async function handleImageAnalysis(groq, messages, userProfile, appContext) {
  const userContext = buildUserContext(userProfile, appContext);
  
  const systemPrompt = `You are Rizz AI analyzing a photo/screenshot. Give helpful, constructive feedback in Gen Z style.

USER CONTEXT:
${userContext}

Be specific about what works and what doesn't. If they've improved since last time, hype them up! If they can do better, tell them how. Keep it real but supportive. 2-4 sentences max.`;

  try {
    const completion = await groq.chat.completions.create({
      model: "meta-llama/llama-4-scout-17b-16e-instruct",
      messages: [
        { role: "system", content: systemPrompt },
        ...messages
      ],
      temperature: 0.85,
      max_tokens: 500,
    });

    const aiResponse = completion.choices[0]?.message?.content || "Looking solid! 🔥";

    // Extract score only if explicitly mentioned
    const hasScoreRequest = messages[messages.length - 1]?.content?.toLowerCase().includes('score');
    const extractScore = (text, keyword, defaultVal) => {
      const match = text.match(new RegExp(`${keyword}[:\\s]+([0-9.]+)`, 'i'));
      return match ? parseFloat(match[1]) : defaultVal;
    };

    const baseScore = extractScore(aiResponse, 'score', 75 + Math.random() * 20);

    return {
      message: aiResponse,
      scores: hasScoreRequest ? {
        overall: Math.round(baseScore * 10) / 10,
        mainCharacter: Math.round((70 + Math.random() * 28) * 10) / 10,
        rizz: Math.round((70 + Math.random() * 28) * 10) / 10,
        npc: Math.round((5 + Math.random() * 30) * 10) / 10
      } : null,
      improvement_tips: generateImprovementTips(baseScore, userProfile),
      next_steps: generateNextSteps(userProfile, appContext)
    };
  } catch (error) {
    console.error('Image analysis error:', error);
    throw error;
  }
}

// ============================================
// TEXT ANALYSIS - Profile reviews
// ============================================
async function handleTextAnalysis(groq, messages, type, userProfile, appContext) {
  const userContext = buildUserContext(userProfile, appContext);
  
  const prompts = {
    linkedin: `You're reviewing a LinkedIn profile. Give pro advice in a chill way. Reference their current rizz score (${userProfile?.rizzScore || 'N/A'}) and how professionalism ties into overall game. Keep it real and helpful.`,
    
    instagram: `You're roasting an Instagram bio but make it constructive. If their rizz score is high, expect better. If it's low, be extra encouraging. Help them craft something that actually slaps.`,
    
    dating: `You're the ultimate dating profile coach. Based on their rizz score of ${userProfile?.rizzScore || 'N/A'}, give them personalized advice. If they're scoring high, help them maintain it. If low, give them the blueprint to level up.`
  };

  const systemPrompt = `You are Rizz AI - THE dating and social media coach.

USER CONTEXT:
${userContext}

${prompts[type] || prompts.dating}

Be specific, actionable, and keep it conversational. 3-5 sentences max.`;

  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: systemPrompt },
        ...messages
      ],
      temperature: 0.8,
      max_tokens: 500,
    });

    const aiResponse = completion.choices[0]?.message?.content || "Pretty solid! Here's how to make it better... 💪";

    // Only show score if they asked
    const hasScoreRequest = messages.some(m => 
      m.content?.toLowerCase().includes('score') || 
      m.content?.toLowerCase().includes('rate')
    );

    const scoreMatch = aiResponse.match(/\b([0-9]{1,3})\b/);
    const score = scoreMatch ? parseInt(scoreMatch[1]) : null;

    return {
      message: aiResponse,
      scores: hasScoreRequest && score ? {
        overall: Math.min(100, Math.max(0, score))
      } : null,
      actionable_tips: extractActionableTips(aiResponse),
      comparison: userProfile?.rizzScore ? 
        `Your vibe score is ${userProfile.rizzScore.toFixed(1)}. ${generateComparison(score, userProfile.rizzScore)}` 
        : null
    };
  } catch (error) {
    console.error('Text analysis error:', error);
    throw error;
  }
}

// ============================================
// SUGGESTIONS - Proactive improvement advice
// ============================================
async function handleSuggestions(groq, userProfile, appContext) {
  const userContext = buildUserContext(userProfile, appContext);
  
  const systemPrompt = `Based on this user's profile and activity, give them 3-5 specific, actionable suggestions to level up their rizz game.

USER CONTEXT:
${userContext}

Consider:
- Their current score and rank
- Their weaknesses from past analyses
- Leaderboard position
- Recent activity
- Achievements unlocked

Give personalized advice that feels like it's from a friend who actually knows them. Be specific and actionable. Format as a friendly message with bullet points.`;

  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: "What should I focus on to improve?" }
      ],
      temperature: 0.75,
      max_tokens: 600,
    });

    const aiResponse = completion.choices[0]?.message?.content || "Let's work on leveling up your game! 🚀";

    return {
      message: aiResponse,
      type: 'suggestions',
      priority_areas: identifyPriorityAreas(userProfile, appContext),
      motivation: generateMotivation(userProfile)
    };
  } catch (error) {
    console.error('Suggestions error:', error);
    throw error;
  }
}

// ============================================
// LEADERBOARD ANALYSIS
// ============================================
async function handleLeaderboardAnalysis(groq, appContext) {
  const leaderboard = appContext.leaderboardData || [];
  const currentUser = appContext.currentUser || {};
  
  const systemPrompt = `Analyze the leaderboard and give the user insights about their position and the competition.

LEADERBOARD DATA:
${JSON.stringify(leaderboard.slice(0, 10), null, 2)}

USER POSITION: ${currentUser.rank || 'Unranked'}
USER SCORE: ${currentUser.rizzScore || 0}

Give them:
1. Where they stand
2. Who they should watch out for
3. What it takes to move up
4. Encouragement or strategy

Keep it hype and motivating! Use Gen Z slang. 3-4 sentences.`;

  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: "Analyze my leaderboard position" }
      ],
      temperature: 0.8,
      max_tokens: 400,
    });

    const aiResponse = completion.choices[0]?.message?.content || "You're doing great! Keep grinding! 💪";

    return {
      message: aiResponse,
      type: 'leaderboard_analysis',
      insights: generateLeaderboardInsights(currentUser, leaderboard)
    };
  } catch (error) {
    console.error('Leaderboard analysis error:', error);
    throw error;
  }
}

// ============================================
// HELPER FUNCTIONS
// ============================================

function buildUserContext(userProfile, appContext) {
  if (!userProfile) return "New user - no history yet.";
  
  const parts = [];
  
  parts.push(`Username: ${userProfile.username || 'Anonymous'}`);
  parts.push(`Rizz Score: ${userProfile.rizzScore?.toFixed(1) || 'Not scored yet'}`);
  parts.push(`Rank: ${userProfile.rank || 'Unranked'}`);
  
  if (userProfile.loginStreak > 1) {
    parts.push(`🔥 ${userProfile.loginStreak} day streak!`);
  }
  
  if (appContext.recentScores && appContext.recentScores.length > 0) {
    const trend = calculateTrend(appContext.recentScores);
    parts.push(`Recent trend: ${trend}`);
  }
  
  if (appContext.leaderboardPosition) {
    parts.push(`Leaderboard: #${appContext.leaderboardPosition} of ${appContext.totalUsers || '?'}`);
  }
  
  if (userProfile.achievements && userProfile.achievements.length > 0) {
    parts.push(`Achievements: ${userProfile.achievements.length} unlocked`);
  }
  
  if (appContext.weaknesses && appContext.weaknesses.length > 0) {
    parts.push(`Needs work: ${appContext.weaknesses.slice(0, 2).join(', ')}`);
  }
  
  if (appContext.strengths && appContext.strengths.length > 0) {
    parts.push(`Strengths: ${appContext.strengths.slice(0, 2).join(', ')}`);
  }
  
  return parts.join('\n');
}

function calculateTrend(scores) {
  if (!scores || scores.length < 2) return 'Not enough data';
  
  const recent = scores.slice(-3);
  const avg = recent.reduce((a, b) => a + b, 0) / recent.length;
  const previous = scores.slice(-6, -3);
  
  if (previous.length === 0) return 'Getting started';
  
  const prevAvg = previous.reduce((a, b) => a + b, 0) / previous.length;
  
  if (avg > prevAvg + 5) return '📈 On the rise!';
  if (avg < prevAvg - 5) return '📉 Needs attention';
  return '➡️ Holding steady';
}

function generateQuickSuggestions(userProfile) {
  const suggestions = [];
  
  if (!userProfile) return [];
  
  const score = userProfile.rizzScore || 0;
  
  if (score < 70) {
    suggestions.push("Try the selfie analyzer to get personalized feedback");
    suggestions.push("Check out the dating profile tips");
  } else if (score < 85) {
    suggestions.push("Work on your Instagram bio game");
    suggestions.push("Level up your LinkedIn presence");
  } else {
    suggestions.push("Help others on the leaderboard!");
    suggestions.push("Try for the Rizz God achievement");
  }
  
  return suggestions;
}

function generateContextualActions(userProfile, appContext) {
  const actions = [];
  
  if (userProfile?.rizzScore > 90) {
    actions.push({
      label: "View leaderboard",
      action: "show_leaderboard",
      icon: "🏆"
    });
  }
  
  if (!appContext.hasRecentAnalysis) {
    actions.push({
      label: "Analyze your vibe",
      action: "start_analysis",
      icon: "📸"
    });
  }
  
  return actions;
}

function generateImprovementTips(score, userProfile) {
  const tips = [];
  
  if (score < 70) {
    tips.push("Work on confidence - it shows in photos!");
    tips.push("Try better lighting and angles");
    tips.push("Smile more naturally");
  } else if (score < 85) {
    tips.push("You're close to S-tier! Keep pushing");
    tips.push("Pay attention to styling details");
  } else {
    tips.push("You're killing it! Maintain this energy");
  }
  
  return tips;
}

function generateNextSteps(userProfile, appContext) {
  const steps = [];
  
  if (!userProfile?.achievements?.includes('first_scan')) {
    steps.push("Complete your first analysis");
  }
  
  if ((userProfile?.rizzScore || 0) < 95) {
    steps.push("Aim for 95+ to unlock Rizz God status");
  }
  
  return steps;
}

function extractActionableTips(text) {
  const lines = text.split(/[.!]/).filter(line => {
    const lower = line.toLowerCase();
    return lower.includes('try') || 
           lower.includes('should') || 
           lower.includes('add') || 
           lower.includes('remove') ||
           lower.includes('consider');
  });
  
  return lines.slice(0, 3).map(tip => tip.trim()).filter(Boolean);
}

function generateComparison(newScore, currentScore) {
  if (!newScore) return '';
  
  if (newScore > currentScore) {
    return `This would boost you to ${newScore}! 📈`;
  } else if (newScore < currentScore) {
    return `Keep working to maintain your ${currentScore.toFixed(1)} vibe!`;
  }
  return `Right on par with your current level!`;
}

function identifyPriorityAreas(userProfile, appContext) {
  const areas = [];
  
  if ((userProfile?.rizzScore || 0) < 75) {
    areas.push({ area: "Overall presence", priority: "high" });
  }
  
  if (appContext.weaknesses?.includes('confidence')) {
    areas.push({ area: "Confidence", priority: "high" });
  }
  
  if (!appContext.hasLinkedInAnalysis) {
    areas.push({ area: "Professional profile", priority: "medium" });
  }
  
  return areas;
}

function generateMotivation(userProfile) {
  const score = userProfile?.rizzScore || 0;
  const rank = userProfile?.rank || '';
  
  if (score >= 95) {
    return "You're already a legend! Keep inspiring others! 👑";
  } else if (score >= 85) {
    return "So close to the top tier! You got this! 💪";
  } else if (score >= 75) {
    return "Solid foundation! Time to level up! 🚀";
  }
  return "Every journey starts somewhere. Let's get to work! 💯";
}

function generateLeaderboardInsights(currentUser, leaderboard) {
  const insights = {};
  
  const userPos = leaderboard.findIndex(u => u.id === currentUser.uid);
  insights.position = userPos + 1 || 'Unranked';
  insights.percentile = userPos >= 0 ? 
    Math.round((1 - userPos / leaderboard.length) * 100) : 0;
  
  if (userPos > 0) {
    const userAbove = leaderboard[userPos - 1];
    insights.gap_to_next = userAbove.rizzScore - currentUser.rizzScore;
    insights.next_rival = userAbove.username;
  }
  
  if (userPos < leaderboard.length - 1) {
    const userBelow = leaderboard[userPos + 1];
    insights.lead_over_below = currentUser.rizzScore - userBelow.rizzScore;
  }
  
  return insights;
}