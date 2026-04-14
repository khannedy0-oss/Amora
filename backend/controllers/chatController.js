// backend/controllers/chatController.js
import { pool } from "../db.js";

// Get all conversations for current user
export const getConversations = async (req, res) => {
  try {
    const userId = req.user.id;
    console.log("📋 Getting conversations for user:", userId);
    
    const result = await pool.query(`
      SELECT 
        c.id,
        CASE 
          WHEN c.user1_id = $1 THEN c.user2_id
          ELSE c.user1_id
        END as other_user_id,
        u.full_name as other_name,
        u.username as other_username,
        c.last_message,
        c.last_message_time,
        (
          SELECT COUNT(*) 
          FROM messages m 
          WHERE m.conversation_id = c.id 
            AND m.receiver_id = $1 
            AND m.is_read = false
        ) as unread_count,
        (
          SELECT status 
          FROM messages m 
          WHERE m.conversation_id = c.id 
          ORDER BY m.created_at DESC 
          LIMIT 1
        ) as last_message_status
      FROM conversations c
      JOIN users u ON (u.id = c.user1_id OR u.id = c.user2_id) AND u.id != $1
      WHERE c.user1_id = $1 OR c.user2_id = $1
      ORDER BY c.last_message_time DESC
    `, [userId]);
    
    const conversations = result.rows.map(row => ({
      id: row.id,
      otherUserId: row.other_user_id,
      otherName: row.other_name,
      otherUsername: row.other_username,
      lastMessage: row.last_message || "No messages yet",
      lastMessageTime: row.last_message_time,
      unreadCount: parseInt(row.unread_count) || 0,
      lastMessageStatus: row.last_message_status
    }));
    
    console.log(`📋 Found ${conversations.length} conversations`);
    res.json({ conversations });
  } catch (error) {
    console.error("❌ Get conversations error:", error);
    res.status(500).json({ error: error.message });
  }
};

// Get messages for a specific conversation
export const getMessages = async (req, res) => {
  try {
    const userId = req.user.id;
    const { conversationId } = req.params;
    
    console.log(`💬 Getting messages for conversation ${conversationId}, user ${userId}`);
    
    // Verify user is part of conversation
    const convCheck = await pool.query(
      "SELECT id FROM conversations WHERE id = $1 AND (user1_id = $2 OR user2_id = $2)",
      [conversationId, userId]
    );
    
    if (convCheck.rows.length === 0) {
      return res.status(404).json({ error: "Conversation not found" });
    }
    
    // Mark messages as read
    await pool.query(
      "UPDATE messages SET is_read = true, status = 'read' WHERE conversation_id = $1 AND receiver_id = $2 AND is_read = false",
      [conversationId, userId]
    );
    
    // Get messages
    const result = await pool.query(`
      SELECT 
        id,
        sender_id,
        receiver_id,
        message as content,
        is_read,
        status,
        created_at
      FROM messages
      WHERE conversation_id = $1
      ORDER BY created_at ASC
    `, [conversationId]);
    
    console.log(`💬 Found ${result.rows.length} messages`);
    res.json({ messages: result.rows });
  } catch (error) {
    console.error("❌ Get messages error:", error);
    res.status(500).json({ error: error.message });
  }
};

// Send a message (for POST /chat/conversations/:conversationId/messages)
export const sendMessage = async (req, res) => {
  try {
    const senderId = req.user.id;
    const { conversationId } = req.params;
    const { content, message } = req.body;
    
    const messageText = content || message;
    
    console.log(`📤 Sending message: from ${senderId} to conversation: ${conversationId}`);
    console.log(`📤 Message content: ${messageText}`);
    
    if (!messageText || !messageText.trim()) {
      return res.status(400).json({ error: "Message is required" });
    }
    
    if (!conversationId) {
      return res.status(400).json({ error: "Conversation ID is required" });
    }
    
    // Verify user is part of conversation
    const convCheck = await pool.query(
      "SELECT user1_id, user2_id FROM conversations WHERE id = $1",
      [conversationId]
    );
    
    if (convCheck.rows.length === 0) {
      return res.status(404).json({ error: "Conversation not found" });
    }
    
    const conversation = convCheck.rows[0];
    const receiverId = conversation.user1_id === senderId ? conversation.user2_id : conversation.user1_id;
    
    // Insert message
    const result = await pool.query(`
      INSERT INTO messages (conversation_id, sender_id, receiver_id, message, status, created_at)
      VALUES ($1, $2, $3, $4, 'sent', NOW())
      RETURNING *
    `, [conversationId, senderId, receiverId, messageText.trim()]);
    
    // Update conversation's last message
    await pool.query(`
      UPDATE conversations 
      SET last_message = $1, last_message_time = NOW()
      WHERE id = $2
    `, [messageText.trim(), conversationId]);
    
    console.log(`📤 Message sent successfully, ID: ${result.rows[0].id}`);
    
    res.json({ 
      success: true, 
      message: {
        id: result.rows[0].id,
        sender_id: result.rows[0].sender_id,
        receiver_id: result.rows[0].receiver_id,
        content: result.rows[0].message,
        is_read: result.rows[0].is_read,
        status: result.rows[0].status,
        created_at: result.rows[0].created_at
      },
      conversationId: conversationId
    });
  } catch (error) {
    console.error("❌ Send message error:", error);
    res.status(500).json({ error: error.message });
  }
};

