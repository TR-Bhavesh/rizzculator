// src/hooks/useAIContext.js - Automatic App Context Collection for AI
import { useState, useEffect, useCallback } from 'react';
import { collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from '../config/firebase';

export const useAIContext = (currentUser, leaderboardData = []) => {
  const [appContext, setAppContext] = useState({});
  const [loading, setLoading] = useState(true);

  // Collect user's recent scores and analyses
  const collectUserHistory = useCallback(async () => {
    if (!currentUser?.uid) return {};

    try {
      // Get recent score history
      const scoresQuery = query(
        collection(db, 'scoreHistory'),
        where('userId', '==', currentUser.uid),
        orderBy('timestamp', 'desc'),
        limit(10)
      );

      const scoresSnapshot = await getDocs(scoresQuery);
      const recentScores = [];
      const weaknesses = new Set();
      const strengths = new Set();
      let lastAnalysis = null;

      scoresSnapshot.forEach(doc => {
        const data = doc.data();
        recentScores.push(data.score);
        
        if (!lastAnalysis || data.timestamp > lastAnalysis) {
          lastAnalysis = data.timestamp;
        }

        // Collect weaknesses and strengths from breakdown
        if (data.breakdown) {
          if (data.breakdown.weaknesses) {
            data.breakdown.weaknesses.forEach(w => weaknesses.add(w));
          }
          if (data.breakdown.strengths) {
            data.breakdown.strengths.forEach(s => strengths.add(s));
          }
        }
      });

      return {
        recentScores,
        weaknesses: Array.from(weaknesses).slice(0, 3),
        strengths: Array.from(strengths).slice(0, 3),
        lastAnalysis: lastAnalysis?.toMillis?.() || Date.now(),
        analysisCount: scoresSnapshot.size
      };

    } catch (error) {
      console.error('Error collecting user history:', error);
      return {};
    }
  }, [currentUser]);

  // Calculate leaderboard position
  const calculateLeaderboardPosition = useCallback(() => {
    if (!currentUser?.uid || !leaderboardData.length) return {};

    const position = leaderboardData.findIndex(u => u.id === currentUser.uid);
    
    if (position === -1) {
      return {
        leaderboardPosition: null,
        totalUsers: leaderboardData.length,
        percentile: 0
      };
    }

    return {
      leaderboardPosition: position + 1,
      totalUsers: leaderboardData.length,
      percentile: Math.round((1 - position / leaderboardData.length) * 100),
      usersAbove: position,
      usersBelow: leaderboardData.length - position - 1
    };
  }, [currentUser, leaderboardData]);

  // Get comparison with top users
  const getTopUsersComparison = useCallback(() => {
    if (!currentUser?.rizzScore || !leaderboardData.length) return {};

    const topUsers = leaderboardData.slice(0, 3);
    const avgTopScore = topUsers.reduce((acc, u) => acc + (u.rizzScore || 0), 0) / topUsers.length;
    const gapToTop = topUsers[0]?.rizzScore - currentUser.rizzScore || 0;

    return {
      avgTopScore: avgTopScore.toFixed(1),
      gapToTop: gapToTop.toFixed(1),
      topUsers: topUsers.map(u => ({
        username: u.username,
        score: u.rizzScore,
        rank: u.rank
      }))
    };
  }, [currentUser, leaderboardData]);

  // Analyze user's progress trend
  const analyzeTrend = useCallback((scores) => {
    if (!scores || scores.length < 2) return 'insufficient_data';

    const recent = scores.slice(0, 3);
    const older = scores.slice(3, 6);

    if (older.length === 0) return 'new_user';

    const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length;
    const olderAvg = older.reduce((a, b) => a + b, 0) / older.length;

    if (recentAvg > olderAvg + 5) return 'improving';
    if (recentAvg < olderAvg - 5) return 'declining';
    return 'stable';
  }, []);

  // Get achievement progress
  const getAchievementProgress = useCallback(() => {
    if (!currentUser) return {};

    const unlockedCount = currentUser.achievements?.length || 0;
    const totalAchievements = 10; // Total number of achievements available

    return {
      unlockedCount,
      totalAchievements,
      completionRate: Math.round((unlockedCount / totalAchievements) * 100),
      recentAchievements: currentUser.achievements?.slice(-3) || []
    };
  }, [currentUser]);

  // Identify what user should focus on
  const identifyFocusAreas = useCallback((context) => {
    const focusAreas = [];
    
    if (context.trend === 'declining') {
      focusAreas.push({
        area: 'Score Recovery',
        priority: 'high',
        reason: 'Recent decline detected'
      });
    }

    if (context.analysisCount < 5) {
      focusAreas.push({
        area: 'More Analysis',
        priority: 'medium',
        reason: 'Get more feedback to improve'
      });
    }

    if (context.leaderboardPosition > 10) {
      focusAreas.push({
        area: 'Leaderboard Climb',
        priority: 'medium',
        reason: 'Push for top 10'
      });
    }

    if (context.completionRate < 50) {
      focusAreas.push({
        area: 'Achievements',
        priority: 'low',
        reason: 'Unlock more achievements for XP'
      });
    }

    return focusAreas;
  }, []);

  // Main context collection
  useEffect(() => {
    const collectContext = async () => {
      setLoading(true);

      try {
        const userHistory = await collectUserHistory();
        const leaderboardInfo = calculateLeaderboardPosition();
        const topComparison = getTopUsersComparison();
        const achievementProgress = getAchievementProgress();
        const trend = analyzeTrend(userHistory.recentScores);

        const fullContext = {
          ...userHistory,
          ...leaderboardInfo,
          ...topComparison,
          ...achievementProgress,
          trend,
          focusAreas: identifyFocusAreas({
            ...userHistory,
            ...leaderboardInfo,
            ...achievementProgress,
            trend
          }),
          collectedAt: Date.now()
        };

        setAppContext(fullContext);
      } catch (error) {
        console.error('Error collecting app context:', error);
      } finally {
        setLoading(false);
      }
    };

    if (currentUser) {
      collectContext();
    }
  }, [
    currentUser,
    leaderboardData,
    collectUserHistory,
    calculateLeaderboardPosition,
    getTopUsersComparison,
    getAchievementProgress,
    analyzeTrend,
    identifyFocusAreas
  ]);

  // Refresh context method
  const refreshContext = useCallback(async () => {
    setLoading(true);
    const userHistory = await collectUserHistory();
    const leaderboardInfo = calculateLeaderboardPosition();
    const topComparison = getTopUsersComparison();
    const achievementProgress = getAchievementProgress();
    const trend = analyzeTrend(userHistory.recentScores);

    const fullContext = {
      ...userHistory,
      ...leaderboardInfo,
      ...topComparison,
      ...achievementProgress,
      trend,
      focusAreas: identifyFocusAreas({
        ...userHistory,
        ...leaderboardInfo,
        ...achievementProgress,
        trend
      }),
      collectedAt: Date.now()
    };

    setAppContext(fullContext);
    setLoading(false);
    return fullContext;
  }, [
    collectUserHistory,
    calculateLeaderboardPosition,
    getTopUsersComparison,
    getAchievementProgress,
    analyzeTrend,
    identifyFocusAreas
  ]);

  return {
    appContext,
    loading,
    refreshContext
  };
};

// Helper hook for AI suggestions
export const useAISuggestions = (currentUser, appContext) => {
  const [suggestions, setSuggestions] = useState([]);

  useEffect(() => {
    if (!currentUser || !appContext.collectedAt) return;

    const newSuggestions = [];
    const score = currentUser.rizzScore || 0;

    // Score-based suggestions
    if (score < 70) {
      newSuggestions.push({
        id: 'improve_basics',
        text: 'Focus on the basics - start with a selfie analysis',
        action: 'start_selfie_analysis',
        priority: 'high'
      });
    } else if (score < 85) {
      newSuggestions.push({
        id: 'level_up',
        text: 'You\'re close to S-tier! Get personalized tips',
        action: 'ask_ai_tips',
        priority: 'medium'
      });
    } else if (score >= 95) {
      newSuggestions.push({
        id: 'help_others',
        text: 'Share your secrets with the community!',
        action: 'view_leaderboard',
        priority: 'low'
      });
    }

    // Trend-based suggestions
    if (appContext.trend === 'declining') {
      newSuggestions.push({
        id: 'recovery',
        text: 'Let\'s figure out what changed and fix it',
        action: 'ask_ai_recovery',
        priority: 'high'
      });
    } else if (appContext.trend === 'improving') {
      newSuggestions.push({
        id: 'momentum',
        text: 'You\'re on a roll! Keep the momentum going',
        action: 'view_progress',
        priority: 'medium'
      });
    }

    // Achievement suggestions
    if (appContext.completionRate < 50) {
      newSuggestions.push({
        id: 'achievements',
        text: `${Math.round(50 - appContext.completionRate)}% to halfway! Unlock more achievements`,
        action: 'view_achievements',
        priority: 'low'
      });
    }

    // Leaderboard suggestions
    if (appContext.leaderboardPosition && appContext.leaderboardPosition <= 15) {
      newSuggestions.push({
        id: 'top_10',
        text: `You're #${appContext.leaderboardPosition}! Push for top 10!`,
        action: 'view_leaderboard',
        priority: 'high'
      });
    }

    // Sort by priority
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    newSuggestions.sort((a, b) => 
      priorityOrder[a.priority] - priorityOrder[b.priority]
    );

    setSuggestions(newSuggestions.slice(0, 3)); // Top 3 suggestions

  }, [currentUser, appContext]);

  return suggestions;
};

// Hook for contextual AI prompts
export const useContextualPrompts = (appContext) => {
  const [prompts, setPrompts] = useState([]);

  useEffect(() => {
    if (!appContext.collectedAt) return;

    const contextualPrompts = [];

    // Time-based prompts
    const hourOfDay = new Date().getHours();
    if (hourOfDay < 12) {
      contextualPrompts.push("Good morning! Ready to start your day strong? ☀️");
    } else if (hourOfDay < 18) {
      contextualPrompts.push("Afternoon check-in! How's your vibe today? 🌤️");
    } else {
      contextualPrompts.push("Evening! Let's see how you did today! 🌙");
    }

    // Context-based prompts
    if (appContext.trend === 'improving') {
      contextualPrompts.push("You're on fire lately! Want to know what's working? 🔥");
    }

    if (appContext.weaknesses && appContext.weaknesses.length > 0) {
      contextualPrompts.push(`Let's work on: ${appContext.weaknesses[0]}`);
    }

    if (appContext.gapToTop && appContext.gapToTop < 10) {
      contextualPrompts.push(`Only ${appContext.gapToTop} points from #1! So close! 👑`);
    }

    setPrompts(contextualPrompts);

  }, [appContext]);

  return prompts;
};