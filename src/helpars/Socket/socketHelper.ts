import { MessageType } from "@prisma/client";
import prisma from "../../shared/prisma";
import { connectedUsers } from "./socketHandler";

/**
 * Send a notification message via WebSocket
 * Creates a message in the database and sends it to the receiver if they're online
 */
export const sendSocketNotification = async (
  chatId: string,
  senderId: string,
  receiverId: string,
  messageType: MessageType,
  message?: string
) => {
  try {
    // Create the message in the database
    const newMessage = await prisma.message.create({
      data: {
        chatId,
        senderId,
        receiverId,
        messageType,
        message: message || `Job notification: ${messageType}`,
        fileUrls: [],
      },
      include: {
        sender: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            profileImage: true,
          },
        },
        receiver: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            profileImage: true,
          },
        },
      },
    });

    // Get the receiver's WebSocket connection if they're online
    const receiverPresence = connectedUsers.get(receiverId);
    
    if (receiverPresence && receiverPresence.ws) {
      // Send the notification to the receiver via WebSocket
      receiverPresence.ws.send(
        JSON.stringify({
          type: "jobNotification",
          messageType,
          data: newMessage,
          chatId,
          senderId,
          createdAt: new Date().toISOString(),
        })
      );
      
      console.log(`✅ Socket notification sent to user ${receiverId}: ${messageType}`);
    } else {
      console.log(`⚠️ User ${receiverId} is offline. Message saved to database.`);
    }

    return newMessage;
  } catch (error) {
    console.error("❌ Error sending socket notification:", error);
    throw error;
  }
};


// Sender unable to create offer
export const senderUnableToCreateOffer = async (senderId: string) => {
  const senderPresence = connectedUsers.get(senderId);
  
  if (senderPresence && senderPresence.ws) {
    senderPresence.ws.send(
      JSON.stringify({
        type: "UnableToCreateOffer",
        senderId,
        createdAt: new Date().toISOString(),
      })
    );
    
    console.log(`✅ Socket notification sent to user ${senderId}: UnableToCreateOffer`);
  } else {
    console.log(`⚠️ User ${senderId} is offline. Message saved to database.`);
  }
};


/**
 * Get or create a chat between two users
 */
export const getOrCreateChat = async (senderId: string, receiverId: string) => {
  const [user1Id, user2Id] =
    senderId < receiverId ? [senderId, receiverId] : [receiverId, senderId];

  // Try to find chat
  let chat = await prisma.chat.findUnique({
    where: { user1Id_user2Id: { user1Id, user2Id } },
  });

  // If no chat, create one
  if (!chat) {
    chat = await prisma.chat.create({
      data: { user1Id, user2Id },
    });
  }

  return chat;
};