// Alternative send message (for POST /chat/messages)
export const sendMessageAlt = async (req, res) => {
  try {
    const senderId = req.user.id;
    const { conversationId, message, receiverId, content } = req.body;
    
    const messageText = content || message;
    
    console.log(`📤 Sending message (alt): from ${senderId}, conv: ${conversationId}, receiver: ${receiverId}`);
    
    if (!messageText || !messageText.trim()) {
      return res.status(400).json({ error: "Message is required" });
    }
    
    let convId = conversationId;
    
    if (!convId && receiverId) {
      // Check if conversation already exists
      const existingConv = await pool.query(`
        SELECT id FROM conversations 
        WHERE (user1_id = $1 AND user2_id = $2) OR (user1_id = $2 AND user2_id = $1)
      `, [senderId, receiverId]);
      
      if (existingConv.rows.length > 0) {
        convId = existingConv.rows[0].id;
        console.log(`📤 Using existing conversation: ${convId}`);
      } else {
        // Create new conversation
        const newConv = await pool.query(`
          INSERT INTO conversations (user1_id, user2_id, last_message, last_message_time)
          VALUES ($1, $2, $3, NOW())
          RETURNING id
        `, [senderId, receiverId, messageText.trim()]);
        convId = newConv.rows[0].id;
        console.log(`📤 Created new conversation: ${convId}`);
      }
    }
    
    if (!convId) {
      return res.status(400).json({ error: "Conversation ID or Receiver ID is required" });
    }
    
    // Get receiver ID from conversation if not provided
    let finalReceiverId = receiverId;
    if (!finalReceiverId) {
      const conv = await pool.query(
        "SELECT user1_id, user2_id FROM conversations WHERE id = $1",
        [convId]
      );
      if (conv.rows.length > 0) {
        finalReceiverId = conv.rows[0].user1_id === senderId ? conv.rows[0].user2_id : conv.rows[0].user1_id;
      }
    }
    
    // Insert message
    const result = await pool.query(`
      INSERT INTO messages (conversation_id, sender_id, receiver_id, message, status, created_at)
      VALUES ($1, $2, $3, $4, 'sent', NOW())
      RETURNING *
    `, [convId, senderId, finalReceiverId, messageText.trim()]);
    
    // Update conversation's last message
    await pool.query(`
      UPDATE conversations 
      SET last_message = $1, last_message_time = NOW()
      WHERE id = $2
    `, [messageText.trim(), convId]);
    
    console.log(`📤 Message sent successfully, ID: ${result.rows[0].id}`);
    
    res.json({ 
      success: true, 
      message: {
        id: result.rows[0].id,
        sender_id: result.rows[0].sender_id,
        receiver_id: result.rows[0].receiver_id,
        content: result.rows[0].message,
        is_read: result.rows[0].is_read,
        status: result.rows[0].status,
        created_at: result.rows[0].created_at
      },
      conversationId: convId
    });
  } catch (error) {
    console.error("❌ Send message error:", error);
    res.status(500).json({ error: error.message });
  }
};

// Get chat requests (pending requests for current user)
export const getRequests = async (req, res) => {
  try {
    const userId = req.user.id;
    console.log(`📨 Getting chat requests for user: ${userId}`);
    
    const result = await pool.query(`
      SELECT 
        cr.id,
        cr.sender_id,
        cr.status,
        cr.created_at,
        u.full_name as sender_name,
        u.username as sender_username
      FROM chat_requests cr
      JOIN users u ON cr.sender_id = u.id
      WHERE cr.receiver_id = $1 AND cr.status = 'pending'
      ORDER BY cr.created_at DESC
    `, [userId]);
    
    console.log(`📨 Found ${result.rows.length} pending requests`);
    res.json({ requests: result.rows });
  } catch (error) {
    console.error("❌ Get chat requests error:", error);
    res.status(500).json({ error: error.message });
  }
};

