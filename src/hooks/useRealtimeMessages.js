// src/hooks/useRealtimeMessages.js - UPGRADED with 20hr auto-deletion
import { useState, useEffect } from 'react';
import { 
  collection, query, where, orderBy, onSnapshot, addDoc, 
  serverTimestamp, updateDoc, deleteDoc, doc, getDocs 
} from 'firebase/firestore';
import { db } from '../config/firebase';

// Constants
const MESSAGE_EXPIRY_HOURS = 20;
const CLEANUP_INTERVAL_MS = 60000; // Run cleanup every minute

export const useRealtimeMessages = (currentUserId, selectedUserId) => {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!currentUserId || !selectedUserId) {
      setMessages([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    // Query for messages between current user and selected user
    const messagesRef = collection(db, 'messages');
    const q = query(
      messagesRef,
      where('participants', 'array-contains', currentUserId),
      orderBy('timestamp', 'asc')
    );

    // Real-time listener
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const msgs = [];
        const now = Date.now();
        const expiryTime = MESSAGE_EXPIRY_HOURS * 60 * 60 * 1000;

        snapshot.forEach((doc) => {
          const data = doc.data();
          const messageTime = data.timestamp?.toMillis() || 0;
          const messageAge = now - messageTime;

          // Only include messages between these two users that aren't expired
          if (
            ((data.from === currentUserId && data.to === selectedUserId) ||
            (data.from === selectedUserId && data.to === currentUserId)) &&
            messageAge < expiryTime
          ) {
            msgs.push({
              id: doc.id,
              ...data,
              timestamp: data.timestamp?.toDate() || new Date(),
              expiresAt: new Date(messageTime + expiryTime)
            });
          }
        });

        setMessages(msgs);
        setLoading(false);
      },
      (err) => {
        console.error('Error loading messages:', err);
        setError(err.message);
        setLoading(false);
      }
    );

    // Cleanup interval for expired messages
    const cleanupInterval = setInterval(() => {
      cleanupExpiredMessages(currentUserId, selectedUserId);
    }, CLEANUP_INTERVAL_MS);

    return () => {
      unsubscribe();
      clearInterval(cleanupInterval);
    };
  }, [currentUserId, selectedUserId]);

  const sendMessage = async (text, replyTo = null) => {
    if (!text.trim() || !currentUserId || !selectedUserId) return;

    try {
      const messageData = {
        from: currentUserId,
        to: selectedUserId,
        text: text.trim(),
        participants: [currentUserId, selectedUserId],
        read: false,
        timestamp: serverTimestamp(),
        expiresAt: new Date(Date.now() + (MESSAGE_EXPIRY_HOURS * 60 * 60 * 1000))
      };

      // Add reply reference if replying
      if (replyTo) {
        messageData.replyTo = {
          id: replyTo.id,
          text: replyTo.text.substring(0, 100),
          from: replyTo.from
        };
      }

      await addDoc(collection(db, 'messages'), messageData);
    } catch (err) {
      console.error('Error sending message:', err);
      throw err;
    }
  };

  const markAsRead = async (messageId) => {
    try {
      await updateDoc(doc(db, 'messages', messageId), {
        read: true
      });
    } catch (err) {
      console.error('Error marking message as read:', err);
    }
  };

  const deleteMessage = async (messageId) => {
    try {
      await deleteDoc(doc(db, 'messages', messageId));
    } catch (err) {
      console.error('Error deleting message:', err);
      throw err;
    }
  };

  return { messages, loading, error, sendMessage, markAsRead, deleteMessage };
};

// Cleanup expired messages
const cleanupExpiredMessages = async (currentUserId, selectedUserId) => {
  if (!currentUserId || !selectedUserId) return;

  try {
    const messagesRef = collection(db, 'messages');
    const q = query(
      messagesRef,
      where('participants', 'array-contains', currentUserId)
    );

    const snapshot = await getDocs(q);
    const now = Date.now();
    const expiryTime = MESSAGE_EXPIRY_HOURS * 60 * 60 * 1000;

    const deletionPromises = [];

    snapshot.forEach((doc) => {
      const data = doc.data();
      const messageTime = data.timestamp?.toMillis() || 0;
      const messageAge = now - messageTime;

      // Delete if expired
      if (messageAge >= expiryTime) {
        deletionPromises.push(deleteDoc(doc.ref));
      }
    });

    if (deletionPromises.length > 0) {
      await Promise.all(deletionPromises);
      console.log(`Cleaned up ${deletionPromises.length} expired messages`);
    }
  } catch (err) {
    console.error('Error cleaning up messages:', err);
  }
};

// Hook for unread message count
export const useUnreadCount = (currentUserId) => {
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!currentUserId) return;

    const messagesRef = collection(db, 'messages');
    const q = query(
      messagesRef,
      where('to', '==', currentUserId),
      where('read', '==', false)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      // Filter out expired messages
      const now = Date.now();
      const expiryTime = MESSAGE_EXPIRY_HOURS * 60 * 60 * 1000;
      
      let count = 0;
      snapshot.forEach((doc) => {
        const data = doc.data();
        const messageTime = data.timestamp?.toMillis() || 0;
        const messageAge = now - messageTime;
        
        if (messageAge < expiryTime) {
          count++;
        }
      });

      setUnreadCount(count);
    });

    return () => unsubscribe();
  }, [currentUserId]);

  return unreadCount;
};

// Hook for conversation list
export const useConversations = (currentUserId) => {
  const [conversations, setConversations] = useState([]);

  useEffect(() => {
    if (!currentUserId) return;

    const messagesRef = collection(db, 'messages');
    const q = query(
      messagesRef,
      where('participants', 'array-contains', currentUserId),
      orderBy('timestamp', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const convMap = new Map();
      const now = Date.now();
      const expiryTime = MESSAGE_EXPIRY_HOURS * 60 * 60 * 1000;

      snapshot.forEach((doc) => {
        const data = doc.data();
        const messageTime = data.timestamp?.toMillis() || 0;
        const messageAge = now - messageTime;

        // Skip expired messages
        if (messageAge >= expiryTime) return;

        const otherUserId = data.from === currentUserId ? data.to : data.from;

        if (!convMap.has(otherUserId)) {
          convMap.set(otherUserId, {
            userId: otherUserId,
            lastMessage: data.text,
            timestamp: data.timestamp?.toDate() || new Date(),
            unread: data.to === currentUserId && !data.read,
            expiresAt: new Date(messageTime + expiryTime)
          });
        }
      });

      setConversations(Array.from(convMap.values()));
    });

    return () => unsubscribe();
  }, [currentUserId]);

  return conversations;
};

// Global cleanup function (can be called periodically)
export const cleanupAllExpiredMessages = async () => {
  try {
    const messagesRef = collection(db, 'messages');
    const snapshot = await getDocs(messagesRef);
    
    const now = Date.now();
    const expiryTime = MESSAGE_EXPIRY_HOURS * 60 * 60 * 1000;
    const deletionPromises = [];

    snapshot.forEach((doc) => {
      const data = doc.data();
      const messageTime = data.timestamp?.toMillis() || 0;
      const messageAge = now - messageTime;

      if (messageAge >= expiryTime) {
        deletionPromises.push(deleteDoc(doc.ref));
      }
    });

    if (deletionPromises.length > 0) {
      await Promise.all(deletionPromises);
      console.log(`Global cleanup: Removed ${deletionPromises.length} expired messages`);
    }

    return deletionPromises.length;
  } catch (err) {
    console.error('Error in global cleanup:', err);
    return 0;
  }
};