// Update chat request (accept/decline)
export const updateRequest = async (req, res) => {
  try {
    const userId = req.user.id;
    const { requestId } = req.params;
    const { status } = req.body;
    
    console.log(`📨 Updating request ${requestId} to ${status} for user ${userId}`);
    
    if (!['accepted', 'declined'].includes(status)) {
      return res.status(400).json({ error: "Invalid status" });
    }
    
    const request = await pool.query(
      "SELECT * FROM chat_requests WHERE id = $1 AND receiver_id = $2",
      [requestId, userId]
    );
    
    if (request.rows.length === 0) {
      return res.status(404).json({ error: "Request not found" });
    }
    
    await pool.query(
      "UPDATE chat_requests SET status = $1, updated_at = NOW() WHERE id = $2",
      [status, requestId]
    );
    
    if (status === 'accepted') {
      const { sender_id, receiver_id } = request.rows[0];
      console.log(`📨 Creating conversation between ${sender_id} and ${receiver_id}`);
      
      const existingConv = await pool.query(`
        SELECT id FROM conversations 
        WHERE (user1_id = $1 AND user2_id = $2) OR (user1_id = $2 AND user2_id = $1)
      `, [sender_id, receiver_id]);
      
      if (existingConv.rows.length === 0) {
        await pool.query(`
          INSERT INTO conversations (user1_id, user2_id, last_message, last_message_time)
          VALUES ($1, $2, 'Chat started', NOW())
        `, [sender_id, receiver_id]);
        console.log(`📨 Conversation created`);
      } else {
        console.log(`📨 Conversation already exists`);
      }
    }
    
    res.json({ success: true });
  } catch (error) {
    console.error("❌ Update chat request error:", error);
    res.status(500).json({ error: error.message });
  }
};

// Create a new chat request
export const createRequest = async (req, res) => {
  try {
    const senderId = req.user.id;
    const { receiverId } = req.body;
    
    console.log(`📨 Creating chat request: from ${senderId} to ${receiverId}`);
    
    if (!receiverId) {
      return res.status(400).json({ error: "Receiver ID is required" });
    }
    
    if (parseInt(senderId) === parseInt(receiverId)) {
      return res.status(400).json({ error: "Cannot send request to yourself" });
    }
    
    // Check if receiver exists
    const receiverCheck = await pool.query(
      "SELECT id, full_name FROM users WHERE id = $1",
      [receiverId]
    );
    
    if (receiverCheck.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }
    
    // Check if request already exists
    const existing = await pool.query(`
      SELECT * FROM chat_requests 
      WHERE (sender_id = $1 AND receiver_id = $2) OR (sender_id = $2 AND receiver_id = $1)
    `, [senderId, receiverId]);
    
    if (existing.rows.length > 0) {
      const existingRequest = existing.rows[0];
      if (existingRequest.status === 'pending') {
        return res.status(400).json({ error: "Chat request already pending" });
      } else if (existingRequest.status === 'accepted') {
        return res.status(400).json({ error: "You are already connected with this user" });
      }
    }
    
    // Check if they are already in a conversation
    const existingConv = await pool.query(`
      SELECT id FROM conversations 
      WHERE (user1_id = $1 AND user2_id = $2) OR (user1_id = $2 AND user2_id = $1)
    `, [senderId, receiverId]);
    
    if (existingConv.rows.length > 0) {
      return res.status(400).json({ error: "You are already connected with this user" });
    }
    
    // Create new request
    const result = await pool.query(`
      INSERT INTO chat_requests (sender_id, receiver_id, status, created_at)
      VALUES ($1, $2, 'pending', NOW())
      RETURNING *
    `, [senderId, receiverId]);
    
    console.log(`✅ Chat request created successfully, ID: ${result.rows[0].id}`);
    
    res.json({ 
      success: true, 
      request: result.rows[0],
      message: `Chat request sent to ${receiverCheck.rows[0].full_name}`
    });
  } catch (error) {
    console.error("❌ Create chat request error:", error);
    res.status(500).json({ error: error.message });
  }
};

// Delete a chat request
export const deleteRequest = async (req, res) => {
  try {
    const userId = req.user.id;
    const { requestId } = req.params;
    
    console.log(`📨 Deleting request ${requestId} for user ${userId}`);
    
    const result = await pool.query(
      "DELETE FROM chat_requests WHERE id = $1 AND (sender_id = $2 OR receiver_id = $2) RETURNING *",
      [requestId, userId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Request not found" });
    }
    
    res.json({ success: true, message: "Request deleted" });
  } catch (error) {
    console.error("❌ Delete chat request error:", error);
    res.status(500).json({ error: error.message });
  }
};

// Get all users (for searching)
export const getUsers = async (req, res) => {
  try {
    const userId = req.user.id;
    const { search } = req.query;
    
    let query = `
      SELECT id, full_name, username, profile_pic
      FROM users
      WHERE id != $1
    `;
    const params = [userId];
    
    if (search) {
      query += ` AND (full_name ILIKE $2 OR username ILIKE $2)`;
      params.push(`%${search}%`);
    }
    
    query += ` ORDER BY full_name LIMIT 20`;
    
    const result = await pool.query(query, params);
    res.json({ users: result.rows });
  } catch (error) {
    console.error("❌ Get users error:", error);
    res.status(500).json({ error: error.message });
  }
};